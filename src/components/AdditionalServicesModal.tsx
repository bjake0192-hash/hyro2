import { useState } from 'react';
import { X, Upload, Calendar } from 'lucide-react';
import ListingSupportQuestionnaire from './ListingSupportQuestionnaire';

type AdditionalServicesModalProps = {
  onClose: () => void;
};

export default function AdditionalServicesModal({ onClose }: AdditionalServicesModalProps) {
  const [showListingSupport, setShowListingSupport] = useState(false);

  const handleListingSupport = () => {
    setShowListingSupport(true);
  };

  const handleStrategySession = () => {
    // TODO: Implement strategy session booking
    console.log('Book a strategy session clicked');
    // Could open a calendar booking widget, navigate to a page, or trigger an email
    alert('Strategy session booking coming soon!');
  };

  if (showListingSupport) {
    return <ListingSupportQuestionnaire onClose={() => setShowListingSupport(false)} />;
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <h2 className="text-2xl font-bold text-slate-900">Additional Services</h2>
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Listing Support Card */}
            <button
              onClick={handleListingSupport}
              className="group bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-200 rounded-xl p-6 hover:border-blue-400 hover:shadow-lg transition-all text-left"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="p-3 bg-blue-600 rounded-lg group-hover:scale-110 transition-transform">
                  <Upload className="w-6 h-6 text-white" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Listing Support</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                We upload your entire inventory for you, and optimize your opportunity.
              </p>
            </button>

            {/* Strategy Session Card */}
            <button
              onClick={handleStrategySession}
              className="group bg-gradient-to-br from-purple-50 to-pink-50 border-2 border-purple-200 rounded-xl p-6 hover:border-purple-400 hover:shadow-lg transition-all text-left"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="p-3 bg-purple-600 rounded-lg group-hover:scale-110 transition-transform">
                  <Calendar className="w-6 h-6 text-white" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-slate-900 mb-2">Book a Strategy Session</h3>
              <p className="text-slate-600 text-sm leading-relaxed">
                Schedule a consultation to optimize your business strategy and maximize your rental opportunities.
              </p>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

