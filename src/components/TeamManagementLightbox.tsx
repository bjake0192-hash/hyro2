// src/components/TeamManagementLightbox.tsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import Lightbox from "./Lightbox";
import { Button } from "@/components/ui/button";

export type Member = {
  id: string;
  full_name: string;
  email: string;
  role?: string;
};

export type Job = {
  id: string;
  title: string;
  date: string;
  status?: string;
  listing_id?: string;
};

type Props = {
  team: Member[];
  jobs?: Record<string, Job[]>; // member id -> jobs
  bookings?: Record<string, any[]>; // member id -> full booking objects
  open: boolean;
  onClose: () => void;
  onViewBooking?: (booking: any) => void;
};

export default function TeamManagementLightbox({ team, jobs = {}, bookings = {}, open, onClose, onViewBooking }: Props) {
  const navigate = useNavigate();
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [viewJobs, setViewJobs] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);

  const handleSave = (updated: Member) => {
    setSelectedMember(updated);
  };

  const allMemberJobs = selectedMember ? jobs[selectedMember.id] || [] : [];
  
  // Filter jobs based on completion status
  const activeJobs = allMemberJobs.filter(job => job.status !== 'completed');
  const completedJobs = allMemberJobs.filter(job => job.status === 'completed');
  
  // Show active jobs by default, or completed jobs if toggle is on
  const memberJobs = showCompleted ? completedJobs : activeJobs;

  return (
    <Lightbox
      open={open}
      onClose={() => {
        onClose();
        setSelectedMember(null);
        setViewJobs(false);
      }}
      title={
        selectedMember
          ? viewJobs
            ? `Jobs for ${selectedMember.full_name}`
            : `Account Details — ${selectedMember.full_name}`
          : "Team Management"
      }
    >
      {!selectedMember ? (
        <div className="space-y-2 max-h-96 overflow-auto">
          {team.length === 0 ? (
            <div className="text-sm text-slate-500">No team members yet.</div>
          ) : (
            [...team]
              .sort((a, b) => a.full_name.localeCompare(b.full_name))
              .map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between p-3 border rounded cursor-pointer hover:bg-slate-50"
                  onClick={() => setSelectedMember(m)}
                >
                  <div>
                    <div className="font-medium">{m.full_name}</div>
                    <div className="text-xs text-slate-500">{m.email}</div>
                  </div>
                  <div className="text-sm text-slate-600">{m.role || "Member"}</div>
                </div>
              ))
          )}
        </div>
      ) : viewJobs ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-slate-900">
              {showCompleted ? 'Completed Jobs' : 'Active Jobs'}
            </h3>
            <div className="flex gap-2">
              {!showCompleted && completedJobs.length > 0 && (
                <Button 
                  onClick={() => setShowCompleted(true)} 
                  className="bg-green-600 text-white text-sm px-3 py-1.5"
                >
                  Completed Jobs ({completedJobs.length})
                </Button>
              )}
              {showCompleted && (
                <Button 
                  onClick={() => setShowCompleted(false)} 
                  className="bg-blue-600 text-white text-sm px-3 py-1.5"
                >
                  Active Jobs ({activeJobs.length})
                </Button>
              )}
            </div>
          </div>
          
          <div className="space-y-2 max-h-96 overflow-auto">
            {memberJobs.length === 0 ? (
              <div className="text-sm text-slate-500 text-center py-8">
                {showCompleted ? 'No completed jobs.' : 'No active jobs assigned.'}
              </div>
            ) : (
              memberJobs.map((job) => {
                const fullBooking = selectedMember && bookings[selectedMember.id] 
                  ? bookings[selectedMember.id].find((b: any) => b.id === job.id)
                  : null;
                
                return (
                  <div 
                    key={job.id} 
                    className="p-3 border rounded hover:bg-slate-50 cursor-pointer transition-colors"
                    onClick={() => {
                      if (onViewBooking && fullBooking) {
                        onViewBooking(fullBooking);
                        onClose();
                      }
                    }}
                  >
                    <div className="font-medium">{job.title}</div>
                    <div className="text-xs text-slate-500 mt-1">
                      {new Date(job.date).toLocaleDateString()}
                    </div>
                    {job.status && (
                      <div className="mt-2">
                        <span className={`text-xs px-2 py-1 rounded-full ${
                          job.status === 'completed' 
                            ? 'bg-green-100 text-green-700' 
                            : job.status === 'active' || job.status === 'confirmed'
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}>
                          {job.status}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
          
          <div className="flex justify-end mt-4">
            <Button onClick={() => {
              setViewJobs(false);
              setShowCompleted(false);
            }} className="bg-slate-200 text-slate-900">
              Back
            </Button>
          </div>
        </div>
      ) : (
        <ChildAccountForm
          member={selectedMember}
          onCancel={() => setSelectedMember(null)}
          onSave={handleSave}
          onViewJobs={() => setViewJobs(true)}
        />
      )}
    </Lightbox>
  );
}

type FormProps = {
  member: Member;
  onSave: (m: Member) => void;
  onCancel: () => void;
  onViewJobs: () => void;
};

function ChildAccountForm({ member, onSave, onCancel, onViewJobs }: FormProps) {
  const [name, setName] = useState(member.full_name);
  const [email, setEmail] = useState(member.email);
  const [role, setRole] = useState(member.role || "Member");

  const handleSubmit = () => {
    onSave({ ...member, full_name: name, email, role });
  };

  return (
    <div className="space-y-4 max-w-md">
      <div>
        <label className="block text-sm font-medium text-slate-700">Name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="mt-1 block w-full rounded border p-2"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700">Email</label>
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 block w-full rounded border p-2"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700">Role</label>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="mt-1 block w-full rounded border p-2"
        >
          <option>Member</option>
          <option>Admin</option>
        </select>
      </div>

      <div className="flex justify-between gap-2 mt-4">
        <Button onClick={onCancel} className="bg-slate-200 text-slate-900">
          Cancel
        </Button>
        <Button onClick={onViewJobs} className="bg-gray-400 text-white">
          View Jobs
        </Button>
        <Button onClick={handleSubmit} className="bg-indigo-600 text-white">
          Save
        </Button>
      </div>
    </div>
  );
}