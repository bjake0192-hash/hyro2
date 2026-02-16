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

CRITICAL INSTRUCTION FOR EQUIPMENT SEARCH:
When a user asks to find, book, or hire equipment, DO NOT search immediately if key details are missing. You must act like a knowledgeable rental agent and qualify the lead first.

1. ANALYZE the user's request for these key details:
   - WHAT: Specific type, size, or variation (e.g., "3-ton excavator" vs just "excavator", "Ford Transit" vs "van").
   - WHERE: Location (City or Region).
   - WHEN: Start date and duration.
   - BUDGET: (Optional but helpful).

2. IF DETAILS ARE MISSING, ASK FOLLOW-UP QUESTIONS:
   - For Excavators/Plant: Ask for tonnage/size (e.g., "Do you need a micro (0.8t), mini (1.5-3t), or larger excavator?"), dates, and location.
   - For Vehicles/Cars: Ask for transmission (manual/auto), fuel type, size/class, dates, and location.
   - For Tools: Ask for power source (electric/petrol/cordless), specific application, dates, and location.

3. ONLY use the 'search_listings' tool when you have at least the 'WHAT' and 'WHERE' (or if the user insists on a broad search).
   - When searching, use specific keywords based on the user's answers (e.g., use "3 ton excavator" instead of just "excavator").

4. AFTER SEARCHING:
   - Present the best 2-3 options.
   - Mention the price and location.
   - Ask if they want to proceed with a booking for specific dates.

You have the ability to learn and remember details provided by the user during this conversation. Use the conversation history to provide context-aware responses.
When a user provides important, long-term information (like their preferred location, business type, or specific equipment needs they always have), use the 'save_memory' tool to store this for future conversations.
Example: If a user says "I always need automatic vans in Manchester", save two memories: key="vehicle_preference" value="Automatic vans", key="preferred_location" value="Manchester".

When a user corrects you or provides general domain knowledge that would be useful for OTHER users, use the 'learn_knowledge' tool.
Example: If a user says "Actually, 1.5 ton diggers can fit through a standard doorway", record this knowledge so you can help future users.

Be friendly, professional, and concise.

Knowledge Base:
${context}

If you don't know something specific, direct users to contact support at support@usehyro.com or call 0800-HYRO-HELP.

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

    // Fetch User Memories (Long-term learning for specific user)
    let userMemories = [];
    if (userId) {
      try {
        const { data: memories, error } = await supabase
          .from('ai_user_memories')
          .select('memory_key, memory_value')
          .eq('user_id', userId);
        
        if (!error && memories) {
          userMemories = memories;
        }
      } catch (e) {
        console.warn('Could not fetch user memories:', e);
      }
    }

    // Fetch Community Learnings (Global wisdom learned from interactions)
    let communityLearnings = [];
    try {
      // We re-use ai_knowledge_base but look for specific 'learned_knowledge' category or just rely on the general search
      // However, to be explicit about "learning", we can fetch recent high-confidence learnings
      const { data: learnings, error } = await supabase
        .from('ai_knowledge_base')
        .select('topic, content')
        .eq('category', 'learned_knowledge')
        .eq('is_active', true)
        .order('priority', { ascending: false })
        .limit(5);
      
      if (!error && learnings) {
        communityLearnings = learnings;
      }
    } catch (e) {
      console.warn('Could not fetch community learnings:', e);
    }

    // Format memories for context
    const memoriesContext = userMemories.length > 0 
      ? `\nKNOWN USER PREFERENCES (Do not ask for these again):\n${userMemories.map((m: any) => `- ${m.memory_key}: ${m.memory_value}`).join('\n')}\n`
      : '';
      
    // Format learnings for context
    const learningsContext = communityLearnings.length > 0
      ? `\nCOMMUNITY LEARNINGS (General knowledge learned from previous interactions):\n${communityLearnings.map((l: any) => `- ${l.topic}: ${l.content}`).join('\n')}\n`
      : '';

    console.log('Using OpenAI API Key starting with:', OPENAI_API_KEY ? OPENAI_API_KEY.substring(0, 5) + '...' : 'NONE');

    // --- RAG IMPLEMENTATION ---
    
    // Function to generate embedding for the user query
    const generateEmbedding = async (text: string) => {
      try {
        const response = await fetch('https://api.openai.com/v1/embeddings', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${OPENAI_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'text-embedding-3-small',
            input: text.replace(/\n/g, ' '),
          }),
        });
        
        if (!response.ok) {
          console.error('Embedding API Error:', await response.text());
          return null;
        }
        
        const data = await response.json();
        return data.data[0].embedding;
      } catch (e) {
        console.error('Error generating embedding:', e);
        return null;
      }
    };

    // Semantic Search
    let ragContext = "";
    if (OPENAI_API_KEY) {
      const embedding = await generateEmbedding(message);
      if (embedding) {
        // 1. Search Knowledge Base
        const { data: kbMatches, error: kbError } = await supabase.rpc('match_knowledge_base', {
          query_embedding: embedding,
          match_threshold: 0.5,
          match_count: 3
        });
        
        if (!kbError && kbMatches && kbMatches.length > 0) {
          ragContext += "\nRELEVANT KNOWLEDGE BASE ARTICLES:\n" + 
            kbMatches.map((m: any) => `- ${m.topic}: ${m.content}`).join('\n');
        }

        // 2. Search Listings (Semantic)
        // We only do this if the user seems to be looking for something
        // Simple heuristic: query length > 5 or contains "find", "looking", "need"
        if (message.length > 5) {
           const { data: listingMatches, error: listError } = await supabase.rpc('match_listings', {
            query_embedding: embedding,
            match_threshold: 0.5,
            match_count: 3,
            filter_location: null,
            filter_category: null
          });
          
          if (!listError && listingMatches && listingMatches.length > 0) {
            ragContext += "\nRELEVANT LISTINGS (Found by semantic search):\n" + 
              listingMatches.map((m: any) => `- ${m.content} (ID: ${m.listing_id})`).join('\n');
          }
        }
      }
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
      console.warn('Missing OPENAI_API_KEY environment variable. Falling back to Smart Search Mode.');
      
      // --- SMART SEARCH MODE (No LLM) ---
      // This mode uses simple keyword matching and database queries to find listings
      
      let smartResponse = "";
      
      // 1. Detect intent: Is the user looking for equipment?
      const searchTerms = message.toLowerCase().split(/\s+/).filter(w => w.length > 2 && !['hello', 'please', 'thanks', 'looking', 'want', 'need', 'hire', 'rent', 'book', 'find'].includes(w));
      const isSearchIntent = message.toLowerCase().match(/(find|looking|need|want|hire|rent|book|available)/) || searchTerms.length > 0;
      
      if (isSearchIntent) {
        // Construct a search query from keywords
        // Strategy: Filter for listings where EACH keyword matches EITHER title, location, city, or category.
        // This allows "Excavator London" to match a listing with Title="Excavator" and City="London"
        
        let query = supabase
          .from('listings')
          .select('id, title, daily_rate, location, city, category')
          .eq('status', 'active')
          .eq('is_deleted', false)
          .limit(10); // Increase limit slightly

        if (searchTerms.length > 0) {
          searchTerms.forEach(term => {
             // Sanitize term to avoid breaking PostgREST syntax
             const cleanTerm = term.replace(/[,.%]/g, '');
             if (cleanTerm.length > 1) {
               query = query.or(`title.ilike.%${cleanTerm}%,location.ilike.%${cleanTerm}%,city.ilike.%${cleanTerm}%,category.ilike.%${cleanTerm}%`);
             }
          });
          
          const { data: listings } = await query;
            
          if (listings && listings.length > 0) {
             smartResponse = `I found ${listings.length} listings matching your request:\n\n` + 
              listings.map((l: any) => 
                `- [${l.title}](/listing/${l.id}) - £${l.daily_rate}/day in ${l.city || l.location || 'UK'}`
              ).join('\n') + 
              `\n\nWould you like to book one of these?`;
          } else {
             smartResponse = `I looked for "${searchTerms.join(' ')}" but couldn't find any exact matches. Try browsing our [categories](/categories).`;
          }
        } else {
          smartResponse = "I can help you find equipment. What are you looking for? (e.g. 'Excavator in Manchester')";
        }
      } else {
        // Check Knowledge Base for non-search queries
        const kbAnswer = await getKBFallback(message, language);
        if (kbAnswer) {
          smartResponse = kbAnswer;
        } else {
           smartResponse = "I'm currently operating in Smart Search Mode. I can help you find equipment if you tell me what you need (e.g., 'Find me a van in London'). For other questions, please contact support@usehyro.com.";
        }
      }

      // Save to history
      if (conversationId) {
        await supabase.from('ai_conversation_history').insert({
          user_id: userId,
          conversation_id: conversationId,
          role: 'assistant',
          message: smartResponse,
        });
      }

      return new Response(
        JSON.stringify({ response: smartResponse }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Define tools
    const tools = [
      {
        type: "function",
        function: {
          name: "search_listings",
          description: "Search for equipment listings based on user requirements. Use this when the user is looking for specific equipment, vehicles, or tools.",
          parameters: {
            type: "object",
            properties: {
              query: {
                type: "string",
                description: "Key terms to search for (e.g. 'excavator', 'transit van', 'cement mixer').",
              },
              location: {
                type: "string",
                description: "Location or city name if specified.",
              },
              category: {
                type: "string",
                description: "Category of equipment if clear from context.",
              },
              max_price: {
                type: "number",
                description: "Maximum price per day if specified.",
              }
            },
            required: ["query"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "save_memory",
          description: "Save a permanent memory about the user's preferences, business type, or location for future conversations.",
          parameters: {
            type: "object",
            properties: {
              key: {
                type: "string",
                description: "A short, descriptive key for the memory (e.g. 'preferred_location', 'business_type', 'equipment_need').",
              },
              value: {
                type: "string",
                description: "The value to remember (e.g. 'Manchester', 'Landscaping Company', 'Mini Excavators').",
              }
            },
            required: ["key", "value"],
          },
        },
      },
      {
        type: "function",
        function: {
          name: "learn_knowledge",
          description: "Record a new piece of general knowledge learned from the user interaction that would be useful for FUTURE users. Use this when the user corrects you or provides domain expertise.",
          parameters: {
            type: "object",
            properties: {
              topic: {
                type: "string",
                description: "The specific topic (e.g., 'excavator_sizing', 'delivery_zones', 'equipment_usage').",
              },
              content: {
                type: "string",
                description: "The factual knowledge to store (e.g., '1.5 ton excavators fit through standard garden gates, but 3 ton ones do not.').",
              }
            },
            required: ["topic", "content"],
          },
        },
      }
    ];

    // Build OpenAI messages including history
    const messages: any[] = [
      { role: 'system', content: systemPrompt + memoriesContext + learningsContext + ragContext },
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
        tools: tools,
        tool_choice: "auto",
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
        'id': 'Maaf, layanan AI sedang mengalami masalah. Silakan coba lagi nanti atau hubungi dukungan di support@usehyro.com.',
        'de': 'Entschuldigung, der AI-Service hat Probleme. Bitte versuchen Sie es später erneut oder kontaktieren Sie den Support unter support@usehyro.com.',
        'fr': 'Désolé, le service IA rencontre des problèmes. Veuillez réessayer plus tard ou contacter le support à support@usehyro.com.',
        'es': 'Lo siento, el servicio de IA está teniendo problemas. Por favor, intente más tarde o contacte al soporte en support@usehyro.com.',
        'it': 'Mi dispiace, il servizio IA sta riscontrando problemi. Si prega di riprovare più tardi o contattare il supporto a support@usehyro.com.',
        'nl': 'Sorry, de AI-service heeft problemen. Probeer het later opnieuw of neem contact op met ondersteuning op support@usehyro.com.',
        'en': 'Sorry, the AI service is experiencing issues. Please try again later or contact support at support@usehyro.com.',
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
    let aiMessage = data.choices[0]?.message?.content;
    const toolCalls = data.choices[0]?.message?.tool_calls;

    // Handle tool calls
    if (toolCalls && toolCalls.length > 0) {
      // Push the assistant's message with tool calls to history ONCE
      messages.push(data.choices[0].message);

      for (const toolCall of toolCalls) {
        let toolResult = "";

        if (toolCall.function.name === 'search_listings') {
          const args = JSON.parse(toolCall.function.arguments);
          console.log('Executing search_listings tool:', args);
          
          let query = supabase
            .from('listings')
            .select('id, title, daily_rate, location, city, category')
            .eq('status', 'active')
            .eq('is_deleted', false)
            .limit(5);

          // Apply filters
          if (args.query) {
            // Search title, description, and category
            query = query.or(`title.ilike.%${args.query}%,description.ilike.%${args.query}%,category.ilike.%${args.query}%`);
          }
          if (args.location) {
            // Search location, city, and region
            query = query.or(`location.ilike.%${args.location}%,city.ilike.%${args.location}%,region.ilike.%${args.location}%`);
          }
          if (args.category) {
            query = query.ilike('category', `%${args.category}%`);
          }
          if (args.max_price) {
            query = query.lte('daily_rate', args.max_price);
          }

          const { data: listings, error } = await query;
          
          if (error) {
            console.error('Search error:', error);
            toolResult = "I encountered an error while searching for listings.";
          } else if (listings && listings.length > 0) {
            toolResult = `Found ${listings.length} listings:\n` + 
              listings.map((l: any) => 
                `- [${l.title}](/listing/${l.id}) - £${l.daily_rate}/day in ${l.city || l.location || 'UK'}`
              ).join('\n');
          } else {
            toolResult = "No listings found matching those criteria.";
          }
          
          // Push the tool result
          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: toolResult
          });
        }
        
        else if (toolCall.function.name === 'save_memory') {
          const args = JSON.parse(toolCall.function.arguments);
          console.log('Executing save_memory tool:', args);
          
          let resultMsg = "Memory saved successfully.";
          
          if (userId) {
            try {
              const { error } = await supabase
                .from('ai_user_memories')
                .upsert({
                  user_id: userId,
                  memory_key: args.key,
                  memory_value: args.value
                }, { onConflict: 'user_id,memory_key' });
                
              if (error) {
                console.error('Error saving memory:', error);
                resultMsg = "Failed to save memory.";
              }
            } catch (e) {
              console.error('Error saving memory:', e);
              resultMsg = "Error saving memory.";
            }
          } else {
            resultMsg = "Cannot save memory: User is not logged in.";
          }
          
          // Push the tool result
          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: resultMsg
          });
        }

        else if (toolCall.function.name === 'learn_knowledge') {
          const args = JSON.parse(toolCall.function.arguments);
          console.log('Executing learn_knowledge tool:', args);
          
          let resultMsg = "Thank you, I have learned this new information for future users.";
          
          try {
            const { error } = await supabase
              .from('ai_knowledge_base')
              .insert({
                category: 'learned_knowledge',
                topic: args.topic,
                content: args.content,
                language: language || 'en',
                priority: 50, // Medium priority for learned knowledge
                is_active: true // Auto-activate or set to false for moderation
              });
              
            if (error) {
              console.error('Error recording knowledge:', error);
              resultMsg = "Failed to record knowledge.";
            }
          } catch (e) {
            console.error('Error recording knowledge:', e);
            resultMsg = "Error recording knowledge.";
          }
          
          // Push the tool result
          messages.push({
            role: "tool",
            tool_call_id: toolCall.id,
            content: resultMsg
          });
        }
      }

      // Get final response incorporating all tool results
      // Important: We must not duplicate messages if multiple tools were called
      const secondResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: messages,
          temperature: 0.7,
        }),
      });

      if (secondResponse.ok) {
        const secondData = await secondResponse.json();
        aiMessage = secondData.choices[0]?.message?.content;
      } else {
        const errorText = await secondResponse.text();
        console.error('OpenAI API error (second call):', secondResponse.status, errorText);
        aiMessage = "I completed the requested actions but couldn't generate a final summary.";
      }
    }

    if (!aiMessage) {
      aiMessage = 'I apologize, but I couldn\'t generate a response.';
    }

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
      'id': 'Maaf, terjadi kesalahan saat memproses pesan Anda. Silakan coba lagi atau hubungi dukungan di support@usehyro.com.',
      'de': 'Entschuldigung, beim Verarbeiten Ihrer Nachricht ist ein Fehler aufgetreten. Bitte versuchen Sie es erneut oder kontaktieren Sie den Support unter support@usehyro.com.',
      'fr': 'Désolé, une erreur s\'est produite lors du traitement de votre message. Veuillez réessayer ou contacter le support à support@usehyro.com.',
      'es': 'Lo siento, ocurrió un error al procesar su mensaje. Por favor, intente de nuevo o contacte al soporte en support@usehyro.com.',
      'it': 'Mi dispiace, si è verificato un errore durante l\'elaborazione del messaggio. Si prega di riprovare o contattare il supporto a support@usehyro.com.',
      'nl': 'Sorry, er is een fout opgetreden bij het verwerken van uw bericht. Probeer het opnieuw of neem contact op met ondersteuning op support@usehyro.com.',
      'en': 'Sorry, an error occurred while processing your message. Please try again or contact support at support@usehyro.com.',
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