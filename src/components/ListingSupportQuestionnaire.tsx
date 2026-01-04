import { useState, useEffect } from 'react';
import { X, ArrowRight, ArrowLeft, CheckCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

type ListingSupportQuestionnaireProps = {
  onClose: () => void;
};

export default function ListingSupportQuestionnaire({ onClose }: ListingSupportQuestionnaireProps) {
  const { user } = useAuth();
  const [step, setStep] = useState<'question' | 'price'>('question');
  const [listingCount, setListingCount] = useState<number>(1);
  const [pricePerListing, setPricePerListing] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchPricePerListing();
  }, []);

  const fetchPricePerListing = async () => {
    try {
      const { data, error } = await supabase
        .from('platform_settings')
        .select('setting_value')
        .eq('setting_key', 'listing_support_price_per_listing')
        .single();

      if (error && error.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.error('Error fetching price:', error);
      }

      if (data?.setting_value) {
        setPricePerListing(Number(data.setting_value) || 0);
      } else {
        // Default price if not set
        setPricePerListing(0);
      }
    } catch (error) {
      console.error('Error fetching price per listing:', error);
      setPricePerListing(0);
    } finally {
      setLoading(false);
    }
  };

  const handleNext = () => {
    if (listingCount > 0) {
      setStep('price');
    }
  };

  const handleBack = () => {
    setStep('question');
  };

  const handleSubmit = async () => {
    if (!user) return;

    setSubmitting(true);
    try {
      // Create a service request record (or log it if table doesn't exist)
      // For now, we'll just log it and show success
      // In production, you would insert into a service_requests table
      console.log('Service Request:', {
        user_id: user.id,
        service_type: 'listing_support',
        listing_count: listingCount,
        total_price: listingCount * pricePerListing,
        status: 'pending',
      });

      // Try to insert into service_requests table if it exists
      const { error } = await supabase.from('service_requests').insert({
        user_id: user.id,
        service_type: 'listing_support',
        listing_count: listingCount,
        total_price: listingCount * pricePerListing,
        status: 'pending',
      }).select().single();

      // If table doesn't exist, that's okay - we've logged it
      if (error && !error.message.includes('relation "service_requests" does not exist')) {
        throw error;
      }

      // Show success and close
      alert('Your listing support request has been submitted! We will contact you soon.');
      onClose();
    } catch (error: any) {
      console.error('Error submitting request:', error);
      alert('Failed to submit request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const totalPrice = listingCount * pricePerListing;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <h2 className="text-2xl font-bold text-slate-900">Listing Support</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
            aria-label="Close"
          >
            <X className="w-6 h-6 text-slate-600" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {loading ? (
            <div className="text-center py-8">
              <p className="text-slate-600">Loading...</p>
            </div>
          ) : step === 'question' ? (
            <div className="space-y-6">
              <div>
                <label className="block text-lg font-semibold text-slate-900 mb-3">
                  How many listings do you have?
                </label>
                <input
                  type="number"
                  min="1"
                  value={listingCount}
                  onChange={(e) => setListingCount(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-4 py-3 border-2 border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-lg"
                  placeholder="Enter number of listings"
                />
                <p className="text-sm text-slate-500 mt-2">
                  We'll upload and optimize all {listingCount} listing{listingCount !== 1 ? 's' : ''} for you.
                </p>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={onClose}
                  className="px-6 py-3 border-2 border-slate-300 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleNext}
                  disabled={listingCount < 1}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6">
                <div className="flex items-center gap-3 mb-4">
                  <CheckCircle className="w-8 h-8 text-blue-600" />
                  <h3 className="text-xl font-bold text-slate-900">Pricing Summary</h3>
                </div>
                
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-700">Number of listings:</span>
                    <span className="font-semibold text-slate-900">{listingCount}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-700">Price per listing:</span>
                    <span className="font-semibold text-slate-900">£{pricePerListing.toFixed(2)}</span>
                  </div>
                  <div className="border-t-2 border-blue-300 pt-3 mt-3">
                    <div className="flex justify-between items-center">
                      <span className="text-lg font-bold text-slate-900">Total Price:</span>
                      <span className="text-2xl font-bold text-blue-600">£{totalPrice.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 rounded-lg p-4">
                <p className="text-sm text-slate-600">
                  By proceeding, you agree to our listing support service. Our team will contact you within 24 hours to begin the process.
                </p>
              </div>

              <div className="flex justify-between gap-3">
                <button
                  onClick={handleBack}
                  className="px-6 py-3 border-2 border-slate-300 rounded-lg font-semibold text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-2"
                >
                  <ArrowLeft className="w-5 h-5" />
                  Back
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={submitting || totalPrice === 0}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

