import { useState, useEffect } from 'react';
import { Shield, Ban, AlertTriangle, CheckCircle, XCircle, Lock } from 'lucide-react';
import { supabase } from '../../lib/supabase';

interface Suspension {
  id: string;
  user_id: string;
  reason: string;
  suspension_type: string;
  starts_at: string;
  ends_at: string | null;
  is_active: boolean;
  user?: { email: string; full_name: string };
}

interface SecurityEvent {
  id: string;
  user_id: string;
  event_type: string;
  severity: string;
  ip_address: string;
  is_resolved: boolean;
  created_at: string;
  user?: { email: string; full_name: string };
}

export default function SecurityCompliance() {
  const [suspensions, setSuspensions] = useState<Suspension[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'suspensions' | 'events' | 'blacklist'>('suspensions');

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    try {
      if (activeTab === 'suspensions') {
        const { data } = await supabase
          .from('account_suspensions')
          .select(`
            *,
            user:profiles!account_suspensions_user_id_fkey(email, full_name)
          `)
          .order('created_at', { ascending: false })
          .limit(100);
        setSuspensions(data || []);
      } else if (activeTab === 'events') {
        const { data } = await supabase
          .from('security_events')
          .select(`
            *,
            user:profiles!security_events_user_id_fkey(email, full_name)
          `)
          .order('created_at', { ascending: false })
          .limit(100);
        setSecurityEvents(data || []);
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      setLoading(false);
    }
  };

  const handleSuspendUser = async (userId: string, reason: string, type: 'temporary' | 'permanent', days?: number) => {
    try {
      const endsAt = type === 'temporary' && days
        ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
        : null;

      const { error } = await supabase
        .from('account_suspensions')
        .insert({
          user_id: userId,
          reason,
          suspension_type: type,
          ends_at: endsAt,
          suspended_by: (await supabase.auth.getUser()).data.user?.id
        });

      if (error) throw error;
      fetchData();
      alert('User suspended successfully');
    } catch (error) {
      console.error('Error suspending user:', error);
      alert('Failed to suspend user');
    }
  };

  const handleLiftSuspension = async (suspensionId: string) => {
    try {
      const { error } = await supabase
        .from('account_suspensions')
        .update({
          is_active: false,
          lifted_at: new Date().toISOString(),
          lifted_by: (await supabase.auth.getUser()).data.user?.id
        })
        .eq('id', suspensionId);

      if (error) throw error;
      fetchData();
    } catch (error) {
      console.error('Error lifting suspension:', error);
      alert('Failed to lift suspension');
    }
  };

  return (
    <div className="space-y-6">
      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm p-4">
        <div className="flex gap-2">
          {[
            { id: 'suspensions', label: 'Account Suspensions', icon: Ban },
            { id: 'events', label: 'Security Events', icon: AlertTriangle },
            { id: 'blacklist', label: 'IP Blacklist', icon: Lock }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="text-center py-12"><p className="text-slate-600">Loading...</p></div>
      ) : activeTab === 'suspensions' ? (
        <div className="space-y-4">
          {suspensions.map(suspension => (
            <div key={suspension.id} className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900">
                    {suspension.user?.full_name || suspension.user?.email || 'Unknown User'}
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">{suspension.reason}</p>
                  <p className="text-xs text-slate-500 mt-2">
                    {suspension.suspension_type} suspension
                    {suspension.ends_at && ` until ${new Date(suspension.ends_at).toLocaleDateString()}`}
                  </p>
                </div>
                {suspension.is_active && (
                  <button
                    onClick={() => handleLiftSuspension(suspension.id)}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    Lift Suspension
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : activeTab === 'events' ? (
        <div className="space-y-4">
          {securityEvents.map(event => (
            <div key={event.id} className="bg-white rounded-lg shadow-sm p-6">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900">{event.event_type}</h3>
                  <p className="text-sm text-slate-600 mt-1">
                    User: {event.user?.full_name || event.user?.email || 'Unknown'}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">IP: {event.ip_address}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                  event.severity === 'critical' ? 'bg-red-100 text-red-800' :
                  event.severity === 'high' ? 'bg-orange-100 text-orange-800' :
                  event.severity === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                  'bg-blue-100 text-blue-800'
                }`}>
                  {event.severity}
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm p-6">
          <p className="text-slate-600">IP Blacklist management coming soon...</p>
        </div>
      )}
    </div>
  );
}

