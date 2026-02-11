import { useState, useEffect } from 'react';
import { Search, Edit, Mail, MapPin, Phone, Building, X, Save } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

type AdminProfilesProps = {
  onNavigate: (page: string, data?: string) => void;
};

type Profile = {
  id: string;
  email: string;
  business_name: string;
  contact_name: string;
  phone: string;
  address: string;
  business_description: string;
  is_admin: boolean;
  created_at: string;
  logo_url?: string;
};

export default function AdminProfiles({ onNavigate }: AdminProfilesProps) {
  const { user, profile } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [editingProfile, setEditingProfile] = useState<Profile | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);

  useEffect(() => {
    if (!user) {
      onNavigate('signin');
      return;
    }

    if (profile && !profile.is_admin) {
      alert('Access denied: Admin privileges required');
      onNavigate('home');
      return;
    }

    if (profile?.is_admin) {
      fetchProfiles();
    }
  }, [user, profile]);

  const fetchProfiles = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProfiles(data || []);
    } catch (error) {
      console.error('Error fetching profiles:', error);
      alert('Failed to fetch profiles');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!editingProfile) return;

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          business_name: editingProfile.business_name,
          contact_name: editingProfile.contact_name,
          phone: editingProfile.phone,
          address: editingProfile.address,
          business_description: editingProfile.business_description,
          is_admin: editingProfile.is_admin,
        })
        .eq('id', editingProfile.id);

      if (error) throw error;

      alert('Profile updated successfully');
      setShowEditModal(false);
      setEditingProfile(null);
      fetchProfiles();
    } catch (error) {
      console.error('Error updating profile:', error);
      alert('Failed to update profile');
    }
  };

  const getFilteredProfiles = () => {
    if (!searchQuery) return profiles;

    const query = searchQuery.toLowerCase();
    return profiles.filter(profile =>
      profile.email?.toLowerCase().includes(query) ||
      profile.business_name?.toLowerCase().includes(query) ||
      profile.contact_name?.toLowerCase().includes(query) ||
      profile.phone?.toLowerCase().includes(query)
    );
  };

  if (!user || !profile) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-slate-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!profile.is_admin) {
    return null;
  }

  const filteredProfiles = getFilteredProfiles();

  return (
    <div className="min-h-screen bg-slate-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 mb-2">Manage Profiles</h1>
              <p className="text-slate-600">View and edit user profiles and company details</p>
            </div>
            <button
              onClick={() => onNavigate('admin-dashboard')}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Back to Dashboard
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, email, phone, or business..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="mt-4 flex items-center justify-between text-sm text-slate-600">
            <p>
              Showing {filteredProfiles.length} of {profiles.length} profiles
            </p>
            <button
              onClick={fetchProfiles}
              className="text-blue-600 hover:text-blue-700"
            >
              Refresh
            </button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-12">
            <p className="text-slate-600">Loading profiles...</p>
          </div>
        ) : filteredProfiles.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <p className="text-slate-600">No profiles found</p>
          </div>
        ) : (
          <div className="grid gap-6">
            {filteredProfiles.map(profile => (
              <div key={profile.id} className="bg-white rounded-xl shadow-sm p-6 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold text-slate-900">
                        {profile.business_name || 'No Business Name'}
                      </h3>
                      {profile.is_admin && (
                        <span className="px-3 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                          Admin
                        </span>
                      )}
                    </div>

                    <div className="grid md:grid-cols-2 gap-3 text-sm text-slate-600">
                      {profile.contact_name && (
                        <div className="flex items-center gap-2">
                          <Building className="w-4 h-4" />
                          <span>Contact: {profile.contact_name}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4" />
                        <span>{profile.email}</span>
                      </div>
                      {profile.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="w-4 h-4" />
                          <span>{profile.phone}</span>
                        </div>
                      )}
                      {profile.address && (
                        <div className="flex items-center gap-2">
                          <MapPin className="w-4 h-4" />
                          <span>{profile.address}</span>
                        </div>
                      )}
                    </div>

                    {profile.business_description && (
                      <p className="text-slate-600 text-sm mt-3 line-clamp-2">
                        {profile.business_description}
                      </p>
                    )}

                    <p className="text-xs text-slate-500 mt-3">
                      Joined: {new Date(profile.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="flex gap-2 pt-4 border-t border-slate-200">
                  <button
                    onClick={() => {
                      setEditingProfile(profile);
                      setShowEditModal(true);
                    }}
                    className="px-4 py-2 text-sm bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors flex items-center gap-2"
                  >
                    <Edit className="w-4 h-4" />
                    Edit Profile
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showEditModal && editingProfile && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-2xl font-bold text-slate-900">Edit Profile</h3>
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setEditingProfile(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Business Name
                </label>
                <input
                  type="text"
                  value={editingProfile.business_name || ''}
                  onChange={(e) => setEditingProfile({ ...editingProfile, business_name: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Contact Name
                </label>
                <input
                  type="text"
                  value={editingProfile.contact_name || ''}
                  onChange={(e) => setEditingProfile({ ...editingProfile, contact_name: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Email (Read Only)
                </label>
                <input
                  type="email"
                  value={editingProfile.email}
                  disabled
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg bg-slate-50 text-slate-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Phone
                </label>
                <input
                  type="tel"
                  value={editingProfile.phone || ''}
                  onChange={(e) => setEditingProfile({ ...editingProfile, phone: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Address
                </label>
                <input
                  type="text"
                  value={editingProfile.address || ''}
                  onChange={(e) => setEditingProfile({ ...editingProfile, address: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Business Description
                </label>
                <textarea
                  value={editingProfile.business_description || ''}
                  onChange={(e) => setEditingProfile({ ...editingProfile, business_description: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_admin"
                  checked={editingProfile.is_admin}
                  onChange={(e) => setEditingProfile({ ...editingProfile, is_admin: e.target.checked })}
                  className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                />
                <label htmlFor="is_admin" className="text-sm font-medium text-slate-700">
                  Grant Admin Access
                </label>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowEditModal(false);
                  setEditingProfile(null);
                }}
                className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleUpdateProfile}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
