import React from "react";

export default function MarketingInsights() {
  return (
    <div className="p-6 space-y-6">
      <h2 className="text-2xl font-bold">Marketing Insights</h2>
      <p className="text-sm text-slate-600">Traffic, referral sources, and conversion rates (integrate analytics provider).</p>

      <div className="bg-white p-4 rounded shadow text-center text-slate-400">[Analytics charts placeholder]</div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded p-3 shadow">
          <div className="text-xs text-slate-500">Visitors (30d)</div>
          <div className="text-lg font-semibold">—</div>
        </div>
        <div className="bg-white rounded p-3 shadow">
          <div className="text-xs text-slate-500">Conversion rate</div>
          <div className="text-lg font-semibold">—</div>
        </div>
      </div>
    </div>
  );
}
