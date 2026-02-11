import React from "react";

type Member = {
  id: string | number;
  name: string;
  email: string;
  role?: string;
};

type UserManagementProps = {
  members?: Member[];
  onSelect?: (id: string | number) => void; // optional callback for clicking a member
};

export default function UserManagement({ members = [], onSelect }: UserManagementProps) {
  return (
    <div className="p-6 space-y-4 max-w-3xl">
      <h2 className="text-2xl font-bold">User Management</h2>
      <p className="text-sm text-slate-600">Invite team members, set roles, and manage access.</p>

      <div className="space-y-2 max-h-64 overflow-auto">
        {members.length === 0 ? (
          <div className="text-sm text-slate-500">No team members yet.</div>
        ) : (
          members.map((m) => (
            <div
              key={m.id}
              className="flex items-center justify-between p-3 border rounded hover:bg-slate-50 cursor-pointer"
              onClick={() => onSelect?.(m.id)}
            >
              <div>
                <div className="font-medium">{m.name}</div>
                <div className="text-xs text-slate-500">{m.email}</div>
              </div>
              <div className="text-sm text-slate-600">{m.role || "Member"}</div>
            </div>
          ))
        )}
      </div>

      <div className="flex justify-end pt-3">
        <button className="px-3 py-2 bg-slate-900 text-white rounded">Invite member</button>
      </div>
    </div>
  );
}