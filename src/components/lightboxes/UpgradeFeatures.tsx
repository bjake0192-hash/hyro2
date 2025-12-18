import React from "react";
import { CheckCircle, Star, BarChart3, HeadphonesIcon, Zap } from "lucide-react";

type UpgradeFeaturesProps = {
  onClose: () => void;
};

export default function UpgradeFeatures({ onClose }: UpgradeFeaturesProps) {
  const features = [
    {
      icon: <Star className="w-6 h-6 text-yellow-500" />,
      title: "Unlimited Listings",
      description: "Add as many listings as you need without restrictions",
    },
    {
      icon: <BarChart3 className="w-6 h-6 text-blue-500" />,
      title: "Advanced Analytics",
      description: "Get detailed insights into your bookings and revenue",
    },
    {
      icon: <HeadphonesIcon className="w-6 h-6 text-green-500" />,
      title: "Priority Support",
      description: "24/7 dedicated support team for all your needs",
    },
    {
      icon: <Zap className="w-6 h-6 text-purple-500" />,
      title: "Premium Features",
      description: "Access to exclusive tools and features",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-2xl font-bold text-slate-900 mb-2">Hyro Pro Features</h2>
        <p className="text-slate-600">Unlock the full potential of your business</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {features.map((feature, index) => (
          <div
            key={index}
            className="p-4 bg-slate-50 rounded-lg border border-slate-200 hover:border-indigo-300 transition-colors"
          >
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 mt-1">{feature.icon}</div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-1">{feature.title}</h3>
                <p className="text-sm text-slate-600">{feature.description}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-gradient-to-br from-indigo-50 to-sky-50 rounded-lg p-6 border border-indigo-200">
        <div className="flex items-center gap-2 mb-3">
          <CheckCircle className="w-5 h-5 text-indigo-600" />
          <h3 className="font-semibold text-slate-900">Coming Soon</h3>
        </div>
        <p className="text-sm text-slate-700">
          We're constantly adding new features to Hyro Pro. Stay tuned for exciting updates!
        </p>
      </div>

      <div className="flex gap-3">
        <button
          onClick={onClose}
          className="flex-1 px-4 py-2 bg-slate-200 text-slate-700 rounded-lg font-semibold hover:bg-slate-300 transition-colors"
        >
          Close
        </button>
        <button
          onClick={() => {
            onClose();
            // Navigate to upgrade page (will open on desktop)
            window.location.href = "/upgrade";
          }}
          className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors"
        >
          View Full Details
        </button>
      </div>
    </div>
  );
}

