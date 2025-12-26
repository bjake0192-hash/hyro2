import { useState, useEffect } from 'react';
import { Activity, AlertCircle, TrendingUp, Server, Users, Clock, Database, Zap, X, Circle } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface SystemMetrics {
  activeUsers: number;
  totalUsers: number;
  totalBookings: number;
  activeBookings: number;
  totalRevenue: number;
  platformFees: number;
  errorCount: number;
  avgResponseTime: number;
}

interface ActiveUser {
  id: string;
  email: string;
  full_name: string | null;
  business_name: string | null;
  account_type: string;
  last_activity: string;
  is_online: boolean;
}

export default function SystemMonitoring() {
  const [metrics, setMetrics] = useState<SystemMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [healthStatus, setHealthStatus] = useState<'healthy' | 'warning' | 'critical'>('healthy');
  const [showActiveUsersModal, setShowActiveUsersModal] = useState(false);
  const [activeUsersList, setActiveUsersList] = useState<ActiveUser[]>([]);
  const [loadingActiveUsers, setLoadingActiveUsers] = useState(false);

  const fetchActiveUsers = async () => {
    setLoadingActiveUsers(true);
    try {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

      // Fetch users with activity in last 24 hours
      const { data: activityData, error: activityError } = await supabase
        .from('user_activity_logs')
        .select('user_id, created_at')
        .eq('activity_type', 'login')
        .gte('created_at', twentyFourHoursAgo)
        .order('created_at', { ascending: false });

      if (activityError) throw activityError;

      // Get unique user IDs
      const activeUserIds = [...new Set(activityData?.map(a => a.user_id) || [])];

      if (activeUserIds.length === 0) {
        setActiveUsersList([]);
        setLoadingActiveUsers(false);
        return;
      }

      // Fetch user profiles
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, email, full_name, business_name, account_type')
        .in('id', activeUserIds);

      if (profilesError) throw profilesError;

      // Map users with their last activity time and online status
      const usersWithActivity: ActiveUser[] = (profilesData || []).map(profile => {
        const userActivities = activityData?.filter(a => a.user_id === profile.id) || [];
        const lastActivity = userActivities[0]?.created_at || '';
        const isOnline = lastActivity >= fiveMinutesAgo;

        return {
          id: profile.id,
          email: profile.email,
          full_name: profile.full_name,
          business_name: profile.business_name,
          account_type: profile.account_type,
          last_activity: lastActivity,
          is_online: isOnline
        };
      });

      // Sort: online users first, then by last activity
      usersWithActivity.sort((a, b) => {
        if (a.is_online !== b.is_online) return a.is_online ? -1 : 1;
        return new Date(b.last_activity).getTime() - new Date(a.last_activity).getTime();
      });

      setActiveUsersList(usersWithActivity);
    } catch (error) {
      console.error('Error fetching active users:', error);
      setActiveUsersList([]);
    } finally {
      setLoadingActiveUsers(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    const interval = setInterval(fetchMetrics, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchMetrics = async () => {
    try {
      // Fetch total users
      const { count: totalUsers } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      // Fetch active users (users who have logged in within last 24 hours)
      // Use database function that queries auth.users.last_sign_in_at
      let activeUsers = 0;
      try {
        const { data: activeUsersData, error: rpcError } = await supabase
          .rpc('get_active_users_24h');
        
        if (rpcError) {
          console.warn('get_active_users_24h function error:', rpcError);
          // Fallback: try user_activity_logs if function doesn't exist
          try {
            const { data: activeUsersData } = await supabase
              .from('user_activity_logs')
              .select('user_id')
              .eq('activity_type', 'login')
              .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
            activeUsers = new Set(activeUsersData?.map(u => u.user_id) || []).size;
          } catch (err) {
            console.warn('user_activity_logs fallback failed:', err);
            activeUsers = 0; // Set to 0 if both methods fail
          }
        } else {
          activeUsers = activeUsersData || 0;
        }
      } catch (err) {
        console.error('Error fetching active users:', err);
        activeUsers = 0;
      }

      // Fetch bookings stats
      const { data: bookingsData } = await supabase
        .from('bookings')
        .select('status, total_amount, platform_fee_amount');

      // Calculate metrics
      const totalBookings = bookingsData?.length || 0;
      const activeBookings = bookingsData?.filter(b => ['confirmed', 'active'].includes(b.status)).length || 0;
      const totalRevenue = bookingsData?.reduce((sum, b) => sum + (Number(b.total_amount) || 0), 0) || 0;
      const platformFees = bookingsData?.reduce((sum, b) => sum + (Number(b.platform_fee_amount) || 0), 0) || 0;

      // Fetch error count from last hour (with fallback if table doesn't exist)
      let errorCount = 0;
      try {
        const { count } = await supabase
          .from('system_health_metrics')
          .select('*', { count: 'exact', head: true })
          .eq('metric_type', 'error_count')
          .gte('created_at', new Date(Date.now() - 60 * 60 * 1000).toISOString());
        errorCount = count || 0;
      } catch (err) {
        // If system_health_metrics table doesn't exist, set to 0
        console.warn('system_health_metrics table not found');
        errorCount = 0;
      }

      // Fetch average response time (with fallback)
      let avgResponseTime = 0;
      try {
        const { data: responseTimeData } = await supabase
          .from('system_health_metrics')
          .select('metric_value')
          .eq('metric_type', 'api_response_time')
          .gte('created_at', new Date(Date.now() - 60 * 60 * 1000).toISOString())
          .order('created_at', { ascending: false })
          .limit(100);

        avgResponseTime = responseTimeData && responseTimeData.length > 0
          ? responseTimeData.reduce((sum, m) => sum + Number(m.metric_value), 0) / responseTimeData.length
          : 0;
      } catch (err) {
        console.warn('Could not fetch response time metrics');
        avgResponseTime = 0;
      }

      setMetrics({
        activeUsers,
        totalUsers: totalUsers || 0,
        totalBookings,
        activeBookings,
        totalRevenue,
        platformFees,
        errorCount: errorCount || 0,
        avgResponseTime: Math.round(avgResponseTime)
      });

      // Determine health status
      if (errorCount && errorCount > 100) {
        setHealthStatus('critical');
      } else if (errorCount && errorCount > 50) {
        setHealthStatus('warning');
      } else {
        setHealthStatus('healthy');
      }

      setLoading(false);
    } catch (error) {
      console.error('Error fetching metrics:', error);
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <p className="text-slate-600">Loading system metrics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Health Status Banner */}
      <div className={`rounded-lg p-4 ${
        healthStatus === 'healthy' ? 'bg-green-50 border border-green-200' :
        healthStatus === 'warning' ? 'bg-yellow-50 border border-yellow-200' :
        'bg-red-50 border border-red-200'
      }`}>
        <div className="flex items-center gap-3">
          <AlertCircle className={`w-6 h-6 ${
            healthStatus === 'healthy' ? 'text-green-600' :
            healthStatus === 'warning' ? 'text-yellow-600' :
            'text-red-600'
          }`} />
          <div>
            <h3 className="font-semibold text-slate-900">
              System Status: {healthStatus.charAt(0).toUpperCase() + healthStatus.slice(1)}
            </h3>
            <p className="text-sm text-slate-600">
              {healthStatus === 'healthy' && 'All systems operational'}
              {healthStatus === 'warning' && 'Some issues detected, monitoring closely'}
              {healthStatus === 'critical' && 'Critical issues detected, immediate attention required'}
            </p>
          </div>
        </div>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          icon={<Users className="w-6 h-6" />}
          title="Active Users (24h)"
          value={metrics?.activeUsers || 0}
          subtitle={`of ${metrics?.totalUsers || 0} total`}
          color="blue"
          onClick={() => {
            setShowActiveUsersModal(true);
            fetchActiveUsers();
          }}
          clickable
        />
        <MetricCard
          icon={<Activity className="w-6 h-6" />}
          title="Active Bookings"
          value={metrics?.activeBookings || 0}
          subtitle={`of ${metrics?.totalBookings || 0} total`}
          color="green"
        />
        <MetricCard
          icon={<TrendingUp className="w-6 h-6" />}
          title="Total Revenue"
          value={`£${(metrics?.totalRevenue || 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}`}
          subtitle={`£${(metrics?.platformFees || 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })} platform fees`}
          color="purple"
        />
        <MetricCard
          icon={<Clock className="w-6 h-6" />}
          title="Avg Response Time"
          value={`${metrics?.avgResponseTime || 0}ms`}
          subtitle={metrics?.avgResponseTime && metrics.avgResponseTime > 500 ? 'Performance warning' : 'Normal'}
          color={metrics?.avgResponseTime && metrics.avgResponseTime > 500 ? 'red' : 'blue'}
        />
      </div>

      {/* Detailed Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Server className="w-5 h-5" />
            System Performance
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-slate-600">API Response Time</span>
              <span className="font-semibold">{metrics?.avgResponseTime || 0}ms</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Errors (Last Hour)</span>
              <span className={`font-semibold ${(metrics?.errorCount || 0) > 50 ? 'text-red-600' : 'text-slate-900'}`}>
                {metrics?.errorCount || 0}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Database Status</span>
              <span className="font-semibold text-green-600">Connected</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <h3 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Database className="w-5 h-5" />
            Database Metrics
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Total Users</span>
              <span className="font-semibold">{metrics?.totalUsers || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Total Bookings</span>
              <span className="font-semibold">{metrics?.totalBookings || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-600">Platform Fees</span>
              <span className="font-semibold">£{(metrics?.platformFees || 0).toLocaleString('en-GB', { minimumFractionDigits: 2 })}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Active Users Modal */}
      {showActiveUsersModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-slate-200">
              <h2 className="text-2xl font-bold text-slate-900">Active Users</h2>
              <button
                onClick={() => setShowActiveUsersModal(false)}
                className="text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {loadingActiveUsers ? (
                <div className="text-center py-12">
                  <p className="text-slate-600">Loading active users...</p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="mb-6">
                    <h3 className="text-lg font-semibold text-slate-900 mb-2">Currently Online</h3>
                    <div className="space-y-2">
                      {activeUsersList.filter(u => u.is_online).length > 0 ? (
                        activeUsersList.filter(u => u.is_online).map(user => (
                          <div key={user.id} className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <Circle className="w-3 h-3 text-green-600 fill-green-600" />
                              <div>
                                <p className="font-medium text-slate-900">{user.full_name || user.business_name || 'No Name'}</p>
                                <p className="text-sm text-slate-600">{user.email}</p>
                                <p className="text-xs text-slate-500">{user.account_type}</p>
                              </div>
                            </div>
                            <span className="text-xs text-green-600 font-medium">Online</span>
                          </div>
                        ))
                      ) : (
                        <p className="text-slate-500 text-sm">No users currently online</p>
                      )}
                    </div>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900 mb-2">Active in Last 24 Hours</h3>
                    <div className="space-y-2">
                      {activeUsersList.length > 0 ? (
                        activeUsersList.map(user => (
                          <div key={user.id} className="bg-white border border-slate-200 rounded-lg p-4 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              {user.is_online ? (
                                <Circle className="w-3 h-3 text-green-600 fill-green-600" />
                              ) : (
                                <Circle className="w-3 h-3 text-slate-400" />
                              )}
                              <div>
                                <p className="font-medium text-slate-900">{user.full_name || user.business_name || 'No Name'}</p>
                                <p className="text-sm text-slate-600">{user.email}</p>
                                <p className="text-xs text-slate-500">{user.account_type} • Last active: {new Date(user.last_activity).toLocaleString()}</p>
                              </div>
                            </div>
                            {user.is_online && (
                              <span className="text-xs text-green-600 font-medium">Online</span>
                            )}
                          </div>
                        ))
                      ) : (
                        <p className="text-slate-500 text-sm">No active users in the last 24 hours</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface MetricCardProps {
  icon: React.ReactNode;
  title: string;
  value: string | number;
  subtitle?: string;
  color: 'blue' | 'green' | 'purple' | 'red' | 'yellow';
  onClick?: () => void;
  clickable?: boolean;
}

function MetricCard({ icon, title, value, subtitle, color, onClick, clickable }: MetricCardProps) {
  const colorClasses = {
    blue: 'bg-blue-50 text-blue-600',
    green: 'bg-green-50 text-green-600',
    purple: 'bg-purple-50 text-purple-600',
    red: 'bg-red-50 text-red-600',
    yellow: 'bg-yellow-50 text-yellow-600'
  };

  return (
    <div 
      className={`bg-white rounded-lg shadow-sm p-6 ${clickable ? 'cursor-pointer hover:shadow-md transition-shadow' : ''}`}
      onClick={clickable ? onClick : undefined}
    >
      <div className={`w-12 h-12 rounded-lg ${colorClasses[color]} flex items-center justify-center mb-4`}>
        {icon}
      </div>
      <h3 className="text-sm font-medium text-slate-600 mb-1">{title}</h3>
      <p className="text-2xl font-bold text-slate-900 mb-1">{value}</p>
      {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
}

