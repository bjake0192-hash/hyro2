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
    const { data: knowledgeBase } = await supabase
      .from('ai_knowledge_base')
      .select('category, topic, content')
      .eq('language', language)
      .eq('is_active', true)
      .order('priority', { ascending: false })
      .limit(20);

    // Build context from knowledge base
    const context = knowledgeBase?.map(kb => 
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

    // Call OpenAI API
    if (!OPENAI_API_KEY) {
      // Fallback to simple response if no API key - provide basic knowledge base answers
      const fallbackResponses: Record<string, string> = {
        'id': 'Maaf, saya sedang tidak tersedia untuk percakapan lengkap. Namun, Anda dapat menghubungi dukungan kami di support@hyro.com atau telepon 0800-HYRO-HELP untuk bantuan. Kami tersedia Senin-Jumat, 9 pagi-6 sore GMT.',
        'de': 'Entschuldigung, ich bin derzeit nicht für vollständige Gespräche verfügbar. Sie können jedoch unseren Support unter support@hyro.com kontaktieren oder 0800-HYRO-HELP anrufen. Wir sind Montag-Freitag, 9-18 Uhr GMT verfügbar.',
        'fr': 'Désolé, je ne suis actuellement pas disponible pour des conversations complètes. Cependant, vous pouvez contacter notre support à support@hyro.com ou appeler le 0800-HYRO-HELP. Nous sommes disponibles du lundi au vendredi, 9h-18h GMT.',
        'es': 'Lo siento, actualmente no estoy disponible para conversaciones completas. Sin embargo, puede contactar a nuestro soporte en support@hyro.com o llamar al 0800-HYRO-HELP. Estamos disponibles de lunes a viernes, 9am-6pm GMT.',
        'it': 'Mi dispiace, al momento non sono disponibile per conversazioni complete. Tuttavia, puoi contattare il nostro supporto a support@hyro.com o chiamare 0800-HYRO-HELP. Siamo disponibili dal lunedì al venerdì, 9-18 GMT.',
        'nl': 'Sorry, ik ben momenteel niet beschikbaar voor volledige gesprekken. U kunt echter contact opnemen met onze ondersteuning op support@hyro.com of bel 0800-HYRO-HELP. We zijn beschikbaar maandag-vrijdag, 9-18 uur GMT.',
        'en': 'Sorry, I\'m currently unavailable for full conversations. However, you can contact our support at support@hyro.com or call 0800-HYRO-HELP. We\'re available Monday-Friday, 9am-6pm GMT.',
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

    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: message },
        ],
        temperature: 0.7,
        max_tokens: 500,
      }),
    });

    if (!openaiResponse.ok) {
      const errorText = await openaiResponse.text();
      let errorData;
      try {
        errorData = JSON.parse(errorText);
      } catch {
        errorData = { error: errorText };
      }
      console.error('OpenAI API error:', {
        status: openaiResponse.status,
        statusText: openaiResponse.statusText,
        error: errorData
      });
      
      // Provide fallback response instead of throwing error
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