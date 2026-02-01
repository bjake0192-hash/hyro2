import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  let requestLanguage = 'en';
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const requestData = await req.json();
    const { message, conversationId, language = 'en' } = requestData;
    requestLanguage = language;

    if (!message || typeof message !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Message is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Get the authenticated user if available
    const authHeader = req.headers.get('Authorization');
    let userId = null;
    if (authHeader) {
      const { data: { user } } = await supabase.auth.getUser(authHeader.replace('Bearer ', ''));
      userId = user?.id || null;
    }

    // Fetch knowledge base relevant to the query
    // Search for keywords in the message to get more relevant context
    const keywords = message.toLowerCase().split(' ').filter(w => w.length > 3);
    let kbQuery = supabase
      .from('ai_knowledge_base')
      .select('category, topic, content')
      .eq('language', language)
      .eq('is_active', true);
    
    // If we have keywords, try to find matching topics
    if (keywords.length > 0) {
      const filterStr = keywords.map(k => `topic.ilike.%${k}%`).join(',');
      // This is a bit complex for a single query, let's just fetch by language and priority
      // but maybe increase the limit or filter by category if mentioned
    }

    const { data: knowledgeBase } = await kbQuery
      .order('priority', { ascending: false })
      .limit(30);

    // Build context from knowledge base
    const context = knowledgeBase?.map((kb: any) => 
      `Topic: ${kb.topic}\nCategory: ${kb.category}\nContent: ${kb.content}`
    ).join('\n\n') || '';

    // Create system prompt with language-specific instructions
    const languageNames: Record<string, string> = {
      'en': 'English',
      'de': 'German (Deutsch)',
      'fr': 'French (Français)',
      'es': 'Spanish (Español)',
      'it': 'Italian (Italiano)',
      'nl': 'Dutch (Nederlands)',
      'id': 'Indonesian (Bahasa Indonesia)',
    };

    const systemPrompt = `You are a helpful AI assistant for Hyro, a professional equipment hire marketplace.

Your role is to help users with:
- Understanding how the platform works
- Finding and booking equipment
- Listing their own equipment
- Payment and pricing information
- Regional information (available in 12 countries: UK, US, Ireland, Germany, Austria, Switzerland, France, Belgium, Netherlands, Spain, Italy, and Indonesia)
- General support questions

You have the ability to learn and remember details provided by the user during this conversation. Use the conversation history to provide context-aware responses and remember user preferences or previously discussed items.

Be friendly, concise, and helpful. Use the knowledge base below to answer questions accurately.

Knowledge Base:
${context}

If you don't know something specific, direct users to contact support at support@hyro.com or call 0800-HYRO-HELP.

Respond in ${languageNames[language] || 'English'}.`;

    // Save user message to conversation history
    if (conversationId) {
      await supabase.from('ai_conversation_history').insert({
        user_id: userId,
        conversation_id: conversationId,
        role: 'user',
        message: message,
      });
    }

    // Fetch recent conversation history for context
    let conversationHistory: any[] = [];
    if (conversationId) {
      const { data: history } = await supabase
        .from('ai_conversation_history')
        .select('role, message')
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true })
        .limit(10);
      conversationHistory = history || [];
    }

    // Helper for KB-based fallback
    const getKBFallback = async (userMessage: string, lang: string) => {
      const userMessageLower = userMessage.toLowerCase();
      const { data: allKnowledge } = await supabase
        .from('ai_knowledge_base')
        .select('topic, content, category')
        .eq('language', lang)
        .eq('is_active', true);

      // Better matching: count keyword overlaps
      const words = userMessageLower.split(/\s+/).filter(w => w.length > 3);
      
      let bestMatch = null;
      let highestScore = 0;

      if (allKnowledge) {
        for (const kb of allKnowledge) {
          let score = 0;
          const topicLower = kb.topic.toLowerCase();
          const categoryLower = kb.category.toLowerCase();
          
          // Exact matches are best
          if (userMessageLower.includes(topicLower)) score += 10;
          if (userMessageLower.includes(categoryLower)) score += 5;
          
          // Word overlaps
          for (const word of words) {
            if (topicLower.includes(word)) score += 3;
            if (kb.content.toLowerCase().includes(word)) score += 1;
          }
          
          if (score > highestScore) {
            highestScore = score;
            bestMatch = kb;
          }
        }
      }

      if (bestMatch && highestScore > 2) {
        return bestMatch.content;
      }
      return null;
    };

    // Call OpenAI API
    if (!OPENAI_API_KEY) {
      const kbAnswer = await getKBFallback(message, language);
      
      if (kbAnswer) {
        // Save to history even in fallback
        if (conversationId) {
          await supabase.from('ai_conversation_history').insert({
            user_id: userId,
            conversation_id: conversationId,
            role: 'assistant',
            message: kbAnswer,
          });
        }

        return new Response(
          JSON.stringify({ response: kbAnswer }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }
      
      // If no match in KB, check if we've answered something similar in history
      const previousAnswer = conversationHistory.find((h: any) => 
        h.role === 'assistant' && h.message.toLowerCase().includes(message.toLowerCase())
      );

      if (previousAnswer) {
        return new Response(
          JSON.stringify({ response: `As I mentioned before: ${previousAnswer.message}` }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      // If no specific match, provide a more helpful general fallback
      const fallbackResponses: Record<string, string> = {
        'id': 'Maaf, saya sedang tidak tersedia untuk percakapan lengkap saat ini. Anda dapat menanyakan tentang "pemesanan", "daftar", atau "kontak". Anda juga dapat menghubungi dukungan di support@hyro.com.',
        'de': 'Entschuldigung, ich bin derzeit nicht für vollständige Gespräche verfügbar. Sie können nach "Buchung", "Listing" oder "Kontakt" fragen. Alternativ kontaktieren Sie uns unter support@hyro.com.',
        'fr': 'Désolé, je ne suis pas disponible pour des conversations complètes pour le moment. Vous pouvez poser des questions sur la "réservation", les "annonces" ou le "contact". Ou contactez support@hyro.com.',
        'es': 'Lo siento, no estoy disponible para conversaciones completas en este momento. Puede preguntar sobre "reservas", "anuncios" o "contacto". O contacte a support@hyro.com.',
        'it': 'Mi dispiace, al momento non sono disponibile per conversazioni complete. Puoi chiedere di "prenotazioni", "annunci" o "contatti". Oppure contatta support@hyro.com.',
        'nl': 'Sorry, ik ben momenteel niet beschikbaar voor volledige gesprekken. U kunt vragen naar "boeken", "vermeldingen" of "contact". Of neem contact op via support@hyro.com.',
        'en': 'I\'m currently in a simplified mode. You can ask about "booking", "listings", or "contact". For complex issues, please email support@hyro.com or call 0800-HYRO-HELP.',
      };

      const fallbackResponse = fallbackResponses[language] || fallbackResponses['en'];

      if (conversationId) {
        await supabase.from('ai_conversation_history').insert({
          user_id: userId,
          conversation_id: conversationId,
          role: 'assistant',
          message: fallbackResponse,
        });
      }

      return new Response(
        JSON.stringify({ response: fallbackResponse }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Build OpenAI messages including history
    const messages = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory.map((h: any) => ({ role: h.role === 'assistant' ? 'assistant' : 'user', content: h.message })),
      { role: 'user', content: message }
    ];

    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: messages,
        temperature: 0.7,
        max_tokens: 500,
      }),
    });

    if (!openaiResponse.ok) {
      const errorText = await openaiResponse.text();
      console.error('OpenAI API error:', openaiResponse.status, errorText);
      
      // Try KB fallback if OpenAI fails
      const kbAnswer = await getKBFallback(message, language);
      if (kbAnswer) {
        if (conversationId) {
          await supabase.from('ai_conversation_history').insert({
            user_id: userId,
            conversation_id: conversationId,
            role: 'assistant',
            message: kbAnswer,
          });
        }

        return new Response(
          JSON.stringify({ response: kbAnswer }),
          {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          }
        );
      }

      const fallbackResponses: Record<string, string> = {
        'id': 'Maaf, layanan AI sedang mengalami masalah. Silakan coba lagi nanti atau hubungi dukungan di support@hyro.com.',
        'de': 'Entschuldigung, der AI-Service hat Probleme. Bitte versuchen Sie es später erneut oder kontaktieren Sie den Support unter support@hyro.com.',
        'fr': 'Désolé, le service IA rencontre des problèmes. Veuillez réessayer plus tard ou contacter le support à support@hyro.com.',
        'es': 'Lo siento, el servicio de IA está teniendo problemas. Por favor, intente más tarde o contacte al soporte en support@hyro.com.',
        'it': 'Mi dispiace, il servizio IA sta riscontrando problemi. Si prega di riprovare più tardi o contattare il supporto a support@hyro.com.',
        'nl': 'Sorry, de AI-service heeft problemen. Probeer het later opnieuw of neem contact op met ondersteuning op support@hyro.com.',
        'en': 'Sorry, the AI service is experiencing issues. Please try again later or contact support at support@hyro.com.',
      };

      const fallbackResponse = fallbackResponses[language] || fallbackResponses['en'];
      
      return new Response(
        JSON.stringify({ response: fallbackResponse }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const data = await openaiResponse.json();
    const aiMessage = data.choices[0]?.message?.content || 'I apologize, but I couldn\'t generate a response.';

    // Save AI response to conversation history
    if (conversationId) {
      await supabase.from('ai_conversation_history').insert({
        user_id: userId,
        conversation_id: conversationId,
        role: 'assistant',
        message: aiMessage,
      });
    }

    return new Response(
      JSON.stringify({ response: aiMessage }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('Error in AI chatbot:', error);
    
    // Provide user-friendly error response instead of technical details
    const errorResponses: Record<string, string> = {
      'id': 'Maaf, terjadi kesalahan saat memproses pesan Anda. Silakan coba lagi atau hubungi dukungan di support@hyro.com.',
      'de': 'Entschuldigung, beim Verarbeiten Ihrer Nachricht ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder kontaktieren Sie den Support unter support@hyro.com.',
      'fr': 'Désolé, une erreur s\'est produite lors du traitement de votre message. Veuillez réessayer ou contacter le support à support@hyro.com.',
      'es': 'Lo siento, ocurrió un error al procesar su mensaje. Por favor, intente de nuevo o contacte al soporte en support@hyro.com.',
      'it': 'Mi dispiace, si è verificato un errore durante l\'elaborazione del messaggio. Si prega di riprovare o contattare il supporto a support@hyro.com.',
      'nl': 'Sorry, er is een fout opgetreden bij het verwerken van uw bericht. Probeer het opnieuw of neem contact op met ondersteuning op support@hyro.com.',
      'en': 'Sorry, an error occurred while processing your message. Please try again or contact support at support@hyro.com.',
    };

    const errorResponse = errorResponses[requestLanguage] || errorResponses['en'];
    
    return new Response(
      JSON.stringify({ response: errorResponse }),
      {
        status: 200, // Return 200 so frontend doesn't show error state
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});