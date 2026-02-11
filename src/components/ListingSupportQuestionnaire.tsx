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
      const { data: { session } } = await supabase.auth.getSession();
      const access_token = session?.access_token;

      if (!access_token) {
        throw new Error("Not authenticated");
      }

      const totalPrice = listingCount * pricePerListing;

      // Create Stripe Checkout Session for one-time payment
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co'}/functions/v1/create-checkout-session`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${access_token}`,
            apikey: import.meta.env.VITE_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZjeGNyY29ubHNybGZtd2hycnFmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTk2NjA4NjEsImV4cCI6MjA3NTIzNjg2MX0.u6kS-hXU8OYH_CU1aVO4jQGG7GQKkM023DYCpBtbrgI',
          },
          body: JSON.stringify({
            amount: totalPrice,
            description: `Listing Support - ${listingCount} listing${listingCount !== 1 ? 's' : ''}`,
            metadata: {
              service_type: 'listing_support',
              listing_count: listingCount.toString(),
              user_id: user.id,
            },
            success_url: `${window.location.origin}/dashboard?payment=success&service=listing_support&listings=${listingCount}`,
            cancel_url: `${window.location.origin}/dashboard?payment=cancelled`,
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || "Failed to create checkout session");
      }

      const data = await response.json();
      
      if (data.url) {
        // Redirect to Stripe Checkout
        window.location.href = data.url;
      } else {
        throw new Error("No checkout URL returned");
      }
    } catch (error: any) {
      console.error("Error creating checkout session:", error);
      alert(`Failed to proceed to payment: ${error.message || 'Please try again.'}`);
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
                  By proceeding, you will be redirected to Stripe Checkout to complete your payment. Once payment is confirmed, our team will contact you within 24 hours to begin the process.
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
                  {submitting ? 'Processing...' : 'Proceed to Payment'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

