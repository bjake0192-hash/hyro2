import { useState } from 'react';
import { X, Upload, Trash2, Loader, Clock, User, FileText } from 'lucide-react';
import { supabase } from '../lib/supabase';

type AfterActionReportModalProps = {
  bookingId: string;
  listingId: string;
  vendorId: string;
  renterId: string;
  listingTitle: string;
  onClose: () => void;
  onSubmit: () => void;
};

type PhotoFile = {
  file: File;
  preview: string;
  uploading: boolean;
  url?: string;
};

export default function AfterActionReportModal({
  bookingId,
  listingId,
  vendorId,
  renterId,
  listingTitle,
  onClose,
  onSubmit,
}: AfterActionReportModalProps) {
  const [photos, setPhotos] = useState<PhotoFile[]>([]);
  const [damageDescription, setDamageDescription] = useState('');
  const [collectionTime, setCollectionTime] = useState('');
  const [inspectorName, setInspectorName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newPhotos: PhotoFile[] = files.map(file => ({
      file,
      preview: URL.createObjectURL(file),
      uploading: false,
    }));
    setPhotos(prev => [...prev, ...newPhotos]);
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => {
      const newPhotos = [...prev];
      URL.revokeObjectURL(newPhotos[index].preview);
      return newPhotos.filter((_, i) => i !== index);
    });
  };

  const uploadPhoto = async (photo: PhotoFile): Promise<string> => {
    const fileExt = photo.file.name.split('.').pop();
    const fileName = `${bookingId}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

    const { data, error } = await supabase.storage
      .from('after-action-reports')
      .upload(fileName, photo.file, {
        cacheControl: '3600',
        upsert: false,
      });

    if (error) {
      console.error('Photo upload error:', error);
      // Provide more helpful error message for bucket not found
      if (error.message?.includes('Bucket not found') || (error as any).statusCode === 404) {
        throw new Error('Storage bucket "after-action-reports" not found. Please contact support or create it in Supabase Dashboard > Storage.');
      }
      throw error;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('after-action-reports')
      .getPublicUrl(data.path);

    return publicUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!collectionTime) {
      setError('Please enter collection time');
      return;
    }

    if (!inspectorName.trim()) {
      setError('Please enter inspector name');
      return;
    }

    if (photos.length === 0) {
      setError('Please upload at least one photo');
      return;
    }

    try {
      setSubmitting(true);

      const uploadedUrls: string[] = [];
      for (let i = 0; i < photos.length; i++) {
        setPhotos(prev => {
          const newPhotos = [...prev];
          newPhotos[i].uploading = true;
          return newPhotos;
        });

        const url = await uploadPhoto(photos[i]);
        uploadedUrls.push(url);

        setPhotos(prev => {
          const newPhotos = [...prev];
          newPhotos[i].uploading = false;
          newPhotos[i].url = url;
          return newPhotos;
        });
      }

      const { error: insertError } = await supabase
        .from('after_action_reports')
        .insert({
          booking_id: bookingId,
          listing_id: listingId,
          vendor_id: vendorId,
          renter_id: renterId,
          photos: uploadedUrls,
          damage_description: damageDescription || null,
          collection_time: collectionTime,
          inspector_name: inspectorName.trim(),
        });

      if (insertError) throw insertError;

      const { error: updateError } = await supabase
        .from('bookings')
        .update({ status: 'completed' })
        .eq('id', bookingId);

      if (updateError) throw updateError;

      // Generate receipt PDF (for all completed bookings)
      try {
        console.log('Generating receipt PDF for booking:', bookingId);
        const { data: receiptData, error: receiptError } = await supabase.functions.invoke('generate-receipt-pdf', {
          body: { bookingId },
        });
        if (receiptError) {
          console.error('Error generating receipt PDF:', receiptError);
          // Don't throw - allow AAR to continue even if receipt fails
        } else {
          console.log('Receipt PDF generated successfully');
        }
      } catch (receiptErr: any) {
        console.error('Failed to invoke receipt generation:', receiptErr);
        // Don't throw - allow AAR to continue
      }

      // Generate PDF and get the URL
      let pdfUrl: string | null = null;
      try {
        console.log('Calling generate-after-action-pdf function with bookingId:', bookingId);
        const { data: pdfData, error: generateError } = await supabase.functions.invoke('generate-after-action-pdf', {
          body: { bookingId },
        });

        if (generateError) {
          console.error('Error generating PDF:', generateError);
          // Don't throw - allow report to be saved without PDF
          setError('PDF generation may have failed, but report has been saved. Checking database...');
        } else if (pdfData?.pdfUrl) {
          pdfUrl = pdfData.pdfUrl;
          console.log('PDF generated successfully:', pdfUrl);
        } else if (pdfData?.success && pdfData?.pdfUrl) {
          pdfUrl = pdfData.pdfUrl;
        } else {
          console.warn('PDF generation returned unexpected response:', pdfData);
        }
      } catch (invokeError: any) {
        console.error('Failed to invoke PDF generation function:', invokeError);
        // Don't throw - allow report to be saved without PDF
        setError('PDF generation function call failed, but report has been saved. Checking database...');
      }

      // Wait a moment for PDF generation to complete (if async)
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Get the report ID and PDF URL to verify PDF was generated
      // Note: The PDF generation function now handles saving files to user_files
      // So we just need to verify it completed successfully
      let reportData: any = null;
      let finalPdfUrl: string | null = pdfUrl;
      
      for (let attempt = 0; attempt < 3; attempt++) {
        const { data, error: reportFetchError } = await supabase
          .from('after_action_reports')
          .select('id, pdf_url')
          .eq('booking_id', bookingId)
          .single();

        if (!reportFetchError && data) {
          reportData = data;
          // Use PDF URL from function response, or fallback to stored PDF URL in database
          finalPdfUrl = pdfUrl || data.pdf_url;
          if (finalPdfUrl) {
            console.log('PDF URL found:', finalPdfUrl);
            break;
          }
        }
        
        // Wait before retrying
        if (attempt < 2) {
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      }

      if (!reportData) {
        throw new Error('Failed to fetch report data');
      }

      // Note: Files are now saved by the PDF generation function (which has service role access)
      // This avoids RLS policy issues where vendors can't insert files for renters
      if (!finalPdfUrl) {
        console.warn('PDF URL not available - PDF generation may have failed');
        setError((prev) => prev + ' PDF generation may have failed. Please check the report. ');
      } else {
        console.log('PDF generated and files should be saved by PDF generation function');
      }

      // Create notifications for both vendor and renter using database function
      const { error: notifError } = await supabase.rpc('create_booking_completion_notifications', {
        p_vendor_id: vendorId,
        p_renter_id: renterId,
        p_booking_id: bookingId,
        p_listing_title: listingTitle,
        p_has_pdf: !!finalPdfUrl,
      });

      if (notifError) {
        console.error('Error creating notifications:', notifError);
        // Try fallback: create vendor notification directly (they can create their own)
        const { error: vendorNotifError } = await supabase
          .from('notifications')
          .insert({
            user_id: vendorId,
            type: 'booking_update',
            title: 'Booking Completed',
            message: pdfUrl 
              ? `Your booking for "${listingTitle}" has been marked as complete. The after-action report has been saved to your files.`
              : `Your booking for "${listingTitle}" has been marked as complete.`,
            related_id: bookingId,
            is_read: false,
          });
        if (vendorNotifError) {
          console.error('Error creating vendor notification (fallback):', vendorNotifError);
        }
        setError((prev) => prev + ' Failed to create some notifications. ');
      }

      // Send thank you email only if PDF was generated successfully
      // (The email function is called from within the PDF generation function)
      if (!pdfUrl) {
        console.warn('PDF was not generated, so thank you email was not sent');
      }

      onSubmit();
      onClose();
    } catch (err: any) {
      console.error('Error submitting report:', err);
      setError(err.message || 'Failed to submit report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">After-Action Report</h2>
            <p className="text-sm text-slate-600 mt-1">{listingTitle}</p>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 transition-colors"
            disabled={submitting}
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
              <Upload className="w-4 h-4" />
              Photos of Item and Damage
            </label>
            <p className="text-sm text-slate-600 mb-3">
              Upload photos showing the item condition and any damage. You can upload multiple photos.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
              {photos.map((photo, index) => (
                <div key={index} className="relative aspect-square rounded-lg overflow-hidden border-2 border-slate-200">
                  <img
                    src={photo.preview}
                    alt={`Upload ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                  {photo.uploading && (
                    <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                      <Loader className="w-6 h-6 text-white animate-spin" />
                    </div>
                  )}
                  {!photo.uploading && (
                    <button
                      type="button"
                      onClick={() => removePhoto(index)}
                      className="absolute top-2 right-2 bg-red-500 text-white p-1.5 rounded-full hover:bg-red-600 transition-colors"
                      disabled={submitting}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}

              <label className="aspect-square rounded-lg border-2 border-dashed border-slate-300 hover:border-blue-500 flex flex-col items-center justify-center cursor-pointer transition-colors bg-slate-50 hover:bg-blue-50">
                <Upload className="w-8 h-8 text-slate-400 mb-2" />
                <span className="text-sm text-slate-600">Add Photos</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                  disabled={submitting}
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
              <FileText className="w-4 h-4" />
              Description of Damage (Optional)
            </label>
            <textarea
              value={damageDescription}
              onChange={(e) => setDamageDescription(e.target.value)}
              placeholder="Describe any damage or issues found during inspection..."
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 resize-none"
              rows={4}
              disabled={submitting}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Collection Time
            </label>
            <input
              type="datetime-local"
              value={collectionTime}
              onChange={(e) => setCollectionTime(e.target.value)}
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              required
              disabled={submitting}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2 flex items-center gap-2">
              <User className="w-4 h-4" />
              Inspector Name
            </label>
            <input
              type="text"
              value={inspectorName}
              onChange={(e) => setInspectorName(e.target.value)}
              placeholder="Name of person who inspected the item"
              className="w-full px-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              required
              disabled={submitting}
            />
          </div>

          <div className="flex gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-6 py-3 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 px-6 py-3 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader className="w-5 h-5 animate-spin" />
                  Submitting...
                </>
              ) : (
                'Submit Report & Complete Booking'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
