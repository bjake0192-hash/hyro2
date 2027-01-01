import { useState, useEffect } from 'react';
import { FileText, Download, Calendar, User, Image as ImageIcon } from 'lucide-react';
import BrandedLoader from './BrandedLoader';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { resolveStorageUrl } from '../lib/storage';

type AfterActionReportsProps = {
  listingId: string;
};

type Report = {
  id: string;
  booking_id: string;
  photos: string[];
  damage_description: string | null;
  collection_time: string;
  inspector_name: string;
  pdf_url: string | null;
  created_at: string;
  renter: {
    full_name: string;
  };
};

export default function AfterActionReports({ listingId }: AfterActionReportsProps) {
  const { user } = useAuth();
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, { photos: string[], pdf?: string }>>({});

  useEffect(() => {
    fetchReports();
  }, [listingId]);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('after_action_reports')
        .select(`
          *
        `)
        .eq('listing_id', listingId)
        .eq('vendor_id', user?.id)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReports(data || []);
      
      // Since bucket is now public, use URLs directly
      // But we'll still store them in signedUrls for consistency with the component logic
      if (data && data.length > 0) {
        const urlMap: Record<string, { photos: string[], pdf?: string }> = {};
        
        for (const report of data) {
          // For public bucket, use URLs directly
          // Photos
          const photoUrls: string[] = await Promise.all(
            (report.photos || []).map(async (url: string) => (await resolveStorageUrl(url)) || url)
          );
          
          // PDF - use the stored URL directly since bucket is public
          let pdfUrl: string | undefined = report.pdf_url || undefined;
          
          // If PDF URL exists, verify and potentially fix it
          if (pdfUrl) {
            console.log(`[AAR] Processing PDF URL for report ${report.id}:`, pdfUrl);
            
            try {
              // Check if URL is valid
              const urlObj = new URL(pdfUrl);
              
              // Check if it's already a public URL format
              if (pdfUrl.includes('/storage/v1/object/public/')) {
                // Already a public URL, use as-is
                console.log('[AAR] PDF URL is already public format:', pdfUrl);
              } else {
                // Try to extract path and generate public URL
                // Handle different URL formats:
                // 1. /storage/v1/object/sign/... (signed URL)
                // 2. /storage/v1/object/public/... (public URL - should have been caught above)
                // 3. Just the path like "reports/bookingId/timestamp.pdf"
                let path: string | null = null;
                
                // Try to extract from signed URL format
                const signedMatch = urlObj.pathname.match(/\/storage\/v1\/object\/sign\/after-action-reports\/(.+)$/);
                if (signedMatch) {
                  path = signedMatch[1];
                  console.log('[AAR] Extracted path from signed URL:', path);
                } else {
                  // Try to extract from any URL format
                  const anyMatch = urlObj.pathname.match(/after-action-reports\/(.+)$/) || 
                                  urlObj.pathname.match(/reports\/(.+)$/);
                  if (anyMatch) {
                    path = anyMatch[1];
                    console.log('[AAR] Extracted path from URL:', path);
                  } else if (!pdfUrl.startsWith('http')) {
                    // If it's not a full URL, assume it's already a path
                    path = pdfUrl;
                    console.log('[AAR] Using as direct path:', path);
                  }
                }
                
                if (path) {
                  const { data: { publicUrl } } = supabase.storage
                    .from('after-action-reports')
                    .getPublicUrl(path);
                  pdfUrl = publicUrl;
                  console.log('[AAR] Fixed PDF URL from path:', path, 'to:', pdfUrl);
                  
                  // Test if the PDF URL is accessible (only if pdfUrl is defined)
                  if (pdfUrl) {
                    try {
                      const testResponse = await fetch(pdfUrl, { method: 'HEAD' });
                      if (!testResponse.ok) {
                        console.warn('[AAR] PDF URL test failed:', testResponse.status, testResponse.statusText);
                      } else {
                        console.log('[AAR] PDF URL verified and accessible');
                      }
                    } catch (testErr) {
                      console.warn('[AAR] PDF URL test error:', testErr);
                    }
                  }
                } else {
                  console.warn('[AAR] Could not extract path from PDF URL:', pdfUrl);
                }
              }
            } catch (err) {
              // If URL parsing fails, try to construct a valid public URL
              console.warn('[AAR] Invalid PDF URL format, attempting to fix:', pdfUrl, err);
              
              // Extract path from the URL if possible (even if it's not a valid URL)
              const pathMatch = pdfUrl.match(/after-action-reports\/(.+)$/) || 
                               pdfUrl.match(/reports\/(.+)$/);
              if (pathMatch) {
                const { data: { publicUrl } } = supabase.storage
                  .from('after-action-reports')
                  .getPublicUrl(pathMatch[1]);
                pdfUrl = publicUrl;
                console.log('[AAR] Fixed PDF URL from invalid format:', pdfUrl);
              } else {
                console.error('[AAR] Could not fix PDF URL:', pdfUrl);
                // Set to undefined so it won't show a broken link
                pdfUrl = undefined;
              }
            }
          } else {
            console.warn('[AAR] No PDF URL for report:', report.id);
          }
          
          urlMap[report.id] = {
            photos: photoUrls,
            pdf: pdfUrl ? ((await resolveStorageUrl(pdfUrl)) || pdfUrl) : pdfUrl,
          };
        }
        
        setSignedUrls(urlMap);
      }
    } catch (error) {
      console.error('Error fetching reports:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <>
        <BrandedLoader show={true} message="Loading reports..." />
        <div className="py-12" />
      </>
    );
  }

  if (reports.length === 0) {
    return (
      <div className="bg-slate-50 rounded-xl border-2 border-dashed border-slate-300 p-8 text-center">
        <FileText className="w-12 h-12 text-slate-400 mx-auto mb-3" />
        <p className="text-slate-600 font-medium mb-1">No After-Action Reports</p>
        <p className="text-sm text-slate-500">Reports will appear here when bookings are completed</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
        <FileText className="w-5 h-5 text-blue-600" />
        After-Action Reports ({reports.length})
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((report) => (
          <div
            key={report.id}
            className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:shadow-lg transition-shadow"
          >
            <div className="aspect-video bg-slate-100 relative">
              {signedUrls[report.id]?.photos && signedUrls[report.id].photos.length > 0 ? (
                <img
                  src={signedUrls[report.id].photos[0]}
                  alt="Report preview"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    // Fallback to original URL if signed URL fails
                    if (report.photos && report.photos[0]) {
                      (e.target as HTMLImageElement).src = report.photos[0];
                    }
                  }}
                />
              ) : report.photos && report.photos.length > 0 ? (
                <img
                  src={report.photos[0]}
                  alt="Report preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <ImageIcon className="w-12 h-12 text-slate-300" />
                </div>
              )}
              <div className="absolute top-2 right-2 bg-blue-600 text-white px-2 py-1 rounded text-xs font-semibold">
                {report.photos?.length || 0} photos
              </div>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex items-center text-sm text-slate-600">
                <User className="w-4 h-4 mr-2" />
                <span>Customer: {report.renter?.full_name}</span>
              </div>

              <div className="flex items-center text-sm text-slate-600">
                <Calendar className="w-4 h-4 mr-2" />
                <span>
                  {new Date(report.collection_time).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              <div className="flex items-center text-sm text-slate-600">
                <User className="w-4 h-4 mr-2" />
                <span>Inspector: {report.inspector_name}</span>
              </div>

              {report.damage_description && (
                <p className="text-sm text-slate-700 line-clamp-2 italic">
                  "{report.damage_description}"
                </p>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => setSelectedReport(report)}
                  className="flex-1 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
                >
                  View Details
                </button>
                {(signedUrls[report.id]?.pdf || report.pdf_url) && (
                  <a
                    href={signedUrls[report.id]?.pdf || report.pdf_url || '#'}
                    download
                    className="px-3 py-2 bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition-colors flex items-center justify-center"
                    title="Download PDF"
                  >
                    <Download className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {selectedReport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">Report Details</h3>
              <button
                onClick={() => setSelectedReport(null)}
                className="text-slate-400 hover:text-slate-600 text-2xl"
              >
                ×
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-slate-600 mb-1">Customer</p>
                  <p className="font-semibold text-slate-900">{selectedReport.renter?.full_name}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600 mb-1">Collection Time</p>
                  <p className="font-semibold text-slate-900">
                    {new Date(selectedReport.collection_time).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-slate-600 mb-1">Inspector</p>
                  <p className="font-semibold text-slate-900">{selectedReport.inspector_name}</p>
                </div>
                <div>
                  <p className="text-sm text-slate-600 mb-1">Report Created</p>
                  <p className="font-semibold text-slate-900">
                    {new Date(selectedReport.created_at).toLocaleDateString('en-GB')}
                  </p>
                </div>
              </div>

              {selectedReport.damage_description && (
                <div>
                  <p className="text-sm text-slate-600 mb-2">Damage Description</p>
                  <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                    <p className="text-slate-800 whitespace-pre-wrap">{selectedReport.damage_description}</p>
                  </div>
                </div>
              )}

              <div>
                <p className="text-sm text-slate-600 mb-3">Photos ({selectedReport.photos?.length || 0})</p>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {(signedUrls[selectedReport.id]?.photos || selectedReport.photos || []).map((photo, index) => (
                    <a
                      key={index}
                      href={signedUrls[selectedReport.id]?.photos?.[index] || photo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="aspect-square rounded-lg overflow-hidden border-2 border-slate-200 hover:border-blue-500 transition-colors"
                    >
                      <img
                        src={signedUrls[selectedReport.id]?.photos?.[index] || photo}
                        alt={`Photo ${index + 1}`}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          // Fallback to original URL if signed URL fails
                          if (selectedReport.photos && selectedReport.photos[index]) {
                            (e.target as HTMLImageElement).src = selectedReport.photos[index];
                          }
                        }}
                      />
                    </a>
                  ))}
                </div>
              </div>

              {(signedUrls[selectedReport.id]?.pdf || selectedReport.pdf_url) ? (
                <div className="pt-4 border-t border-slate-200 space-y-3">
                  <div className="flex gap-3">
                    <button
                      onClick={async () => {
                        const pdfUrl = signedUrls[selectedReport.id]?.pdf || selectedReport.pdf_url;
                        if (!pdfUrl || pdfUrl === '#') {
                          alert('PDF URL is not available. The PDF may not have been generated correctly.');
                          return;
                        }

                        console.log('[AAR] View button clicked, PDF URL:', pdfUrl);
                        
                        // Test if URL is accessible before opening
                        try {
                          const response = await fetch(pdfUrl, { method: 'HEAD' });
                          if (!response.ok) {
                            console.error('[AAR] View failed:', response.status, response.statusText);
                            alert(`Failed to load PDF: ${response.status} ${response.statusText}. The file may not exist.`);
                            return;
                          }
                          console.log('[AAR] View URL verified, opening in new tab');
                          window.open(pdfUrl, '_blank', 'noopener,noreferrer');
                        } catch (err: any) {
                          console.error('[AAR] View error:', err);
                          alert(`Failed to load PDF: ${err.message}. Please check the file URL.`);
                        }
                      }}
                      className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-semibold flex items-center justify-center gap-2"
                    >
                      <FileText className="w-5 h-5" />
                      View PDF
                    </button>
                    <button
                      onClick={async () => {
                        const pdfUrl = signedUrls[selectedReport.id]?.pdf || selectedReport.pdf_url;
                        if (!pdfUrl || pdfUrl === '#') {
                          alert('PDF URL is not available. The PDF may not have been generated correctly.');
                          return;
                        }

                        console.log('[AAR] Download button clicked, PDF URL:', pdfUrl);
                        
                        try {
                          // Fetch the file as a blob to force download
                          const response = await fetch(pdfUrl);
                          
                          if (!response.ok) {
                            console.error('[AAR] Download failed:', response.status, response.statusText);
                            alert(`Failed to download PDF: ${response.status} ${response.statusText}. The file may not exist.`);
                            return;
                          }

                          // Get the file as a blob
                          const blob = await response.blob();
                          console.log('[AAR] PDF fetched successfully, creating download link');

                          // Create a temporary URL for the blob
                          const blobUrl = window.URL.createObjectURL(blob);
                          
                          // Create a temporary anchor element and trigger download
                          const link = document.createElement('a');
                          link.href = blobUrl;
                          link.download = `After-Action-Report-${selectedReport.id}.pdf`;
                          document.body.appendChild(link);
                          link.click();
                          
                          // Clean up
                          document.body.removeChild(link);
                          window.URL.revokeObjectURL(blobUrl);
                          
                          console.log('[AAR] Download initiated successfully');
                        } catch (err: any) {
                          console.error('[AAR] Download error:', err);
                          alert(`Failed to download PDF: ${err.message}. Please check the file URL.`);
                        }
                      }}
                      className="flex-1 px-6 py-3 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors font-semibold flex items-center justify-center gap-2"
                    >
                      <Download className="w-5 h-5" />
                      Download PDF
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 text-center">
                    View opens the PDF in a new tab. Download saves it to your device.
                  </p>
                </div>
              ) : (
                <div className="pt-4 border-t border-slate-200">
                  <div className="w-full px-6 py-3 bg-slate-100 text-slate-600 rounded-lg font-semibold flex items-center justify-center gap-2">
                    <FileText className="w-5 h-5" />
                    PDF Not Available
                  </div>
                  <p className="text-xs text-slate-500 mt-2 text-center">
                    The PDF was not generated for this report.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
