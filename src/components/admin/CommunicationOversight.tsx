import { useState, useEffect } from 'react';
import { MessageSquare, Send, Bell, Mail, Plus, X } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface Announcement {
  id: string;
  title: string;
  message: string;
  announcement_type: string;
  target_audience: string;
  is_active: boolean;
  expires_at: string | null;
  created_at: string;
}

export default function CommunicationOversight() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: '',
    message: '',
    announcement_type: 'info',
    target_audience: 'all',
    expires_at: ''
  });

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const fetchAnnouncements = async () => {
    try {
      const { data, error } = await supabase
        .from('system_announcements')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setAnnouncements(data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching announcements:', error);
      setLoading(false);
    }
  };

  const handleCreateAnnouncement = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      const userId = userData?.user?.id;

      const { data: announcementData, error } = await supabase
        .from('system_announcements')
        .insert({
          ...newAnnouncement,
          expires_at: newAnnouncement.expires_at || null,
          created_by: userId,
          is_active: true // Create as active to trigger notifications
        })
        .select()
        .single();

      if (error) throw error;

      // Send notifications to all matching users
      if (announcementData) {
        try {
          const { error: notifyError } = await supabase.rpc('send_announcement_notifications', {
            p_announcement_id: announcementData.id,
            p_title: newAnnouncement.title,
            p_message: newAnnouncement.message,
            p_announcement_type: newAnnouncement.announcement_type,
            p_target_audience: newAnnouncement.target_audience
          });

          if (notifyError) {
            console.warn('Failed to send announcement notifications:', notifyError);
            // Don't fail the whole operation if notifications fail
          }
        } catch (notifyErr) {
          console.warn('Error sending announcement notifications:', notifyErr);
        }
      }

      setShowCreateModal(false);
      setNewAnnouncement({ title: '', message: '', announcement_type: 'info', target_audience: 'all', expires_at: '' });
      fetchAnnouncements();
      alert('Announcement created and notifications sent!');
    } catch (error) {
      console.error('Error creating announcement:', error);
      alert('Failed to create announcement');
    }
  };

  const handleToggleActive = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('system_announcements')
        .update({ is_active: !currentStatus })
        .eq('id', id);

      if (error) throw error;

      // If activating, send notifications (trigger will also handle this, but we can do it here too for immediate feedback)
      if (!currentStatus) {
        // Get the announcement details
        const { data: announcement } = await supabase
          .from('system_announcements')
          .select('*')
          .eq('id', id)
          .single();

        if (announcement) {
          try {
            const { error: notifyError } = await supabase.rpc('send_announcement_notifications', {
              p_announcement_id: announcement.id,
              p_title: announcement.title,
              p_message: announcement.message,
              p_announcement_type: announcement.announcement_type,
              p_target_audience: announcement.target_audience
            });

            if (notifyError) {
              console.warn('Failed to send announcement notifications:', notifyError);
            } else {
              alert('Announcement activated and notifications sent!');
            }
          } catch (notifyErr) {
            console.warn('Error sending announcement notifications:', notifyErr);
          }
        }
      }

      fetchAnnouncements();
    } catch (error) {
      console.error('Error updating announcement:', error);
      alert('Failed to update announcement');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900">System Announcements</h2>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Create Announcement
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12"><p className="text-slate-600">Loading...</p></div>
      ) : (
        <div className="space-y-4">
          {announcements.map(announcement => (
            <div key={announcement.id} className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-slate-900">{announcement.title}</h3>
                  <p className="text-sm text-slate-600 mt-2">{announcement.message}</p>
                  <div className="flex gap-2 mt-3">
                    <span className={`px-2 py-1 text-xs rounded-full ${
                      announcement.announcement_type === 'info' ? 'bg-blue-100 text-blue-800' :
                      announcement.announcement_type === 'warning' ? 'bg-yellow-100 text-yellow-800' :
                      announcement.announcement_type === 'success' ? 'bg-green-100 text-green-800' :
                      'bg-red-100 text-red-800'
                    }`}>
                      {announcement.announcement_type}
                    </span>
                    <span className="px-2 py-1 text-xs bg-slate-100 text-slate-800 rounded-full">
                      {announcement.target_audience}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleActive(announcement.id, announcement.is_active)}
                    className={`px-3 py-1 text-sm rounded-lg ${
                      announcement.is_active
                        ? 'bg-green-100 text-green-800'
                        : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {announcement.is_active ? 'Active' : 'Inactive'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-slate-900">Create Announcement</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Title</label>
                <input
                  type="text"
                  value={newAnnouncement.title}
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Message</label>
                <textarea
                  value={newAnnouncement.message}
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, message: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Type</label>
                  <select
                    value={newAnnouncement.announcement_type}
                    onChange={(e) => setNewAnnouncement({ ...newAnnouncement, announcement_type: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                    <option value="success">Success</option>
                    <option value="error">Error</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-2">Target Audience</label>
                  <select
                    value={newAnnouncement.target_audience}
                    onChange={(e) => setNewAnnouncement({ ...newAnnouncement, target_audience: e.target.value })}
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg"
                  >
                    <option value="all">All Users</option>
                    <option value="vendors">Vendors</option>
                    <option value="clients">Clients</option>
                    <option value="corporate">Corporate</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleCreateAnnouncement}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Create
                </button>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

