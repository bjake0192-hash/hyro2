import { useState, useEffect } from 'react';
import { X, Send, Bot, HeadphonesIcon, MessageCircleQuestion } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useLocale } from '../contexts/LocaleContext';
import ReactMarkdown from 'react-markdown';

type Message = {
  id: string;
  text: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  listings?: any[]; // Add listings support
};

type AIChatbotProps = {
  isOpen?: boolean;
  onOpen?: () => void;
  onClose?: () => void;
  hideFloatingButton?: boolean;
};

// Carousel Component
const ChatListingCarousel = ({ listings }: { listings: any[] }) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  if (!listings || listings.length === 0) return null;

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % listings.length);
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev - 1 + listings.length) % listings.length);
  };

  const current = listings[currentIndex];

  return (
    <div className="mt-3 bg-white rounded-xl shadow-md overflow-hidden border border-slate-200 max-w-full">
      <div className="relative h-32 bg-slate-100">
        <img 
          src={current.images?.[0] || 'https://images.unsplash.com/photo-1580674285054-bed31e145f59?auto=format&fit=crop&q=80&w=800'} 
          alt={current.title}
          className="w-full h-full object-cover"
        />
        <div className="absolute top-2 right-2 bg-slate-900/80 text-white text-xs px-2 py-1 rounded-full">
          £{current.daily_rate}/day
        </div>
      </div>
      <div className="p-3">
        <h4 className="font-bold text-slate-900 text-sm truncate">{current.title}</h4>
        <p className="text-xs text-slate-500 flex items-center gap-1 mb-2">
          <span className="truncate">{current.location || current.city || 'United Kingdom'}</span>
        </p>
        <a 
          href={`/listing/${current.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full bg-blue-600 text-white text-center py-2 rounded-lg text-xs font-medium hover:bg-blue-700 transition-colors"
        >
          View Listing
        </a>
      </div>
      
      {listings.length > 1 && (
        <div className="flex justify-between items-center px-3 pb-2 border-t border-slate-100 pt-2">
          <button onClick={prevSlide} className="p-1 hover:bg-slate-100 rounded-full text-slate-500">
            <Bot className="w-4 h-4 rotate-180" /> {/* Reuse icons or just use arrow text */}
            ←
          </button>
          <span className="text-xs text-slate-400">
            {currentIndex + 1} / {listings.length}
          </span>
          <button onClick={nextSlide} className="p-1 hover:bg-slate-100 rounded-full text-slate-500">
            →
          </button>
        </div>
      )}
    </div>
  );
};

export default function AIChatbot({ isOpen: externalIsOpen, onOpen: externalOnOpen, onClose: externalOnClose, hideFloatingButton = false }: AIChatbotProps = {}) {
  const { user, profile } = useAuth();
  const { language } = useLocale();
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  
  // Use external state if provided, otherwise use internal state
  const isOpen = externalIsOpen !== undefined ? externalIsOpen : internalIsOpen;
  
  const handleOpen = () => {
    if (externalOnOpen) {
      externalOnOpen();
    } else {
      setInternalIsOpen(true);
    }
  };
  
  const handleClose = () => {
    if (externalOnClose) {
      externalOnClose();
    } else {
      setInternalIsOpen(false);
    }
  };

  const handleClearChat = async () => {
    if (!confirm('Clear this conversation?')) return;
    
    // Generate new conversation ID
    const newId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    sessionStorage.setItem('hyro_chat_conv_id', newId);
    window.location.reload(); // Simple way to reset state
  };
  const [conversationId] = useState(() => {
    const saved = sessionStorage.getItem('hyro_chat_conv_id');
    if (saved) return saved;
    const newId = `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    sessionStorage.setItem('hyro_chat_conv_id', newId);
    return newId;
  });
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);

  // Load existing messages from DB on mount
  useEffect(() => {
    const loadHistory = async () => {
      if (!conversationId) return;
      
      const { data: history, error } = await supabase
        .from('ai_conversation_history')
        .select('*')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Error loading chat history:', error);
        return;
      }

      if (history && history.length > 0) {
        setMessages(history.map((h: any) => ({
          id: h.id,
          text: h.message,
          sender: h.role === 'assistant' ? 'bot' : 'user',
          timestamp: new Date(h.created_at),
        })));
      } else {
        const initialMessage = "Hey, I'm Hyro, your friendly assistant that can help you Hyro anything. What can I help with?";
        setMessages([{
          id: '1',
          text: initialMessage,
          sender: 'bot',
          timestamp: new Date(),
        }]);
      }
    };

    loadHistory();
  }, [conversationId]);

  const normalizedLanguage = language.split('-')[0];

  const quickRepliesMap: Record<string, string[]> = {
    'id': [
      'Bagaimana cara mendaftarkan peralatan?',
      'Bagaimana cara pemesanan?',
      'Kategori apa yang tersedia?',
      'Bagaimana cara menghubungi dukungan?',
    ],
    'de': [
      'Wie liste ich Geräte auf?',
      'Wie funktioniert die Buchung?',
      'Welche Kategorien gibt es?',
      'Wie kontaktiere ich den Support?',
    ],
    'fr': [
      'Comment lister un équipement?',
      'Comment fonctionne la réservation?',
      'Quelles catégories sont disponibles?',
      'Comment contacter le support?',
    ],
    'es': [
      '¿Cómo listo equipos?',
      '¿Cómo funciona la reserva?',
      '¿Qué categorías hay disponibles?',
      '¿Cómo contacto al soporte?',
    ],
    'it': [
      'Come elenco le attrezzature?',
      'Come funziona la prenotazione?',
      'Quali categorie sono disponibili?',
      'Come contatto il supporto?',
    ],
    'nl': [
      'Hoe vermeld ik apparatuur?',
      'Hoe werkt boeken?',
      'Welke categorieën zijn beschikbaar?',
      'Hoe neem ik contact op met support?',
    ],
    'en': [
      'How do I list equipment?',
      'How does booking work?',
      'What categories are available?',
      'How do I contact support?',
    ],
  };

  const quickReplies = quickRepliesMap[normalizedLanguage] || quickRepliesMap['en'];

  const getAIResponse = async (userMessage: string): Promise<{ text: string; listings?: any[] }> => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://vcxcrconlsrlfmwhrrqf.supabase.co';
      const apiUrl = `${supabaseUrl}/functions/v1/ai-chatbot`;

      // Normalize language code (id-ID -> id, etc.)
      const normalizedLanguage = language.split('-')[0];

      const headers: HeadersInit = {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${session?.access_token || import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: userMessage,
          conversationId,
          language: normalizedLanguage,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        let errorData;
        try {
          errorData = JSON.parse(errorText);
        } catch {
          errorData = { error: errorText || `HTTP ${response.status}` };
        }
        console.error('AI chatbot API error:', {
          status: response.status,
          statusText: response.statusText,
          error: errorData,
          url: apiUrl
        });
        
        // Provide more specific error messages
        if (response.status === 404) {
          throw new Error('Chatbot service not found. Please ensure the Edge Function is deployed.');
        } else if (response.status === 429) {
          throw new Error(errorData.error || 'Chatbot rate limit reached. Please wait and try again later.');
        } else if (response.status === 401 || response.status === 403) {
          throw new Error('Authentication failed. Please refresh the page and try again.');
        } else if (response.status >= 500) {
          throw new Error('Server error. The chatbot service is temporarily unavailable.');
        } else {
          throw new Error(errorData.error || errorData.details || `Failed to get AI response (${response.status})`);
        }
      }

      const data = await response.json();
      if (!data.response) {
        console.warn('AI chatbot response missing:', data);
        throw new Error('Invalid response from chatbot service');
      }
      return { text: data.response, listings: data.listings };
    } catch (error: any) {
      console.error('AI chatbot error:', error);
      const normalizedLanguage = language.split('-')[0];

      // Provide helpful fallback based on language with more context
      const fallbackMessages: Record<string, string> = {
        'id': 'Maaf, saya mengalami masalah teknis. Silakan coba lagi dalam beberapa saat atau hubungi dukungan di support@usehyro.com.',
        'de': 'Entschuldigung, ich habe technische Probleme. Bitte versuchen Sie es in ein paar Augenblicken erneut oder kontaktieren Sie den Support unter support@usehyro.com.',
        'fr': 'Désolé, je rencontre des difficultés techniques. Veuillez réessayer dans quelques instants ou contacter le support à support@usehyro.com.',
        'es': 'Lo siento, estoy teniendo dificultades técnicas. Por favor, inténtelo de nuevo en unos momentos o contacte con soporte en support@usehyro.com.',
        'it': 'Mi dispiace, sto riscontrando difficoltà tecniche. Per favore riprova tra qualche istante o contatta il supporto a support@usehyro.com.',
        'pt': 'Desculpe, estou com dificuldades técnicas. Por favor, tente novamente em alguns instantes ou contate o suporte em support@usehyro.com.',
        'nl': 'Sorry, ik heb technische problemen. Probeer het over een paar ogenblikken opnieuw of neem contact op met support via support@usehyro.com.',
        'pl': 'Przepraszam, mam problemy techniczne. Spróbuj ponownie za chwilę lub skontaktuj się z pomocą techniczną pod adresem support@usehyro.com.',
        'ru': 'Извините, у меня возникли технические трудности. Пожалуйста, попробуйте еще раз через несколько минут или свяжитесь с поддержкой по адресу support@usehyro.com.',
        'tr': 'Üzgünüm, teknik zorluklar yaşıyorum. Lütfen birkaç dakika sonra tekrar deneyin veya support@usehyro.com adresinden destek ile iletişime geçin.',
        'zh': '抱歉，我遇到了技术困难。请稍后再试，或联系支持部门 support@usehyro.com。',
        'ja': '申し訳ありませんが、技術的な問題が発生しています。しばらくしてからもう一度お試しいただくか、support@usehyro.com までサポートにお問い合わせください。',
        'ko': '죄송합니다. 기술적인 문제가 발생했습니다. 잠시 후 다시 시도하거나 support@usehyro.com 으로 지원팀에 문의해 주세요.',
        'ar': 'عذراً، أواجه صعوبات فنية. يرجى المحاولة مرة أخرى في بضع لحظات أو الاتصال بالدعم على support@usehyro.com.',
        'en': 'Sorry, I\'m having technical difficulties. Please try again in a few moments or contact support at support@usehyro.com.',
      };

      // If it's a network error, provide more helpful message
      if (error.message?.includes('fetch') || error.message?.includes('network')) {
        return { text: 'Unable to connect to the chatbot service. Please check your internet connection and try again.' };
      }

      return { text: fallbackMessages[normalizedLanguage] || fallbackMessages['en'] };
    }
  };

  const handleSend = async (text?: string) => {
    const messageText = text || inputText.trim();
    if (!messageText || loading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      text: messageText,
      sender: 'user',
      timestamp: new Date(),
    };

    setMessages((prev: Message[]) => [...prev, userMessage]);
    setInputText('');
    setLoading(true);

    try {
      const { text: responseText, listings } = await getAIResponse(messageText);

      const botResponse: Message = {
        id: (Date.now() + 1).toString(),
        text: responseText,
        sender: 'bot',
        timestamp: new Date(),
        listings: listings
      };

      setMessages((prev: Message[]) => [...prev, botResponse]);
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {!isOpen && !hideFloatingButton && (
        <button
            onClick={handleOpen}
            className="hidden md:flex fixed bottom-6 right-6 bg-slate-900 text-white p-4 rounded-full shadow-lg hover:bg-slate-800 transition-all hover:scale-110 z-50"
            aria-label="Open chat"
          >
            <MessageCircleQuestion className="w-6 h-6" />
          </button>
      )}

      {isOpen && (
        <div className="fixed inset-0 md:bottom-6 md:right-6 md:inset-auto md:w-96 md:h-[600px] bg-white md:rounded-2xl shadow-2xl flex flex-col z-50 border border-slate-200">
          <div className="bg-slate-900 text-white p-4 md:rounded-t-2xl flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-slate-700 rounded-full flex items-center justify-center relative">
                <Bot className="w-6 h-6" />
                {/* Waving hand effect */}
                <span className="absolute -top-1 -right-1 text-lg animate-bounce">👋</span>
              </div>
              <div>
                <div className="font-semibold">Chat With Hyro</div>
                <div className="text-xs text-slate-300">Always here to help</div>
              </div>
            </div>
            <div className="flex items-center space-x-1">
              <button
                onClick={handleClearChat}
                className="p-1 hover:bg-slate-800 rounded-lg transition-colors text-xs text-slate-400 hover:text-white mr-2"
                title="Clear Conversation"
              >
                Clear
              </button>
              <button
                onClick={handleClose}
                className="p-1 hover:bg-slate-800 rounded-lg transition-colors"
                aria-label="Close chat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((message) => {
              const isCorporateOrPro = profile && (
                profile.account_type === 'corporate' || 
                profile.account_type === 'vendor' ||
                profile.is_corporate_account
              );
              const showUserLogo = message.sender === 'user' && isCorporateOrPro && profile.logo_url;
              
              return (
                <div key={message.id} className="flex flex-col w-full">
                  <div
                    className={`flex items-start gap-2 ${message.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    {/* Bot icon for AI messages */}
                    {message.sender === 'bot' && (
                      <div className="w-8 h-8 bg-slate-200 rounded-full flex items-center justify-center flex-shrink-0">
                        <Bot className="w-5 h-5 text-slate-700" />
                      </div>
                    )}
                    
                    {/* User logo for corporate/pro users */}
                    {showUserLogo && (
                      <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden bg-white border-2 border-slate-300">
                        <img 
                          src={profile.logo_url} 
                          alt="User logo" 
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                        message.sender === 'user'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-900'
                      }`}
                    >
                      <div className="prose prose-sm prose-slate max-w-none dark:prose-invert">
                        <ReactMarkdown
                          components={{
                            p: ({node, ...props}) => <p className="mb-2 last:mb-0 leading-relaxed" {...props} />,
                            a: ({node, ...props}) => <a className="text-blue-600 hover:underline" target="_blank" rel="noopener noreferrer" {...props} />,
                            ul: ({node, ...props}) => <ul className="list-disc pl-4 mb-2 space-y-1" {...props} />,
                            ol: ({node, ...props}) => <ol className="list-decimal pl-4 mb-2 space-y-1" {...props} />,
                            li: ({node, ...props}) => <li className="mb-1" {...props} />,
                            strong: ({node, ...props}) => <strong className="font-semibold" {...props} />,
                          }}
                        >
                          {message.text}
                        </ReactMarkdown>
                      </div>
                      <p
                        className={`text-xs mt-1 ${
                          message.sender === 'user' ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {message.timestamp.toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                    
                    {/* Spacer for alignment when user has no logo */}
                    {message.sender === 'user' && !showUserLogo && (
                      <div className="w-8 h-8 flex-shrink-0" />
                    )}
                  </div>
                  {message.listings && message.listings.length > 0 && (
                    <div className="ml-10 mr-10 mb-4 max-w-[85%] self-start">
                      <ChatListingCarousel listings={message.listings} />
                    </div>
                  )}
                </div>
              );
            })}

            {messages.length === 1 && (
              <div className="space-y-2">
                <p className="text-xs text-slate-500 text-center">Quick questions:</p>
                <div className="flex flex-wrap gap-2">
                  {quickReplies.map((reply) => (
                    <button
                      key={reply}
                      onClick={() => handleSend(reply)}
                      className="text-xs bg-slate-50 hover:bg-slate-100 text-slate-700 px-3 py-2 rounded-full border border-slate-200 transition-colors"
                    >
                      {reply}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="p-4 border-t border-slate-200">
            <div className="flex items-center space-x-2">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Type your message..."
                className="flex-1 px-4 py-2 border border-slate-300 rounded-full focus:ring-2 focus:ring-slate-900 focus:border-transparent text-slate-900 text-sm"
              />
              <button
                onClick={() => handleSend()}
                disabled={!inputText.trim() || loading}
                className="bg-slate-900 text-white p-2 rounded-full hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="Send message"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
