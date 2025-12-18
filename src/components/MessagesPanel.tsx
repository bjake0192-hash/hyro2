import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { X, MessageCircle, User } from 'lucide-react';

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
            listing:listings(title),
            owner:profiles!bookings_owner_id_fkey(id, full_name),
            renter:profiles!bookings_renter_id_fkey(id, full_name)
          )
        `)
        .or(`sender_id.eq.${user!.id},receiver_id.eq.${user!.id}`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const conversationMap = new Map<string, Conversation>();

      messages?.forEach((msg: any) => {
        const isOwner = msg.booking.owner.id === user!.id;
        const otherUser = isOwner ? msg.booking.renter : msg.booking.owner;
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

  return (
    <div className="fixed inset-0 bg-black bg-opacity-30 z-50 flex justify-end">
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-slide-in-right">
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold">Messages</h2>
            {totalUnread > 0 && (
              <p className="text-sm text-slate-300">{totalUnread} unread</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-900"></div>
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6">
              <MessageCircle className="w-16 h-16 text-slate-300 mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 mb-2">No messages</h3>
              <p className="text-slate-600">Your conversations will appear here</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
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
                  className={`p-4 cursor-pointer transition-colors ${
                    conversation.unread_count > 0
                      ? 'bg-blue-50 hover:bg-blue-100'
                      : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-start space-x-3">
                    <div className={`p-2 rounded-full ${
                      conversation.unread_count > 0 ? 'bg-blue-100' : 'bg-slate-100'
                    }`}>
                      <User className="w-5 h-5 text-slate-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between mb-1">
                        <div className="flex-1">
                          <h4 className="font-semibold text-slate-900 text-sm">
                            {conversation.other_user_name}
                          </h4>
                          <p className="text-xs text-slate-500">
                            {conversation.listing_title}
                          </p>
                        </div>
                        {conversation.unread_count > 0 && (
                          <div className="flex items-center justify-center w-6 h-6 bg-blue-600 rounded-full flex-shrink-0 ml-2">
                            <span className="text-xs font-bold text-white">
                              {conversation.unread_count}
                            </span>
                          </div>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 truncate mb-1">
                        {conversation.last_message}
                      </p>
                      <p className="text-xs text-slate-500">
                        {new Date(conversation.last_message_time).toLocaleString()}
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
