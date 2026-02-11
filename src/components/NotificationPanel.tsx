import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { X, Bell, Package, DollarSign, MessageCircle, Check, Trash2 } from 'lucide-react';

type Notification = {
  id: string;
  type: 'booking' | 'payout' | 'message' | 'booking_update';
  title: string;
  message: string;
  related_id: string | null;
  is_read: boolean;
  created_at: string;
};

type NotificationPanelProps = {
  onClose: () => void;
  onNavigateToBooking?: (bookingId: string) => void;
};

export default function NotificationPanel({ onClose, onNavigateToBooking }: NotificationPanelProps) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchNotifications();
      const cleanup = subscribeToNotifications();
      return cleanup;
    }
  }, [user]);

  const fetchNotifications = async () => {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user!.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setNotifications(data || []);
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const subscribeToNotifications = () => {
    const channel = supabase
      .channel('notifications-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user!.id}`,
        },
        () => {
          fetchNotifications();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const markAsRead = async (notificationId: string) => {
    try {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId);

      setNotifications(prev =>
        prev.map(n => n.id === notificationId ? { ...n, is_read: true } : n)
      );
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('user_id', user!.id)
        .eq('is_read', false);

      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const clearReadNotifications = async () => {
    try {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('user_id', user!.id)
        .eq('is_read', true);

      if (error) throw error;
      setNotifications(prev => prev.filter(n => !n.is_read));
    } catch (error) {
      console.error('Error clearing read notifications:', error);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'booking':
      case 'booking_update':
        return <Package className="w-5 h-5 text-blue-600" />;
      case 'payout':
        return <DollarSign className="w-5 h-5 text-green-600" />;
      case 'message':
        return <MessageCircle className="w-5 h-5 text-purple-600" />;
      default:
        return <Bell className="w-5 h-5 text-slate-600" />;
    }
  };

  const handleNotificationClick = (notification: Notification) => {
    markAsRead(notification.id);
    if (notification.related_id && onNavigateToBooking) {
      onNavigateToBooking(notification.related_id);
    }
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;
  const readCount = notifications.filter(n => n.is_read).length;

  const formatNotificationTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInMs = now.getTime() - date.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInDays < 7) return `${diffInDays}d ago`;
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex md:justify-end justify-start">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col md:animate-slide-in-right animate-slide-in-left">
        {/* Mobile-optimized header */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={onClose}
              className="sm:hidden p-1.5 hover:bg-white/20 rounded-lg transition-colors flex-shrink-0"
              aria-label="Close notifications"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg sm:text-xl font-bold">Notifications</h2>
              {unreadCount > 0 && (
                <p className="text-xs sm:text-sm text-slate-300">{unreadCount} unread</p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-xs sm:text-sm px-2 sm:px-3 py-1.5 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors whitespace-nowrap"
              >
                Mark all read
              </button>
            )}
            {readCount > 0 && (
              <button
                onClick={clearReadNotifications}
                className="p-1.5 sm:p-2 bg-slate-700 hover:bg-red-600 rounded-lg transition-colors group"
                title="Clear read notifications"
              >
                <Trash2 className="w-4 h-4 sm:w-5 sm:h-5 text-slate-300 group-hover:text-white" />
              </button>
            )}
            <button
              onClick={onClose}
              className="hidden sm:block p-2 hover:bg-slate-700 rounded-lg transition-colors"
              aria-label="Close notifications"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Notifications list - mobile optimized */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-900"></div>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6">
              <Bell className="w-12 h-12 sm:w-16 sm:h-16 text-slate-300 mb-4" />
              <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-2">No notifications</h3>
              <p className="text-sm text-slate-600">You're all caught up!</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {notifications.map((notification) => (
                <div
                  key={notification.id}
                  onClick={() => handleNotificationClick(notification)}
                  className={`p-3 sm:p-4 cursor-pointer transition-colors active:bg-slate-100 ${
                    notification.is_read
                      ? 'bg-white hover:bg-slate-50'
                      : 'bg-blue-50/50 hover:bg-blue-50 border-l-4 border-l-blue-500'
                  }`}
                >
                  <div className="flex items-start gap-2 sm:gap-3">
                    <div className={`p-1.5 sm:p-2 rounded-lg flex-shrink-0 ${
                      notification.is_read ? 'bg-slate-100' : 'bg-white shadow-sm'
                    }`}>
                      {getIcon(notification.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h4 className={`font-semibold text-slate-900 text-sm sm:text-base ${
                          !notification.is_read ? 'font-bold' : ''
                        }`}>
                          {notification.title}
                        </h4>
                        {!notification.is_read && (
                          <div className="w-2 h-2 bg-blue-600 rounded-full flex-shrink-0 mt-1.5"></div>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 mb-1.5 sm:mb-2 line-clamp-2">
                        {notification.message}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatNotificationTime(notification.created_at)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
