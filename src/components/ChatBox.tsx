import { useState, useEffect, useRef, useCallback } from 'react';
import { Send, X, ArrowLeft, Check, CheckCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';
import BrandedLoader from './BrandedLoader';
import { useAuth } from '../contexts/AuthContext';
import { resolveStorageUrl } from '../lib/storage';

type Message = {
  id: string;
  booking_id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  read: boolean;
  delivered: boolean;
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
  const [isOtherUserTyping, setIsOtherUserTyping] = useState(false);
  const [lastSeenStatus, setLastSeenStatus] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const processedMessageIdsRef = useRef<Set<string>>(new Set());
  const inputRef = useRef<HTMLInputElement>(null);
  const { user } = useAuth();

  // Update typing status
  const updateTypingStatus = useCallback(async (isTyping: boolean) => {
    if (!user || !bookingId) return;
    
    try {
      const { error } = await supabase
        .from('typing_status')
        .upsert({
          booking_id: bookingId,
          user_id: user.id,
          is_typing: isTyping,
          updated_at: new Date().toISOString(),
        }, {
          onConflict: 'booking_id,user_id'
        });

      if (error) {
        // If table doesn't exist yet, silently fail
        if (error.code !== '42P01') {
          console.error('Error updating typing status:', error);
        }
      }
    } catch (error) {
      // Silently fail if typing_status table doesn't exist
    }
  }, [user, bookingId]);

  // Handle typing indicator
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value);
    
    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    
    // Set typing to true
    updateTypingStatus(true);
    
    // Set typing to false after 2 seconds of no typing
    typingTimeoutRef.current = setTimeout(() => {
      updateTypingStatus(false);
    }, 2000);
  };

  useEffect(() => {
    fetchMessages();
    fetchBookingInfo();
    
    // Subscribe to messages
    const messagesChannel = supabase
      .channel(`messages:${bookingId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'messages',
          filter: `booking_id=eq.${bookingId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setMessages((prev) => {
              // Check if message already exists to prevent duplicates
              const newMessage = payload.new as Message;
              const exists = prev.some(msg => msg.id === newMessage.id);
              if (exists) return prev;
              return [...prev, newMessage];
            });
          } else if (payload.eventType === 'UPDATE') {
            // Update message when read/delivered status changes
            setMessages((prev) =>
              prev.map((msg) =>
                msg.id === (payload.new as Message).id
                  ? { ...msg, ...(payload.new as Partial<Message>) }
                  : msg
              )
            );
          }
        }
      )
      .subscribe();

    // Subscribe to typing status
    const typingChannel = supabase
      .channel(`typing:${bookingId}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'typing_status',
          filter: `booking_id=eq.${bookingId}`,
        },
        (payload) => {
          const typingData = payload.new as { user_id: string; is_typing: boolean };
          if (typingData.user_id === otherUserId) {
            setIsOtherUserTyping(typingData.is_typing);
          }
        }
      )
      .subscribe();

    // Poll typing status (fallback if realtime doesn't work)
    const typingInterval = setInterval(async () => {
      try {
        const { data } = await supabase
          .from('typing_status')
          .select('is_typing, user_id')
          .eq('booking_id', bookingId)
          .eq('user_id', otherUserId)
          .single();
        
        if (data) {
          setIsOtherUserTyping(data.is_typing);
        }
      } catch (error) {
        // Silently fail if table doesn't exist
      }
    }, 1000);

    return () => {
      supabase.removeChannel(messagesChannel);
      supabase.removeChannel(typingChannel);
      clearInterval(typingInterval);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      updateTypingStatus(false);
    };
  }, [bookingId, otherUserId, updateTypingStatus]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Mark messages as read when they change
  useEffect(() => {
    if (!user) return;
    
    const unreadMessages = messages.filter(
      (msg) => 
        msg.receiver_id === user.id && 
        !msg.read && 
        !processedMessageIdsRef.current.has(msg.id)
    );

    if (unreadMessages.length === 0) return;

    // Mark these messages as being processed
    unreadMessages.forEach(msg => processedMessageIdsRef.current.add(msg.id));

    // Update all unread messages at once
    const messageIds = unreadMessages.map(msg => msg.id);
    supabase
      .from('messages')
      .update({ read: true })
      .in('id', messageIds)
      .then(() => {
        // Update state after successful update
        setMessages((prev) =>
          prev.map((msg) =>
            messageIds.includes(msg.id) ? { ...msg, read: true } : msg
          )
        );
      })
      .catch((error) => {
        console.error('Error marking messages as read:', error);
        // If error, remove from processed set so we can retry
        messageIds.forEach(id => processedMessageIdsRef.current.delete(id));
      });
  }, [messages, user]);

  const scrollToBottom = () => {
    // Use requestAnimationFrame for smoother scrolling on mobile
    requestAnimationFrame(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    });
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
          .from('public_profiles')
          .select('logo_url')
          .eq('id', otherUserId)
          .single();

        if (error) throw error;
        if (data?.logo_url) {
          setOtherUserPhoto((await resolveStorageUrl(data.logo_url)) || data.logo_url);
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
      
      // Clear typing status
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      updateTypingStatus(false);
      
      const { data, error } = await supabase.from('messages').insert({
        booking_id: bookingId,
        sender_id: user.id,
        receiver_id: otherUserId,
        content: newMessage.trim(),
        read: false,
        delivered: true, // Messages are delivered immediately when inserted
      }).select();

      if (error) throw error;

      if (data && data[0]) {
        setMessages((prev) => [...prev, data[0] as Message]);
      }

      setNewMessage('');
      
      // Blur input to dismiss keyboard on iOS after sending
      if (inputRef.current) {
        inputRef.current.blur();
      }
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

  const formatLastSeen = (timestamp: string | null) => {
    if (!timestamp) return 'Never seen';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffInMs = now.getTime() - date.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

    // If last seen within 5 minutes, consider them online
    if (diffInMinutes < 5) {
      return 'Online';
    } else if (diffInMinutes < 60) {
      return `Seen ${diffInMinutes} ${diffInMinutes === 1 ? 'minute' : 'minutes'} ago`;
    } else if (diffInHours < 24) {
      return `Seen ${diffInHours} ${diffInHours === 1 ? 'hour' : 'hours'} ago`;
    } else if (diffInDays < 7) {
      return `Seen ${diffInDays} ${diffInDays === 1 ? 'day' : 'days'} ago`;
    } else {
      return `Seen ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`;
    }
  };

  // Fetch and update last seen status based on user's last login
  useEffect(() => {
    if (!otherUserId) {
      setLastSeenStatus('');
      return;
    }

    const fetchLastLogin = async () => {
      try {
        // Use database function to get last login time (bypasses RLS)
        const { data, error } = await supabase
          .rpc('get_user_last_login', { p_user_id: otherUserId });

        if (error) {
          // If function doesn't exist yet, fall back to trying direct query
          console.warn('get_user_last_login function error:', error);
          
          // Try direct query to user_activity_logs as fallback
          const { data: activityData, error: activityError } = await supabase
            .from('user_activity_logs')
            .select('created_at')
            .eq('user_id', otherUserId)
            .eq('activity_type', 'login')
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          if (activityError) {
            console.warn('user_activity_logs query error:', activityError);
          }

          if (activityData?.created_at) {
            setLastSeenStatus(formatLastSeen(activityData.created_at));
            return;
          }

          setLastSeenStatus('Never seen');
          return;
        }

        if (data) {
          setLastSeenStatus(formatLastSeen(data));
        } else {
          setLastSeenStatus('Never seen');
        }
      } catch (error) {
        console.error('Error fetching last login:', error);
        setLastSeenStatus('');
      }
    };

    fetchLastLogin();
    // Update every minute to keep status current
    const interval = setInterval(fetchLastLogin, 60000);
    return () => clearInterval(interval);
  }, [otherUserId]);

  return (
    <>
      {/* Mobile header - fixed to viewport top, outside main container */}
      <div className="fixed top-0 left-0 right-0 bg-gradient-to-r from-blue-500 to-cyan-500 text-white px-3 py-2.5 flex items-center justify-between flex-shrink-0 sm:hidden safe-area-inset-top shadow-lg z-[110]">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <button
            onClick={onClose}
            className="p-2 -ml-1 active:bg-white/20 rounded-lg transition-colors flex-shrink-0 touch-manipulation"
            aria-label="Close chat"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          {otherUserPhoto && (
            <img 
              src={otherUserPhoto} 
              alt={otherUserName} 
              className="w-9 h-9 rounded-full object-cover border-2 border-white/30 flex-shrink-0"
            />
          )}
          <div className="min-w-0 flex-1">
            <h3 className="text-sm font-semibold truncate">{otherUserName}</h3>
            <p className="text-[10px] text-blue-100 truncate leading-tight">{listingTitle || bookingInfo.listing_title || 'Loading...'}</p>
            {isOtherUserTyping ? (
              <p className="text-[10px] text-blue-200 italic mt-0.5">typing...</p>
            ) : lastSeenStatus ? (
              <p className="text-[10px] text-blue-200 mt-0.5 leading-tight">{lastSeenStatus}</p>
            ) : null}
          </div>
        </div>
      </div>
      
      <div className="fixed inset-0 bg-black/50 z-[100] sm:flex sm:items-center sm:justify-center p-0 sm:p-4">
        <div 
          className="bg-white w-full h-[100dvh] sm:h-[600px] sm:max-h-[90vh] sm:rounded-xl shadow-2xl flex flex-col sm:max-w-2xl relative overflow-hidden pt-[60px] sm:pt-0"
        onClick={(e: React.MouseEvent<HTMLDivElement>) => {
          // Dismiss keyboard when clicking on messages area (but not on input)
          if (e.target === e.currentTarget || (e.target as HTMLElement).closest('.messages-area')) {
            if (inputRef.current && document.activeElement === inputRef.current) {
              inputRef.current.blur();
            }
          }
        }}
      >
        {/* Desktop header */}
        <div className="hidden sm:flex bg-gradient-to-r from-blue-500 to-cyan-500 text-white px-6 py-4 rounded-t-xl items-center justify-between flex-shrink-0 relative z-auto">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            {otherUserPhoto && (
              <img 
                src={otherUserPhoto} 
                alt={otherUserName} 
                className="w-10 h-10 rounded-full object-cover border-2 border-white/30 flex-shrink-0"
              />
            )}
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-semibold truncate">{otherUserName}</h3>
              <p className="text-sm text-blue-100 truncate leading-tight">{listingTitle || bookingInfo.listing_title || 'Loading...'}</p>
              {isOtherUserTyping ? (
                <p className="text-xs text-blue-200 italic mt-0.5">typing...</p>
              ) : lastSeenStatus ? (
                <p className="text-xs text-blue-200 mt-0.5 leading-tight">{lastSeenStatus}</p>
              ) : null}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {lastSeenStatus && (
              <span className="text-xs text-blue-100 whitespace-nowrap">
                {lastSeenStatus}
              </span>
            )}
            <button
              onClick={onClose}
              className="p-2 hover:bg-white/20 rounded-lg transition-colors flex-shrink-0"
              aria-label="Close chat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Messages area - optimized for mobile */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-2.5 sm:p-6 space-y-2 sm:space-y-4 bg-slate-50 min-h-0 messages-area">
          {loading ? (
            <>
              <BrandedLoader show={true} message="Loading messages..." />
              <div className="h-full" />
            </>
          ) : messages.length === 0 ? (
            <div className="flex items-center justify-center h-full text-slate-500 text-xs sm:text-base px-4 text-center">
              No messages yet. Start the conversation!
            </div>
          ) : (
            <>
              {messages.map((message) => {
                const isOwnMessage = message.sender_id === user?.id;
                return (
                  <div
                    key={message.id}
                    className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'} px-1`}
                  >
                    <div
                      className={`max-w-[90%] sm:max-w-[70%] rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5 ${
                        isOwnMessage
                          ? 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white'
                          : 'bg-white text-slate-900 border border-slate-200 shadow-sm'
                      }`}
                    >
                      <p className="text-sm sm:text-base break-words leading-relaxed whitespace-pre-wrap">{message.content}</p>
                      <div className={`flex items-center justify-end gap-1.5 mt-1 ${
                        isOwnMessage ? 'text-blue-100' : 'text-slate-500'
                      }`}>
                        <p className="text-[10px] sm:text-xs">
                          {formatTime(message.created_at)}
                        </p>
                        {isOwnMessage && (
                          <div className="flex items-center">
                            {message.read ? (
                              <CheckCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-100" />
                            ) : message.delivered ? (
                              <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-100" />
                            ) : (
                              <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-blue-100/50" />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
              {/* Typing indicator */}
              {isOtherUserTyping && (
                <div className="flex justify-start px-1">
                  <div className="bg-white text-slate-900 border border-slate-200 rounded-2xl px-3 py-2 sm:px-4 sm:py-3 shadow-sm">
                    <div className="flex items-center gap-1">
                      <div className="flex gap-1">
                        <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                        <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                        <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                      </div>
                      <span className="text-[10px] sm:text-xs text-slate-500 ml-2">typing...</span>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input area - mobile optimized */}
        <form onSubmit={handleSendMessage} className="p-2.5 sm:p-4 bg-white border-t border-slate-200 sm:rounded-b-xl flex-shrink-0 safe-area-inset-bottom">
          {bookingStatus === 'completed' ? (
            <div className="text-center py-2 text-xs sm:text-sm text-slate-500 bg-slate-50 rounded-lg border border-slate-200">
              This booking is completed. Chat is now read-only.
            </div>
          ) : (
            <div className="flex items-end gap-2">
              <input
                ref={inputRef}
                type="text"
                value={newMessage}
                onChange={handleInputChange}
                onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                  // Handle iOS keyboard "Done" button - blur on Escape or empty Enter
                  if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey && !newMessage.trim())) {
                    e.preventDefault();
                    if (inputRef.current) {
                      inputRef.current.blur();
                    }
                  }
                }}
                placeholder="Type your message..."
                disabled={sending}
                className="flex-1 px-3 py-2.5 sm:px-4 sm:py-3 border-2 border-blue-200 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-slate-900 placeholder-slate-400 disabled:opacity-50 text-base sm:text-base resize-none touch-manipulation"
                autoFocus={false}
                autoComplete="off"
                autoCorrect="on"
                autoCapitalize="sentences"
                enterKeyHint="send"
              />
              <button
                type="submit"
                disabled={sending || !newMessage.trim()}
                className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white p-2.5 sm:p-3 rounded-xl font-semibold active:from-blue-600 active:to-cyan-600 transition-all shadow-md active:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0 touch-manipulation min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Send message"
              >
                <Send className="w-5 h-5 sm:w-5 sm:h-5" />
              </button>
            </div>
          )}
        </form>
        </div>
      </div>
    </>
  );
}
