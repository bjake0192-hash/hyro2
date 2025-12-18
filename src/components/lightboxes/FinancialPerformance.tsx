import React from "react";

type Props = {
  onClose: () => void;
};

export default function FinancialPerformance({ onClose }: Props) {
  return (
    <div className="p-6 space-y-6">
      <h2 className="text-2xl font-bold">Financial Performance</h2>
      <p className="text-gray-600">
        View revenue trends, subscription history, profit breakdowns and payout timelines.
      </p>

      <div className="bg-gray-100 rounded-xl p-4 text-center text-gray-500">
        📈 Charts & analytics coming soon
      </div>

      <button
        onClick={onClose}
        className="px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700"
      >
        Close
      </button>
    </div>
  );
} 
