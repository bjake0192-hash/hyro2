import { useState, useEffect } from 'react';
import { Activity, AlertCircle, TrendingUp, Server, Users, Clock, Database, Zap, X, Circle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
Followup on 3...


interface SystemMetrics {
  onlineUsers: number;
  activeUsers: number; // active in last 24h
  totalUsers: number;
  totalBookings: number;
  activeBookings: number;
  totalRevenue: number;
  const [showActiveUsersModal, setShowActiveUsersModal] = useState(false);
  const [activeUsersList, setActiveUsersList] = useState<ActiveUser[]>([]);
  const [loadingActiveUsers, setLoadingActiveUsers] = useState(false);

  // Keep online/offline status fresh even without DB updates
  useEffect(() => {
    if (!showActiveUsersModal) return;

    const interval = window.setInterval(() => {
      const onlineThreshold = Date.now() - 2 * 60 * 1000;
      setActiveUsersList(prev =>
        prev.map(u => ({
          ...u,
          is_online: new Date(u.last_activity).getTime() >= onlineThreshold,
        }))
      );
    }, 15_000);

    return () => window.clearInterval(interval);
  }, [showActiveUsersModal]);

  // Realtime updates for the active users modal
  useEffect(() => {
    if (!showActiveUsersModal) return;

    const channel = supabase
      .channel('admin-user-presence')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_presence' },
        () => {
          // Presence changed -> refresh list + counts
          fetchActiveUsers();
          fetchMetrics();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [showActiveUsersModal]);

  const fetchActiveUsers = async () => {
    setLoadingActiveUsers(true);
    try {
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const onlineThreshold = new Date(Date.now() - 2 * 60 * 1000).toISOString(); // 2 minutes

      // Preferred: presence table (server-stamped heartbeat)
      let usersWithActivity: ActiveUser[] = [];
      try {
        const { data: presenceRows, error: presenceError } = await supabase
          .from('user_presence')
          .select(`
            user_id,
            last_seen_at,
            user:profiles!user_presence_user_id_fkey(id, email, full_name, business_name, account_type)
          `)
          .gte('last_seen_at', twentyFourHoursAgo)
          .order('last_seen_at', { ascending: false })
          .limit(500);

        if (presenceError) throw presenceError;

        usersWithActivity = (presenceRows || [])
          .map((row: any) => {
            const lastActivity = row.last_seen_at as string;
            const isOnline = lastActivity >= onlineThreshold;
            return {
              id: row.user_id,
              email: row.user?.email,
              full_name: row.user?.full_name ?? null,
              business_name: row.user?.business_name ?? null,
              account_type: row.user?.account_type,
              last_activity: lastActivity,
              is_online: isOnline,
            } as ActiveUser;
          })
          .filter(u => !!u.email);
      } catch (presenceErr) {
        // Fallback: login logs (less accurate; requires login events to be written)
        const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();

        const { data: activityData, error: activityError } = await supabase
          .from('user_activity_logs')
          .select('user_id, created_at')
          .eq('activity_type', 'login')
          .gte('created_at', twentyFourHoursAgo)
          .order('created_at', { ascending: false });

        if (activityError) throw activityError;

        const activeUserIds = [...new Set(activityData?.map(a => a.user_id) || [])];
        if (activeUserIds.length === 0) {
          setActiveUsersList([]);
          setLoadingActiveUsers(false);
          return;
        }

        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('id, email, full_name, business_name, account_type')
          .in('id', activeUserIds);

        if (profilesError) throw profilesError;

        usersWithActivity = (profilesData || []).map(profile => {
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
            is_online: isOnline,
          };
        });
      }

      // Sort: online users first, then by last activity
      usersWithActivity.sort((a, b) => {
        if (a.is_online !== b.is_online) return a.is_online ? -1 : 1;
        return new Date(b.last_activity).getTime() - new Date(a.last_activity).getTime();
      const { count: totalUsers } = await supabase
        .from('profiles')
        .select('*', { count: 'exact', head: true });

      // Fetch presence-based counts (preferred)
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const onlineThreshold = new Date(Date.now() - 2 * 60 * 1000).toISOString();

      let activeUsers = 0;
      let onlineUsers = 0;
      try {
        
        const { count: activeCount, error: activeErr } = await supabase
          .from('user_presence')
          .select('*', { count: 'exact', head: true })
          .gte('last_seen_at', twentyFourHoursAgo);
        if (activeErr) throw activeErr;

        const { count: onlineCount, error: onlineErr } = await supabase
          .from('user_presence')
          .select('*', { count: 'exact', head: true })
          .gte('last_seen_at', onlineThreshold);
        if (onlineErr) throw onlineErr;

        activeUsers = activeCount || 0;
        onlineUsers = onlineCount || 0;
      } catch (presenceErr) {
        // Fallback: old RPC / logs
        try {
          const { data: activeUsersData, error: rpcError } = await supabase.rpc('get_active_users_24h');
          if (!rpcError) {
            activeUsers = activeUsersData || 0;
          } else {
            const { data: activeUsersData } = await supabase
              .from('user_activity_logs')
              .select('user_id')
              .eq('activity_type', 'login')
              .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
              .gte('created_at', twentyFourHoursAgo);
            activeUsers = new Set(activeUsersData?.map(u => u.user_id) || []).size;
          } catch (err) {
            console.warn('user_activity_logs fallback failed:', err);
            activeUsers = 0; // Set to 0 if both methods fail
          }
        } else {
          activeUsers = activeUsersData || 0;
        } catch {
          activeUsers = 0;
        }
      } catch (err) {
        console.error('Error fetching active users:', err);
        activeUsers = 0;
        onlineUsers = 0;
      }

      // Fetch bookings stats
      const { data: bookingsData } = await supabase
        avgResponseTime = 0;
      }

      setMetrics({
        onlineUsers,
        activeUsers,
        totalUsers: totalUsers || 0,
        totalBookings,
        activeBookings,
        </div>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard
          icon={<Users className="w-6 h-6" />}
          title="Online Now"
          value={metrics?.onlineUsers || 0}
          subtitle="Live (heartbeat)"
          color="green"
          onClick={() => {
            setShowActiveUsersModal(true);
            fetchActiveUsers();
          }}
          clickable
        />
        <MetricCard
          icon={<Users className="w-6 h-6" />}
          title="Active Users (24h)"
          value={metrics?.activeUsers || 0}
          subtitle={`of ${metrics?.totalUsers || 0} total`}
          color="blue"