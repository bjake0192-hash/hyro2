import { useState, useEffect, useRef } from 'react';
import { Send, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import BrandedLoader from './BrandedLoader';
import { useAuth } from '../contexts/AuthContext';

type Message = {
  id: string;
  booking_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  read: boolean;
  created_at: string;
};

type ChatBoxProps = {
  bookingId: string;
  otherUserId: string;
  otherUserName: string;
  bookingStatus?: string;
  listingTitle?: string;
  onClose: () => void;
};

export default function ChatBox({ bookingId, otherUserId, otherUserName, bookingStatus, listingTitle, onClose }: ChatBoxProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [bookingInfo, setBookingInfo] = useState<{ listing_title?: string }>({});
  const [otherUserPhoto, setOtherUserPhoto] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  useEffect(() => {
    fetchMessages();
    fetchBookingInfo();
    const channel = supabase
      .channel(`messages:${bookingId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `booking_id=eq.${bookingId}`,
        },
        (payload) => {
          setMessages((prev) => {
            // Check if message already exists to prevent duplicates
            const newMessage = payload.new as Message;
            const exists = prev.some(msg => msg.id === newMessage.id);
            if (exists) return prev;
            return [...prev, newMessage];
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [bookingId]);

  useEffect(() => {
    scrollToBottom();
    markMessagesAsRead();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const markMessagesAsRead = async () => {
    if (!user) return;
    const unreadMessages = messages.filter(
      (msg) => msg.receiver_id === user.id && !msg.read
    );

    for (const msg of unreadMessages) {
      await supabase
        .from('messages')
        .update({ read: true })
        .eq('id', msg.id);
    }
  };

  const fetchBookingInfo = async () => {
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select('listing:listings(title)')
        .eq('id', bookingId)
        .single();

      if (error) throw error;
      if (data) {
        setBookingInfo({ listing_title: (data.listing as any)?.title });
      }
    } catch (error) {
      console.error('Error fetching booking info:', error);
    }
  };

  useEffect(() => {
    const fetchOtherUserPhoto = async () => {
      if (!otherUserId) return;
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('logo_url')
          .eq('id', otherUserId)
          .single();

        if (error) throw error;
        if (data?.logo_url) {
          setOtherUserPhoto(data.logo_url);
        }
      } catch (error) {
        console.error('Error fetching other user photo:', error);
      }
    };

    fetchOtherUserPhoto();
  }, [otherUserId]);

  const fetchMessages = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('booking_id', bookingId)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setMessages(data || []);
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || bookingStatus === 'completed') return;

    try {
      setSending(true);
      const { data, error } = await supabase.from('messages').insert({
        booking_id: bookingId,
        sender_id: user.id,
        receiver_id: otherUserId,
        content: newMessage.trim(),
        read: false,
      }).select();

      if (error) throw error;

      if (data && data[0]) {
        setMessages((prev) => [...prev, data[0] as Message]);
      }

      setNewMessage('');
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  const formatTime = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[100] p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl flex flex-col h-[600px] max-h-[90vh]">
        <div className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white px-6 py-4 rounded-t-xl flex items-center justify-between">
          <div className="flex items-center gap-3">
            {otherUserPhoto && (
              <img 
                src={otherUserPhoto} 
                alt={otherUserName} 
                className="w-10 h-10 rounded-full object-cover border-2 border-white/30"
              />
            )}
            <div>
              <h3 className="text-lg font-semibold">{otherUserName}</h3>
              <p className="text-sm text-blue-100">{listingTitle || bookingInfo.listing_title || 'Loading...'}</p>
              <p className="text-xs text-blue-200">Booking #{bookingId.slice(0, 8)}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-slate-50">
          {loading ? (
            <>
              <BrandedLoader show={true} message="Loading messages..." />
              <div className="h-full" />
            </>
          ) : messages.length === 0 ? (
            <div className="flex items-center justify-center h-full text-slate-500">
              No messages yet. Start the conversation!
            </div>
          ) : (
            messages.map((message) => {
              const isOwnMessage = message.sender_id === user?.id;
              return (
                <div
                  key={message.id}
                  className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[70%] rounded-lg px-4 py-2 ${
                      isOwnMessage
                        ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white'
                        : 'bg-white text-slate-900 border border-slate-200'
                    }`}
                  >
                    <p className="text-sm break-words">{message.content}</p>
                    <p
                      className={`text-xs mt-1 ${
                        isOwnMessage ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      {formatTime(message.created_at)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-slate-200 rounded-b-xl">
          {bookingStatus === 'completed' ? (
            <div className="text-center py-2 text-sm text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
              This booking is completed. Chat is now read-only.
            </div>
          ) : (
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Type your message..."
                disabled={sending}
                className="flex-1 px-4 py-3 border-2 border-blue-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-slate-900 placeholder-slate-400 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={sending || !newMessage.trim()}
                className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white p-3 rounded-lg font-semibold hover:from-blue-600 hover:to-cyan-600 transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
