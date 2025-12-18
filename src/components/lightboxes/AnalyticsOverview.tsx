import React from "react";

export default function AnalyticsOverview() {
  return (
    <div className="p-6 space-y-6">
      <h2 className="text-2xl font-bold">Analytics Overview</h2>
      <p className="text-sm text-slate-600">High-level KPIs for bookings, conversions and revenue.</p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3 rounded shadow text-center">
          <div className="text-xs text-slate-500">Bookings (30d)</div>
          <div className="font-semibold mt-1">—</div>
        </div>
        <div className="bg-white p-3 rounded shadow text-center">
          <div className="text-xs text-slate-500">Revenue (30d)</div>
          <div className="font-semibold mt-1">—</div>
        </div>
        <div className="bg-white p-3 rounded shadow text-center">
          <div className="text-xs text-slate-500">Conversion</div>
          <div className="font-semibold mt-1">—</div>
        </div>
        <div className="bg-white p-3 rounded shadow text-center">
          <div className="text-xs text-slate-500">Avg. booking value</div>
          <div className="font-semibold mt-1">—</div>
        </div>
      </div>

      <div className="bg-white p-4 rounded shadow text-center text-slate-400">[Charts placeholder]</div>
    </div>
  );
}
