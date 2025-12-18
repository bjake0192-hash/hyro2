import React from "react";

type Props = {
  onSubscribe?: () => void;
};

export default function UpgradeBenefits({ onSubscribe }: Props) {
  return (
    <div className="p-6 space-y-6 max-w-2xl">
      <h2 className="text-2xl font-bold">Upgrade to Hyro Pro</h2>
      <p className="text-sm text-slate-600">Try the Pro plan free for 14 days — more listings, deeper analytics, priority support.</p>

      <ul className="space-y-3">
        <li className="flex gap-3">
          <div className="w-8 h-8 rounded bg-emerald-50 grid place-items-center">✓</div>
          <div>
            <div className="font-semibold">Advanced Financial Reports</div>
            <div className="text-sm text-slate-500">Export CSVs, filter by date-range and download statements.</div>
          </div>
        </li>

        <li className="flex gap-3">
          <div className="w-8 h-8 rounded bg-emerald-50 grid place-items-center">✓</div>
          <div>
            <div className="font-semibold">Priority Support</div>
            <div className="text-sm text-slate-500">Faster onboarding and dedicated support channel.</div>
          </div>
        </li>

        <li className="flex gap-3">
          <div className="w-8 h-8 rounded bg-emerald-50 grid place-items-center">✓</div>
          <div>
            <div className="font-semibold">Unlimited Team Seats</div>
            <div className="text-sm text-slate-500">Invite collaborators and manage permissions.</div>
          </div>
        </li>
      </ul>

      <div className="flex justify-end gap-3 pt-4 border-t">
        <button
          onClick={() => onSubscribe?.()}
          className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold shadow"
        >
          Start 14-day free trial
        </button>
      </div>
    </div>
  );
}
