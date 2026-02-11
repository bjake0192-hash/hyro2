// Filename: src/components/UpgradeBenefits.tsx
import React from 'react';

type Props = {
  onSubscribe: () => void;
};

export default function UpgradeBenefits({ onSubscribe }: Props) {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold">Upgrade to Hyro Pro</h2>
      <p className="text-gray-600">Get more listings, priority support, advanced analytics and a 14-day free trial.</p>

      <ul className="space-y-3">
        <li className="flex gap-3 items-start">
          <div className="w-8 h-8 rounded bg-blue-50 grid place-items-center">✓</div>
          <div>
            <div className="font-semibold">Advanced Financial Reports</div>
            <div className="text-sm text-gray-600">Full performance graphs and CSV exports.</div>
          </div>
        </li>
      </ul>

      <button
        onClick={onSubscribe}
        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
      >
        Start Free Trial
      </button>
    </div>
  );
}
