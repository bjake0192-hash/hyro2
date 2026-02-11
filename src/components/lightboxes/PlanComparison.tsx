import React from "react";

export default function PlanComparison() {
  const plans = [
    { id: "free", title: "Starter", price: "Free", bullets: ["Basic listings", "Community support"] },
    { id: "pro", title: "Pro", price: "£29 / mo", bullets: ["Advanced reports", "Priority support", "More listings"] },
    { id: "enterprise", title: "Enterprise", price: "Custom", bullets: ["SLA", "Onboarding", "Custom integrations"] },
  ];

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <h2 className="text-2xl font-bold">Compare Plans</h2>
      <div className="grid md:grid-cols-3 gap-4">
        {plans.map((p) => (
          <div key={p.id} className="bg-white p-4 rounded shadow">
            <div className="text-xs text-slate-500">{p.title}</div>
            <div className="text-xl font-semibold mt-2">{p.price}</div>
            <ul className="mt-3 text-sm text-slate-600 space-y-1">
              {p.bullets.map((b) => (
                <li key={b}>• {b}</li>
              ))}
            </ul>
            <div className="mt-4">
              <button className="px-3 py-2 bg-emerald-600 text-white rounded">Choose</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
