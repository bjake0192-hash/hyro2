import { useState, useEffect } from 'react';
import { Search, Filter, Download, User, Clock, MapPin, Monitor } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface ActivityLog {
  id: string;
  user_id: string;
  activity_type: string;
  details: any;
  ip_address: string;
  user_agent: string;
  created_at: string;
  user?: {
    email: string;
    full_name: string;
    business_name?: string;
  };
}

export default function UserActivityLogs() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [selectedUser, setSelectedUser] = useState<string>('');

  useEffect(() => {
    fetchLogs();
  }, [filterType, selectedUser]);

  const fetchLogs = async () => {
    try {
      let query = supabase
        .from('user_activity_logs')
        .select(`
          *,
          user:profiles!user_activity_logs_user_id_fkey(email, full_name, business_name)
        `)
        .order('created_at', { ascending: false })
        .limit(500);

      if (filterType !== 'all') {
        query = query.eq('activity_type', filterType);
      }

      if (selectedUser) {
        query = query.eq('user_id', selectedUser);
      }

      const { data, error } = await query;

      if (error) {
        // If table doesn't exist, show empty state with message
        if (error.code === '42P01' || error.message?.includes('does not exist')) {
          console.warn('user_activity_logs table does not exist');
          setLogs([]);
          setLoading(false);
          return;
        }
        throw error;
      }
      setLogs(data || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching activity logs:', error);
      setLogs([]);
      setLoading(false);
    }
  };

  const getFilteredLogs = () => {
    if (!searchQuery) return logs;
    const query = searchQuery.toLowerCase();
    return logs.filter(log =>
      log.user?.email?.toLowerCase().includes(query) ||
      log.user?.full_name?.toLowerCase().includes(query) ||
      log.user?.business_name?.toLowerCase().includes(query) ||
      log.activity_type.toLowerCase().includes(query) ||
      log.ip_address?.toLowerCase().includes(query)
    );
  };

  const exportLogs = () => {
    const csv = [
      ['Date', 'User', 'Activity Type', 'IP Address', 'User Agent'].join(','),
      ...getFilteredLogs().map(log => [
        new Date(log.created_at).toLocaleString(),
        log.user?.email || 'Unknown',
        log.activity_type,
        log.ip_address || 'N/A',
        log.user_agent || 'N/A'
      ].join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity-logs-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const activityTypes = [
    'all',
    'login',
    'logout',
    'profile_updated',
    'password_changed',
    'booking_created',
    'listing_created',
    'message_sent'
  ];

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Search
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
              <input
                type="text"
                placeholder="Search by user, email, activity..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="min-w-[200px]">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Activity Type
            </label>
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              {activityTypes.map(type => (
                <option key={type} value={type}>
                  {type === 'all' ? 'All Types' : type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={exportLogs}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Logs Table */}
      {loading ? (
        <div className="text-center py-12">
          <p className="text-slate-600">Loading activity logs...</p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-700 uppercase tracking-wider">
                    Date & Time
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-700 uppercase tracking-wider">
                    User
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-700 uppercase tracking-wider">
                    Activity Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-700 uppercase tracking-wider">
                    IP Address
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-700 uppercase tracking-wider">
                    Device
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-slate-200">
                {getFilteredLogs().map(log => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-slate-400" />
                        <div>
                          <div className="text-sm font-medium text-slate-900">
                            {log.user?.full_name || log.user?.business_name || 'Unknown'}
                          </div>
                          <div className="text-xs text-slate-500">{log.user?.email || 'N/A'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                        {log.activity_type.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4" />
                        {log.ip_address || 'N/A'}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-600">
                      <div className="flex items-center gap-2">
                        <Monitor className="w-4 h-4" />
                        <span className="truncate max-w-xs" title={log.user_agent || 'N/A'}>
                          {log.user_agent ? log.user_agent.substring(0, 50) + '...' : 'N/A'}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {getFilteredLogs().length === 0 && (
            <div className="text-center py-12">
              <p className="text-slate-600">No activity logs found</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

