import { useState, useEffect, useMemo } from 'react';
import { Search, Download, User, Clock, MapPin, Monitor, RefreshCw, Eye, X, ChevronLeft, ChevronRight, TestTube } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { logUserActivity } from '../../utils/activityLogger';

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

interface UserOption {
  id: string;
  email: string;
  full_name: string;
  business_name?: string;
}

export default function UserActivityLogs() {
  const { profile } = useAuth();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [allLogs, setAllLogs] = useState<ActivityLog[]>([]);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [selectedLog, setSelectedLog] = useState<ActivityLog | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [logsPerPage] = useState(50);
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (profile?.is_master_admin) {
      fetchUsers();
    }
  }, [profile]);

  useEffect(() => {
    if (profile?.is_master_admin) {
      fetchLogs();
    } else if (profile && !profile.is_master_admin) {
      setLoading(false);
      setError('Access denied: Master admin privileges required');
    }
  }, [filterType, selectedUser, dateFrom, dateTo, profile]);

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, business_name')
        .order('email', { ascending: true })
        .limit(1000);

      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setLoadingUsers(false);
    }
  };

  const fetchLogs = async () => {
    setLoading(true);
    setError('');
    try {
      // First, verify we can access the table by checking if it exists
      const { error: testError } = await supabase
        .from('user_activity_logs')
        .select('id')
        .limit(1);

      if (testError) {
        // If table doesn't exist, show empty state with message
        if (testError.code === '42P01' || testError.message?.includes('does not exist')) {
          console.warn('user_activity_logs table does not exist:', testError);
          setError('Activity logs table does not exist. Please run the database migration.');
          setLogs([]);
          setAllLogs([]);
          setLoading(false);
          return;
        }
        // Check for RLS policy errors
        if (testError.code === '42501' || testError.message?.includes('permission denied') || testError.message?.includes('policy')) {
          console.error('RLS policy error:', testError);
          setError('Permission denied. You may not have access to view activity logs. Please ensure you are logged in as a master admin. Error: ' + testError.message);
          setLogs([]);
          setAllLogs([]);
          setLoading(false);
          return;
        }
      }

      let query = supabase
        .from('user_activity_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .limit(10000); // Limit to prevent performance issues

      if (filterType !== 'all') {
        query = query.eq('activity_type', filterType);
      }

      if (selectedUser) {
        query = query.eq('user_id', selectedUser);
      }

      if (dateFrom) {
        query = query.gte('created_at', dateFrom);
      }

      if (dateTo) {
        // Add one day to include the entire selected day
        const dateToEnd = new Date(dateTo);
        dateToEnd.setHours(23, 59, 59, 999);
        query = query.lte('created_at', dateToEnd.toISOString());
      }

      const { data, error: queryError, count } = await query;

      if (queryError) {
        // If table doesn't exist, show empty state with message
        if (queryError.code === '42P01' || queryError.message?.includes('does not exist')) {
          console.warn('user_activity_logs table does not exist:', queryError);
          setError('Activity logs table does not exist. Please run the database migration.');
          setLogs([]);
          setAllLogs([]);
          setLoading(false);
          return;
        }
        // Check for RLS policy errors
        if (queryError.code === '42501' || queryError.message?.includes('permission denied') || queryError.message?.includes('policy')) {
          console.error('RLS policy error:', queryError);
          setError('Permission denied. You may not have access to view activity logs. Please ensure you are logged in as a master admin. Error: ' + queryError.message);
          setLogs([]);
          setAllLogs([]);
          setLoading(false);
          return;
        }
        console.error('Query error:', queryError);
        setError('Failed to fetch activity logs: ' + (queryError.message || 'Unknown error'));
        setLogs([]);
        setAllLogs([]);
        setLoading(false);
        return;
      }

      // Get unique user IDs from logs
      const userIds = [...new Set((data || []).map((log: ActivityLog) => log.user_id))];
      
      // Fetch user profiles
      let userMap: Record<string, { email: string; full_name: string; business_name?: string }> = {};
      if (userIds.length > 0) {
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('id, email, full_name, business_name')
          .in('id', userIds);
        
        if (profilesError) {
          console.warn('Error fetching profiles:', profilesError);
        } else if (profilesData) {
          profilesData.forEach((profile) => {
            userMap[profile.id] = {
              email: profile.email || '',
              full_name: profile.full_name || '',
              business_name: profile.business_name || undefined
            };
          });
        }
      }

      // Transform the data to match our interface
      const transformedData = (data || []).map((log: ActivityLog) => ({
        ...log,
        user: userMap[log.user_id] || null
      }));

      console.log(`Fetched ${transformedData.length} activity logs (total count: ${count || transformedData.length})`);
      console.log('Sample log data:', transformedData.length > 0 ? transformedData[0] : 'No logs found');
      
      setAllLogs(transformedData);
      setTotalCount(count || transformedData.length);
      setCurrentPage(1); // Reset to first page when filters change
      setLoading(false);
      
      // If no logs found and no error, log a helpful message
      if (transformedData.length === 0 && !queryError) {
        console.info('No activity logs found in database. Activity logs will appear here as users interact with the system.');
      }
    } catch (error: any) {
      console.error('Error fetching activity logs:', error);
      setError(error.message || 'Failed to fetch activity logs. Please check the console for details.');
      setLogs([]);
      setAllLogs([]);
      setLoading(false);
    }
  };

  // Memoize filtered logs to avoid recalculating on every render
  const filteredLogs = useMemo(() => {
    let filtered = allLogs;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(log =>
        log.user?.email?.toLowerCase().includes(query) ||
        log.user?.full_name?.toLowerCase().includes(query) ||
        log.user?.business_name?.toLowerCase().includes(query) ||
        log.activity_type.toLowerCase().includes(query) ||
        log.ip_address?.toLowerCase().includes(query) ||
        JSON.stringify(log.details || {}).toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [allLogs, searchQuery]);

  // Apply pagination to filtered logs
  useEffect(() => {
    const startIndex = (currentPage - 1) * logsPerPage;
    const endIndex = startIndex + logsPerPage;
    setLogs(filteredLogs.slice(startIndex, endIndex));
  }, [filteredLogs, currentPage, logsPerPage]);

  const exportLogs = () => {
    const csv = [
      ['Date', 'Time', 'User Email', 'User Name', 'Business Name', 'Activity Type', 'IP Address', 'User Agent', 'Details'].join(','),
      ...filteredLogs.map(log => [
        new Date(log.created_at).toLocaleDateString(),
        new Date(log.created_at).toLocaleTimeString(),
        log.user?.email || 'Unknown',
        log.user?.full_name || 'N/A',
        log.user?.business_name || 'N/A',
        log.activity_type,
        log.ip_address || 'N/A',
        (log.user_agent || 'N/A').replace(/,/g, ';'), // Replace commas in user agent
        JSON.stringify(log.details || {}).replace(/,/g, ';') // Replace commas in details
      ].join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity-logs-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const createTestLog = async () => {
    if (!profile?.id) return;
    
    try {
      await logUserActivity(profile.id, 'settings_updated', {
        test: true,
        message: 'Test activity log created from AdminCRM',
        timestamp: new Date().toISOString(),
      });
      
      // Refresh logs after a short delay
      setTimeout(() => {
        fetchLogs();
      }, 500);
    } catch (error) {
      console.error('Failed to create test log:', error);
    }
  };

  const activityTypes = [
    'all',
    'login',
    'logout',
    'profile_updated',
    'password_changed',
    'password_reset_requested',
    'email_verified',
    'booking_created',
    'booking_updated',
    'booking_cancelled',
    'booking_completed',
    'listing_created',
    'listing_updated',
    'listing_deleted',
    'message_sent',
    'message_read',
    'payment_processed',
    'payment_failed',
    'subscription_upgraded',
    'subscription_downgraded',
    'file_uploaded',
    'file_deleted',
    'review_submitted',
    'report_submitted',
    'settings_updated',
    'account_deleted'
  ];

  const totalPages = Math.ceil(filteredLogs.length / logsPerPage);

  const formatUserAgent = (userAgent: string | null) => {
    if (!userAgent) return 'N/A';
    // Extract browser and OS info
    const browserMatch = userAgent.match(/(Chrome|Firefox|Safari|Edge|Opera)\/(\d+)/i);
    const osMatch = userAgent.match(/(Windows|Mac|Linux|Android|iOS)/i);
    const browser = browserMatch ? `${browserMatch[1]} ${browserMatch[2]}` : 'Unknown Browser';
    const os = osMatch ? osMatch[1] : 'Unknown OS';
    return `${browser} on ${os}`;
  };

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
                placeholder="Search by user, email, activity, IP..."
                value={searchQuery}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div className="min-w-[200px]">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              User
            </label>
            <select
              value={selectedUser}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                setSelectedUser(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              disabled={loadingUsers}
            >
              <option value="">All Users</option>
              {users.map(user => (
                <option key={user.id} value={user.id}>
                  {user.email} {user.full_name ? `(${user.full_name})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[200px]">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              Activity Type
            </label>
            <select
              value={filterType}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => {
                setFilterType(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              {activityTypes.map(type => (
                <option key={type} value={type}>
                  {type === 'all' ? 'All Types' : type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-[150px]">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              From Date
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setDateFrom(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="min-w-[150px]">
            <label className="block text-sm font-medium text-slate-700 mb-2">
              To Date
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setDateTo(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={fetchLogs}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={createTestLog}
              disabled={!profile?.is_master_admin}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title="Create a test activity log entry"
            >
              <TestTube className="w-4 h-4" />
              Test Log
            </button>
            <button
              onClick={exportLogs}
              disabled={filteredLogs.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Results count */}
        <div className="mt-4 text-sm text-slate-600">
          Showing {logs.length} of {filteredLogs.length} logs
          {totalCount > filteredLogs.length && ` (${totalCount} total in database)`}
          {allLogs.length === 0 && !loading && (
            <span className="ml-2 text-slate-500">• No logs found. Activity logs will appear here as users interact with the system.</span>
          )}
        </div>
      </div>

      {/* Access denied message */}
      {profile && !profile.is_master_admin && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="text-yellow-800 font-medium mb-1">Access Restricted</p>
              <p className="text-yellow-700 text-sm">You need master admin privileges to view activity logs. Please contact your administrator.</p>
            </div>
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="text-red-800 font-medium mb-1">Error Loading Activity Logs</p>
              <p className="text-red-700 text-sm">{error}</p>
            </div>
            <button
              onClick={() => {
                setError('');
                fetchLogs();
              }}
              className="text-red-600 hover:text-red-800 text-sm font-medium"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Logs Table */}
      {loading ? (
        <div className="text-center py-12">
          <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-4 text-slate-400" />
          <p className="text-slate-600">Loading activity logs...</p>
        </div>
      ) : (
        <>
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
                    <th className="px-6 py-3 text-left text-xs font-medium text-slate-700 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-200">
                  {logs.map(log => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">
                        <div className="flex items-center gap-2">
                          <Clock className="w-4 h-4 text-slate-400" />
                          <div>
                            <div>{new Date(log.created_at).toLocaleDateString()}</div>
                            <div className="text-xs text-slate-500">{new Date(log.created_at).toLocaleTimeString()}</div>
                          </div>
                        </div>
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
                            {formatUserAgent(log.user_agent)}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="flex items-center gap-1 px-3 py-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {logs.length === 0 && !loading && (
              <div className="text-center py-12">
                <p className="text-slate-600">No activity logs found</p>
                {filteredLogs.length === 0 && allLogs.length > 0 && (
                  <p className="text-sm text-slate-500 mt-2">Try adjusting your filters</p>
                )}
              </div>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between bg-white rounded-lg shadow-sm p-4">
              <div className="text-sm text-slate-600">
                Page {currentPage} of {totalPages}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setCurrentPage((prev: number) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="flex items-center gap-1 px-3 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Previous
                </button>
                <button
                  onClick={() => setCurrentPage((prev: number) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="flex items-center gap-1 px-3 py-2 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Details Modal */}
      {selectedLog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">Activity Log Details</h3>
              <button
                onClick={() => setSelectedLog(null)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="text-sm font-medium text-slate-700">Date & Time</label>
                <p className="mt-1 text-sm text-slate-900">
                  {new Date(selectedLog.created_at).toLocaleString()}
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">User</label>
                <p className="mt-1 text-sm text-slate-900">
                  {selectedLog.user?.full_name || selectedLog.user?.business_name || 'Unknown'}
                  {selectedLog.user?.email && ` (${selectedLog.user.email})`}
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">Activity Type</label>
                <p className="mt-1">
                  <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded-full">
                    {selectedLog.activity_type.replace(/_/g, ' ')}
                  </span>
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">IP Address</label>
                <p className="mt-1 text-sm text-slate-900">{selectedLog.ip_address || 'N/A'}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700">User Agent</label>
                <p className="mt-1 text-sm text-slate-900 break-all">{selectedLog.user_agent || 'N/A'}</p>
              </div>
              {selectedLog.details && Object.keys(selectedLog.details).length > 0 && (
                <div>
                  <label className="text-sm font-medium text-slate-700">Details</label>
                  <pre className="mt-1 p-3 bg-slate-50 rounded-lg text-xs text-slate-900 overflow-x-auto">
                    {JSON.stringify(selectedLog.details, null, 2)}
                  </pre>
                </div>
              )}
            </div>
            <div className="sticky bottom-0 bg-slate-50 border-t border-slate-200 px-6 py-4 flex justify-end">
              <button
                onClick={() => setSelectedLog(null)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

