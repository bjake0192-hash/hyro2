import React from "react";

export default function AddFunds() {
  return (
    <div className="p-6 space-y-6">
      <h2 className="text-2xl font-bold">Billing & Payments</h2>
      <p className="text-sm text-slate-600">Add funds to your account, manage billing details, or update card information.</p>

      <div className="bg-white p-4 rounded shadow">
        <div className="text-sm text-slate-500">Balance</div>
        <div className="text-2xl font-semibold mt-2">£0.00</div>
        <div className="mt-3">
          <button className="px-3 py-2 bg-slate-900 text-white rounded">Add funds</button>
        </div>
      </div>
    </div>
  );
}
