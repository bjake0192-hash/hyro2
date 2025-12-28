// src/components/TeamManagementLightbox.tsx
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import Lightbox from "./Lightbox";
import { Button } from "@/components/ui/button";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";

export type Member = {
  id: string;
  full_name: string;
  email: string;
  role?: string;
  logo_url?: string;
  email_confirmed_at?: string | null; // Timestamp when email was confirmed, null if not confirmed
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
  onTeamUpdate?: () => void; // Callback to refresh team list after adding user
};

export default function TeamManagementLightbox({ team, jobs = {}, bookings = {}, open, onClose, onViewBooking, onTeamUpdate }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);
  const [viewJobs, setViewJobs] = useState(false);
  const [showCompleted, setShowCompleted] = useState(false);
  const [showAddUserForm, setShowAddUserForm] = useState(false);
  
  const maxChildAccounts = 3;
  const canAddUser = team.length < maxChildAccounts;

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
        setShowAddUserForm(false);
      }}
      title={
        selectedMember
          ? viewJobs
            ? `Jobs for ${selectedMember.full_name}`
            : `Account Details — ${selectedMember.full_name}`
          : showAddUserForm
          ? "Add Team Member"
          : "Team Management"
      }
      headerAction={
        !selectedMember && !showAddUserForm && (
          <Button
            onClick={() => {
              if (canAddUser) {
                setShowAddUserForm(true);
              } else {
                alert(`You have reached the maximum limit of ${maxChildAccounts} child accounts. Please upgrade to add more team members.`);
              }
            }}
            disabled={!canAddUser}
            className="flex items-center gap-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            Add User
          </Button>
        )
      }
    >
      {showAddUserForm ? (
        <CreateChildAccountForm
          onCancel={() => setShowAddUserForm(false)}
          onSuccess={() => {
            setShowAddUserForm(false);
            if (onTeamUpdate) {
              onTeamUpdate();
            }
          }}
        />
      ) : !selectedMember ? (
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
                  <div className="flex items-center gap-3">
                    {m.logo_url ? (
                      <img 
                        src={m.logo_url} 
                        alt={m.full_name} 
                        className="w-10 h-10 rounded-full object-cover border-2 border-slate-200"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-slate-200 flex items-center justify-center text-slate-400 text-sm font-semibold">
                        {m.full_name.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="font-medium">{m.full_name}</div>
                      <div className="text-xs text-slate-500">{m.email}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {!m.email_confirmed_at && (
                      <span className="text-xs px-2 py-1 rounded-full bg-yellow-100 text-yellow-700 font-medium">
                        Pending Email Confirmation
                      </span>
                    )}
                    <div className="text-sm text-slate-600">{m.role || "Member"}</div>
                  </div>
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
                    <div className="flex items-start gap-3">
                      {selectedMember?.logo_url && (
                        <img 
                          src={selectedMember.logo_url} 
                          alt={selectedMember.full_name} 
                          className="w-8 h-8 rounded-full object-cover border border-slate-200 flex-shrink-0"
                        />
                      )}
                      <div className="flex-1">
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
                    </div>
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
          onDelete={() => {
            setSelectedMember(null);
            if (onTeamUpdate) {
              onTeamUpdate();
            }
          }}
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
  onDelete?: () => void; // Callback to refresh team list after deletion
};

function ChildAccountForm({ member, onSave, onCancel, onViewJobs, onDelete }: FormProps) {
  const { user } = useAuth();
  const [name, setName] = useState(member.full_name);
  const [email, setEmail] = useState(member.email);
  const [role, setRole] = useState(member.role || "Member");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoUrl, setLogoUrl] = useState(member.logo_url || '');
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState("");
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setLogoFile(e.target.files[0]);
      // Preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogoUrl(reader.result as string);
      };
      reader.readAsDataURL(e.target.files[0]);
    }
  };

  const uploadLogo = async (): Promise<string | null> => {
    if (!logoFile || !user) return logoUrl;

    try {
      setUploadingLogo(true);
      const fileExt = logoFile.name.split('.').pop();
      const fileName = `${member.id}-${Date.now()}.${fileExt}`;
      const filePath = `profile-photos/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('business-assets')
        .upload(filePath, logoFile, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('business-assets')
        .getPublicUrl(filePath);

      return urlData.publicUrl;
    } catch (err: any) {
      console.error('Error uploading profile photo:', err);
      alert(err.message || 'Failed to upload profile photo');
      return null;
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async () => {
    let finalLogoUrl = logoUrl;
    
    if (logoFile) {
      const uploadedUrl = await uploadLogo();
      if (uploadedUrl) {
        finalLogoUrl = uploadedUrl;
      } else {
        return; // Don't save if upload failed
      }
    }

    // Update profile in database
    try {
      const updateData: any = {
        full_name: name,
        email: email,
      };
      
      // Only include logo_url if we have a value
      if (finalLogoUrl) {
        updateData.logo_url = finalLogoUrl;
      } else if (logoFile === null && logoUrl === '') {
        // If logo was removed, set to null
        updateData.logo_url = null;
      }
      
      const { error } = await supabase
        .from('profiles')
        .update(updateData)
        .eq('id', member.id);

      if (error) {
        console.error('Profile update error:', error);
        throw error;
      }

      onSave({ ...member, full_name: name, email, role, logo_url: finalLogoUrl });
    } catch (err: any) {
      console.error('Error updating child account:', err);
      alert(err.message || 'Failed to update account');
    }
  };

  const handleDelete = async () => {
    if (deleteConfirmationText !== "DELETE") {
      alert('Please type "DELETE" exactly to confirm deletion.');
      return;
    }

    setDeleting(true);
    try {
      // Call the delete-user-completely edge function
      const { data, error } = await supabase.functions.invoke('delete-user-completely', {
        body: {
          userId: member.id,
          email: member.email
        }
      });

      if (error) {
        throw error;
      }

      if (data?.success) {
        alert(`Child account "${member.full_name}" has been deleted successfully.`);
        setShowDeleteConfirm(false);
        setDeleteConfirmationText("");
        if (onDelete) {
          onDelete();
        }
      } else if (data?.error) {
        throw new Error(data.error);
      }
    } catch (err: any) {
      console.error('Error deleting child account:', err);
      alert(err.message || 'Failed to delete child account. Please try again.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4 max-w-md">
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">Profile Photo</label>
        <div className="flex items-center gap-4">
          {logoUrl && (
            <img 
              src={logoUrl} 
              alt="Profile" 
              className="w-20 h-20 rounded-full object-cover border-2 border-slate-200"
            />
          )}
          <div className="flex-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="block w-full text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
            <p className="text-xs text-slate-500 mt-1">JPG, PNG or WebP (max 5MB)</p>
          </div>
        </div>
      </div>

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
        <Button 
          onClick={handleSubmit} 
          className="bg-indigo-600 text-white"
          disabled={uploadingLogo}
        >
          {uploadingLogo ? 'Uploading...' : 'Save'}
        </Button>
      </div>

      <div className="mt-6 pt-6 border-t border-red-200">
        <div className="mb-3">
          <h3 className="text-sm font-semibold text-red-700 mb-1">Danger Zone</h3>
          <p className="text-xs text-slate-600">Permanently delete this child account. This action cannot be undone.</p>
        </div>
        <Button
          onClick={() => setShowDeleteConfirm(true)}
          className="bg-red-600 text-white hover:bg-red-700"
          disabled={deleting}
        >
          Delete Account
        </Button>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-red-700 mb-4">Delete Child Account</h3>
            <p className="text-sm text-slate-700 mb-4">
              Are you absolutely sure you want to delete <strong>{member.full_name}</strong> ({member.email})?
            </p>
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
              <p className="text-xs text-red-800 font-semibold mb-2">This will permanently delete:</p>
              <ul className="text-xs text-red-700 list-disc list-inside space-y-1">
                <li>User profile and all account data</li>
                <li>All assigned bookings</li>
                <li>All related records</li>
                <li>Auth account</li>
              </ul>
              <p className="text-xs text-red-800 font-semibold mt-2">This action CANNOT be undone!</p>
            </div>
            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Type <strong>"DELETE"</strong> to confirm:
              </label>
              <input
                type="text"
                value={deleteConfirmationText}
                onChange={(e) => setDeleteConfirmationText(e.target.value)}
                className="w-full rounded-lg border border-red-300 px-3 py-2 focus:border-red-500 focus:ring-2 focus:ring-red-200 outline-none"
                placeholder="Type DELETE to confirm"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeleteConfirmationText("");
                }}
                className="bg-slate-200 text-slate-900 hover:bg-slate-300"
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                onClick={handleDelete}
                className="bg-red-600 text-white hover:bg-red-700"
                disabled={deleting || deleteConfirmationText !== "DELETE"}
              >
                {deleting ? "Deleting..." : "Delete Account"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

type CreateChildAccountFormProps = {
  onCancel: () => void;
  onSuccess: () => void;
};

function CreateChildAccountForm({ onCancel, onSuccess }: CreateChildAccountFormProps) {
  const { user } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const generatePassword = () => {
    // Generate a secure random password
    const length = 16;
    const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*";
    let password = "";
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    setPassword(password);
    setConfirmPassword(password);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    
    if (!fullName.trim()) {
      setError("Name is required");
      return;
    }
    
    if (!email.trim()) {
      setError("Email is required");
      return;
    }
    
    if (!password) {
      setError("Password is required");
      return;
    }
    
    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }
    
    if (!user?.id) {
      setError("You must be logged in to create child accounts");
      return;
    }

    setLoading(true);

    try {
      // Create the user account via Supabase Auth
      const { data: authData, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password: password,
        options: {
          data: {
            fullName: fullName.trim(),
            account_type: 'child',
          },
          emailRedirectTo: `${window.location.origin}/email-confirmed`
        }
      });

      if (signUpError) {
        throw signUpError;
      }

      if (!authData.user) {
        throw new Error("Failed to create user account");
      }

      console.log('Child account created, user ID:', authData.user.id);
      console.log('Waiting for profile to be created...');
      
      // Wait and check if profile exists, retry if needed
      let profileExists = false;
      let retries = 0;
      while (!profileExists && retries < 5) {
        await new Promise(resolve => setTimeout(resolve, 500));
        const { data: profileCheck } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', authData.user.id)
          .single();
        
        if (profileCheck) {
          profileExists = true;
          console.log('Profile found after', retries + 1, 'attempt(s)');
        } else {
          retries++;
          console.log('Profile not found yet, retry', retries);
        }
      }

      if (!profileExists) {
        throw new Error('Profile was not created. Please try again.');
      }

      console.log('Updating profile to link to corporate account...');
      console.log('Updating profile ID:', authData.user.id);
      console.log('Setting parent_account_id to:', user.id);
      
      // First check current state of the profile
      const { data: beforeUpdate } = await supabase
        .from('profiles')
        .select('id, parent_account_id, account_type, full_name')
        .eq('id', authData.user.id)
        .single();
      
      console.log('Profile before update:', beforeUpdate);
      
      // Update the profile to link it to the corporate account
      const { data: updateData, error: updateError, count } = await supabase
        .from('profiles')
        .update({
          parent_account_id: user.id,
          account_type: 'child',
          full_name: fullName.trim(),
        })
        .eq('id', authData.user.id)
        .select();

      console.log('Update result:', { updateData, updateError, count });

      if (updateError) {
        console.error('Error linking child account:', updateError);
        throw new Error(`Failed to link account: ${updateError.message}`);
      }
      
      // Check if any rows were actually updated
      if (!updateData || updateData.length === 0) {
        console.error('Update returned no rows - RLS policy may have blocked the update');
        throw new Error('Failed to link account: Update was blocked. Please check RLS policies.');
      }
      
      console.log('Update successful, updated profile:', updateData[0]);

      console.log('Profile update completed, waiting for database to sync...');
      
      // Wait a bit for the database to sync
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Try to verify by querying as the corporate account (which should have access)
      // Query child accounts to see if the new one appears
      const { data: verifyData, error: verifyError } = await supabase
        .from('profiles')
        .select('id, parent_account_id, account_type, full_name')
        .eq('parent_account_id', user.id)
        .eq('id', authData.user.id)
        .single();
      
      if (verifyError) {
        console.warn('Could not verify via direct query (may be RLS):', verifyError);
        console.log('Proceeding anyway - update may have succeeded');
      } else {
        console.log('Profile verified:', verifyData);
        console.log('Parent account ID:', verifyData?.parent_account_id, 'Expected:', user.id);
        console.log('Account type:', verifyData?.account_type, 'Expected: child');
        
        if (verifyData?.parent_account_id !== user.id || verifyData?.account_type !== 'child') {
          console.error('Verification failed! Profile data:', verifyData);
          throw new Error('Profile update verification failed. The account may not be properly linked.');
        }
      }
      
      // Wait a bit more to ensure the database has updated and RPC function can see it
      await new Promise(resolve => setTimeout(resolve, 1000));

      console.log('Calling onSuccess to refresh team list...');
      // Success - refresh team list
      onSuccess();
    } catch (err: any) {
      console.error('Error creating child account:', err);
      setError(err.message || 'Failed to create child account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">
          Full Name <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none"
          placeholder="John Doe"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">
          Email <span className="text-red-500">*</span>
        </label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none"
          placeholder="john@example.com"
          required
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">
          Password <span className="text-red-500">*</span>
        </label>
        <div className="flex gap-2">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none"
            placeholder="Enter password (min 8 characters)"
            required
            minLength={8}
          />
          <Button
            type="button"
            onClick={generatePassword}
            className="bg-slate-200 text-slate-700 hover:bg-slate-300 whitespace-nowrap"
          >
            Generate
          </Button>
        </div>
        <p className="text-xs text-slate-500 mt-1">Minimum 8 characters</p>
      </div>

      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">
          Confirm Password <span className="text-red-500">*</span>
        </label>
        <input
          type="password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none"
          placeholder="Confirm password"
          required
        />
      </div>

      <div className="flex justify-end gap-2 mt-6">
        <Button
          type="button"
          onClick={onCancel}
          className="bg-slate-200 text-slate-900 hover:bg-slate-300"
          disabled={loading}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-blue-600 text-white hover:bg-blue-700"
          disabled={loading}
        >
          {loading ? "Creating..." : "Create Account"}
        </Button>
      </div>
    </form>
  );
}