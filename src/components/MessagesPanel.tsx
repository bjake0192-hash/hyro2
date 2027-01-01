import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { X, MessageCircle, User, ArrowLeft } from 'lucide-react';
import { hydrateBookingParties } from '../lib/profiles';

type Message = {
  id: string;
  booking_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  read: boolean;
};

type Conversation = {
  booking_id: string;
  other_user_id: string;
  other_user_name: string;
  last_message: string;
  last_message_time: string;
  unread_count: number;
  listing_title: string;
  booking_status: string;
};

type MessagesPanelProps = {
  onClose: () => void;
  onOpenChat: (bookingId: string, otherUserId: string, otherUserName: string, bookingStatus: string, listingTitle?: string) => void;
};

export default function MessagesPanel({ onClose, onOpenChat }: MessagesPanelProps) {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchConversations();
      const cleanup = subscribeToMessages();
      return cleanup;
    }
  }, [user]);

  const fetchConversations = async () => {
    try {
      const { data: messages, error } = await supabase
        .from('messages')
        .select(`
          *,
          booking:bookings(
            id,
            status,
            owner_id,
            renter_id,
            listing:listings(title)
          )
        `)
        .or(`sender_id.eq.${user!.id},receiver_id.eq.${user!.id}`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const hydratedBookings = await hydrateBookingParties(
        [...new Map((messages || []).map((msg: any) => [msg.booking.id, msg.booking])).values()]
      );
      const bookingById = new Map(hydratedBookings.map((booking: any) => [booking.id, booking]));

      const conversationMap = new Map<string, Conversation>();

      messages?.forEach((msg: any) => {
        const booking = bookingById.get(msg.booking.id) || msg.booking;
        const isOwner = booking.owner_id === user!.id;
        const otherUser = isOwner ? booking.renter : booking.owner;
        const bookingId = msg.booking.id;

        if (!conversationMap.has(bookingId)) {
          const unreadCount = messages.filter(
            (m: any) =>
              m.booking_id === bookingId &&
              m.receiver_id === user!.id &&
              !m.read
          ).length;

          conversationMap.set(bookingId, {
            booking_id: bookingId,
            other_user_id: otherUser.id,
            other_user_name: otherUser.full_name || 'User',
            last_message: msg.content,
            last_message_time: msg.created_at,
            unread_count: unreadCount,
            listing_title: msg.booking.listing?.title || 'Equipment',
            booking_status: msg.booking.status || 'pending',
          });
        }
      });

      setConversations(Array.from(conversationMap.values()));
    } catch (error) {
      console.error('Error fetching conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const subscribeToMessages = () => {
    const channel = supabase
      .channel('messages-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          if (
            payload.new &&
            ((payload.new as any).sender_id === user!.id ||
              (payload.new as any).receiver_id === user!.id)
          ) {
            fetchConversations();
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  };

  const totalUnread = conversations.reduce((sum, conv) => sum + conv.unread_count, 0);

  const formatMessageTime = (timestamp: string) => {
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
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex justify-end">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-slide-in-right">
        {/* Mobile-optimized header */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              onClick={onClose}
              className="sm:hidden p-1.5 hover:bg-white/20 rounded-lg transition-colors flex-shrink-0"
              aria-label="Close messages"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="text-lg sm:text-xl font-bold">Messages</h2>
              {totalUnread > 0 && (
                <p className="text-xs sm:text-sm text-slate-300">{totalUnread} unread</p>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="hidden sm:block p-2 hover:bg-slate-700 rounded-lg transition-colors"
            aria-label="Close messages"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Conversations list - mobile optimized */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-900"></div>
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6">
              <MessageCircle className="w-12 h-12 sm:w-16 sm:h-16 text-slate-300 mb-4" />
              <h3 className="text-base sm:text-lg font-semibold text-slate-900 mb-2">No messages</h3>
              <p className="text-sm text-slate-600">Your conversations will appear here</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {conversations.map((conversation) => (
                <div
                  key={conversation.booking_id}
                  onClick={() => {
                    onClose();
                    onOpenChat(
                      conversation.booking_id,
                      conversation.other_user_id,
                      conversation.other_user_name,
                      conversation.booking_status,
                      conversation.listing_title
                    );
                  }}
                  className={`p-3 sm:p-4 cursor-pointer transition-colors active:bg-slate-100 ${
                    conversation.unread_count > 0
                      ? 'bg-blue-50/50 hover:bg-blue-50 border-l-4 border-l-blue-500'
                      : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start gap-2 sm:gap-3">
                    <div className={`p-1.5 sm:p-2 rounded-full flex-shrink-0 ${
                      conversation.unread_count > 0 ? 'bg-blue-100' : 'bg-slate-100'
                    }`}>
                      <User className="w-4 h-4 sm:w-5 sm:h-5 text-slate-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div className="flex-1 min-w-0">
                          <h4 className={`font-semibold text-slate-900 text-sm sm:text-base truncate ${
                            conversation.unread_count > 0 ? 'font-bold' : ''
                          }`}>
                            {conversation.other_user_name}
                          </h4>
                          <p className="text-xs text-slate-500 truncate">
                            {conversation.listing_title}
                          </p>
                        </div>
                        {conversation.unread_count > 0 && (
                          <div className="flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 bg-blue-600 rounded-full flex-shrink-0">
                            <span className="text-xs font-bold text-white">
                              {conversation.unread_count > 99 ? '99+' : conversation.unread_count}
                            </span>
                          </div>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 truncate mb-1">
                        {conversation.last_message}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatMessageTime(conversation.last_message_time)}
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
