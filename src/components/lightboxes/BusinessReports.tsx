import React from "react";

export default function BusinessReports() {
  return (
    <div className="p-6 space-y-6">
      <h2 className="text-2xl font-bold">Business Reports</h2>
      <p className="text-sm text-slate-600">Generate CSV and PDF reports for accounting and tax.</p>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded shadow">
          <div className="font-medium">Revenue report</div>
          <div className="text-sm text-slate-500">Select date range and download.</div>
          <div className="mt-3 flex gap-2">
            <button className="px-3 py-1 border rounded text-sm">Download CSV</button>
            <button className="px-3 py-1 border rounded text-sm">Download PDF</button>
          </div>
        </div>

        <div className="bg-white p-4 rounded shadow">
          <div className="font-medium">Bookings report</div>
          <div className="text-sm text-slate-500">All bookings, filters by status and listing.</div>
          <div className="mt-3">
            <button className="px-3 py-1 border rounded text-sm">Export</button>
          </div>
        </div>
      </div>
    </div>
  );
}
