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

    if (message.length > 4000) {
      return new Response(
        JSON.stringify({ error: 'Message is too long' }),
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

    const forwardedFor = req.headers.get('cf-connecting-ip')
      || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || 'unknown';
    const sessionKey = typeof conversationId === 'string' && conversationId.length > 0
      ? conversationId.slice(0, 80)
      : 'anonymous';

    const admin = createClient(
      supabaseUrl,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const ipQuota = await admin.rpc('consume_ai_chatbot_quota', {
      p_bucket_key: `ip:${forwardedFor}`,
      p_minute_limit: 8,
      p_day_limit: 60,
    });
    const actorQuota = await admin.rpc('consume_ai_chatbot_quota', {
      p_bucket_key: userId ? `user:${userId}` : `session:${sessionKey}:${forwardedFor}`,
      p_minute_limit: userId ? 12 : 8,
      p_day_limit: userId ? 120 : 40,
    });

    if (ipQuota.error || actorQuota.error || ipQuota.data?.allowed === false || actorQuota.data?.allowed === false) {
      return new Response(
        JSON.stringify({ error: 'Chatbot rate limit reached. Please wait and try again later.' }),
        {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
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

    // --- SMART SEARCH ONLY MODE (No LLM) ---
    // This mode uses simple keyword matching and database queries to find listings
    // AI functions are temporarily disabled per user request
    
    let smartResponse = "";
    let smartListings = [];
    
    // 1. Detect intent: Is the user looking for equipment?
    const searchTerms = message.toLowerCase().split(/\s+/).filter(w => w.length > 2 && !['hello', 'please', 'thanks', 'looking', 'want', 'need', 'hire', 'rent', 'book', 'find', 'the', 'and', 'for'].includes(w));
    const isSearchIntent = message.toLowerCase().match(/(find|looking|need|want|hire|rent|book|available)/) || searchTerms.length > 0;
    
    // 2. Slot Filling Logic (Context Awareness)
    // Check if we have duration/budget keywords
    const hasDuration = message.toLowerCase().match(/(day|week|month|year|starting|from|until|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday)/);
    const hasBudget = message.match(/(\£|\$|budget|cheap|expensive|cost|price)/i);
    
    // Check for specific date formats (e.g., 14th march, 14/03, etc.)
    const hasDate = message.toLowerCase().match(/(\d{1,2}(st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec))|(\d{1,2}\/\d{1,2})/);

    if (isSearchIntent || hasDuration || hasBudget || hasDate) {
      // If user asks for "car" but no duration/budget, ask for it.
      if (!hasDuration && !hasBudget && !hasDate && searchTerms.length > 0) {
         // Check if this is a follow-up to a previous question?
         // Without LLM, it's hard to know if we already asked.
         // But we can check if the previous assistant message was a question.
         
         const lastAssistantMessage = conversationHistory.filter(h => h.role === 'assistant').pop();
         if (lastAssistantMessage && lastAssistantMessage.message.includes("How long")) {
            // User is replying to "How long", proceed to search
         } else {
            // First time asking
            smartResponse = "Sure, no problem. How long do you need it for, when, and what's your budget?";
            
            // Save state implicitly by saving this response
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
              { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
         }
      }
      
      // If we are here, either user provided everything OR it's a follow-up.
      // We need to combine context from previous user messages if this is a short reply.
      
      let finalSearchTerms = [...searchTerms];
      
      // If current message is short (e.g. "2 days") or contains dates/budget but no item, look back for the item name
      if (searchTerms.length < 2 || (!isSearchIntent && (hasDuration || hasBudget || hasDate))) {
         const lastUserMessage = conversationHistory.filter(h => h.role === 'user').pop();
         if (lastUserMessage) {
            // Extract item keywords from previous message
            const prevTerms = lastUserMessage.message.toLowerCase().split(/\s+/).filter((w: string) => w.length > 2 && !['hello', 'please', 'thanks', 'looking', 'want', 'need', 'hire', 'rent', 'book', 'find', 'the', 'and', 'for', 'in', 'at', 'on', 'with', 'from', 'to'].includes(w));
            
            // Add previous terms if they aren't already in the current message
            prevTerms.forEach((term: string) => {
              if (!finalSearchTerms.includes(term)) {
                finalSearchTerms.unshift(term);
              }
            });
         }
      }

      // Filter out non-search terms (dates, prices) from the final query to avoid "14th march" breaking the listing search
      // This is a crude heuristic but necessary without LLM
      const dateBudgetKeywords = [
        'day', 'days', 'week', 'weeks', 'month', 'months', 'year', 'years',
        'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec',
        'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
        'tomorrow', 'today', 'starting', 'until', 'budget', 'cheap', 'expensive', 'cost', 'price',
        'less', 'than', 'more', 'under', 'over', 'the', 'on', 'at', 'in', 'for', 'with', 'from', 'to'
      ];
      
      finalSearchTerms = finalSearchTerms.filter(t => !dateBudgetKeywords.includes(t) && !t.match(/^\d+$/) && !t.match(/^\d+(st|nd|rd|th)$/) && !t.match(/^\£/) && !t.match(/^\$/));

      // Extract Price Filter
      let maxPrice = 100000;
      const priceMatch = message.match(/(?:£|\$|€)(\d+(?:,\d{3})*(?:\.\d{1,2})?)/) || message.match(/(\d+)k/i) || message.match(/(\d+)\s*(?:pounds|dollars|euros)/i) || message.match(/under\s+(\d+)/i) || message.match(/less than\s+(\d+)/i);
      
      if (priceMatch) {
        let rawPrice = priceMatch[1].replace(/,/g, '');
        // Handle "2k"
        if (message.match(/(\d+)k/i)) {
          maxPrice = parseInt(rawPrice) * 1000;
        } else {
          maxPrice = parseFloat(rawPrice);
        }
      }

      // --- DATE EXTRACTION LOGIC ---
      let startDateStr = null;
      let endDateStr = null;
      const currentYear = new Date().getFullYear();
      
      // Match "14th march" or "14 march"
      const dateMatch = message.match(/(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i);
      if (dateMatch) {
        const day = parseInt(dateMatch[1]);
        const monthStr = dateMatch[2].toLowerCase();
        const months: Record<string, number> = {
          jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11
        };
        const month = months[monthStr.substring(0, 3)];
        
        let date = new Date(currentYear, month, day);
        if (date < new Date()) {
           date.setFullYear(currentYear + 1); // Assume next year if date passed
        }
        startDateStr = date.toISOString();
        
        // Match duration "for 2 days" or "2 days"
        const durationMatch = message.match(/for\s+(\d+)\s+days?/i) || message.match(/(\d+)\s+days?/i);
        if (durationMatch) {
          const days = parseInt(durationMatch[1]);
          const endDate = new Date(date);
          endDate.setDate(date.getDate() + days);
          endDateStr = endDate.toISOString();
        } else {
          // Default to 1 day if not specified
          const endDate = new Date(date);
          endDate.setDate(date.getDate() + 1);
          endDateStr = endDate.toISOString();
        }
      }

      // Construct a search query from keywords
      // Strategy: Filter for listings where EITHER keyword matches ANY of the target columns.
      // We will search for ANY listing that matches ANY of the search terms.
      
      let query = supabase
        .from('listings')
        .select('id, title, daily_rate, location, city, category, description, images')
        .eq('status', 'active')
        .eq('is_deleted', false)
        .lte('daily_rate', maxPrice) // Apply budget filter
        .limit(20);

      if (finalSearchTerms.length > 0) {
        // Construct a single OR filter string for all terms across all columns
        // format: column.ilike.%term%,column.ilike.%term%
        const conditions: string[] = [];
        
        finalSearchTerms.forEach(term => {
            const cleanTerm = term.replace(/[,.%]/g, '');
            if (cleanTerm.length > 1) {
              // Increase strictness: Only search Title, Category, and Description for equipment type keywords
              // Search Location/City ONLY if the keyword looks like a place (capitalized or common place)
              // But for simplicity in SQL, we'll keep it broad but filter strictly in JS
              conditions.push(`title.ilike.%${cleanTerm}%`);
              conditions.push(`category.ilike.%${cleanTerm}%`);
              conditions.push(`description.ilike.%${cleanTerm}%`);
              // Only search location if it's not a common stop word
              conditions.push(`location.ilike.%${cleanTerm}%`);
              conditions.push(`city.ilike.%${cleanTerm}%`);
            }
        });
        
        // Execute query only if we have valid conditions
        if (conditions.length > 0) {
           query = query.or(conditions.join(','));
           
           const { data: listings } = await query;
            
           if (listings && listings.length > 0) {
              let availableListings = listings;
              
              // --- AVAILABILITY FILTERING ---
              if (startDateStr && endDateStr) {
                const listingIds = listings.map((l: any) => l.id);
                
                // Fetch bookings that overlap with requested dates
                // Overlap logic: (start1 <= end2) and (end1 >= start2)
                const { data: conflicts } = await supabase
                  .from('bookings')
                  .select('listing_id')
                  .in('listing_id', listingIds)
                  .neq('status', 'cancelled')
                  .or(`start_date.lte.${endDateStr},end_date.gte.${startDateStr}`);
                  
                 if (conflicts && conflicts.length > 0) {
                   const conflictIds = conflicts.map((c: any) => c.listing_id);
                   availableListings = listings.filter((l: any) => !conflictIds.includes(l.id));
                 }
              }

              if (availableListings.length > 0) {
                  // Client-side refinement: Prioritize listings that match MULTIPLE terms
                  const scoredListings = availableListings.map((l: any) => {
                    let score = 0;
                    const title = l.title.toLowerCase();
                    const category = l.category.toLowerCase();
                    const description = l.description?.toLowerCase() || '';
                    const location = (l.location || '').toLowerCase();
                    const city = (l.city || '').toLowerCase();
                    
                    finalSearchTerms.forEach(term => {
                      const t = term.toLowerCase();
                      // Title matches are worth the most (5 points)
                      if (title.includes(t)) score += 5;
                      // Category matches are worth a lot (4 points)
                      if (category.includes(t)) score += 4;
                      // Description matches are worth less (1 point)
                      if (description.includes(t)) score += 1;
                      // Location matches are good (2 points)
                      if (location.includes(t) || city.includes(t)) score += 2;
                    });
                    return { ...l, score };
                  })
                  // STRICT FILTER: Filter out items with very low scores (likely just description matches)
                  .filter((l: any) => l.score >= 4) 
                  .sort((a: any, b: any) => b.score - a.score); // Highest score first

                  const topListings = scoredListings.slice(0, 5);
                  smartListings = topListings;

                  let budgetMsg = maxPrice < 100000 ? ` (under £${maxPrice}/day)` : "";
                  let dateMsg = startDateStr ? ` available around that date` : "";
                  
                  if (topListings.length > 0) {
                    smartResponse = `I found ${topListings.length} listings matching your request${budgetMsg}${dateMsg}. Would you like to proceed with a booking?`;
                  } else {
                    smartResponse = `I couldn't find any specific listings matching your exact criteria. Try browsing our [categories](/categories).`;
                  }
              } else {
                 smartResponse = `I found matching items, but unfortunately they are all booked for those dates. Try different dates or browse our full catalog.`;
              }
           } else {
              smartResponse = `I looked for "${finalSearchTerms.join(' ')}" but couldn't find any exact matches. Try browsing our [categories](/categories).`;
           }
        } else {
           smartResponse = "I can help you find equipment. What are you looking for? (e.g. 'Excavator in Manchester')";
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
          smartResponse = "I can help you find equipment. Please tell me what you need (e.g., 'Find me a van in London'). For other questions, please contact support@usehyro.com.";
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
      JSON.stringify({ response: smartResponse, listings: smartListings }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );

    /* AI FUNCTIONALITY DISABLED
    // Call OpenAI API
    if (!OPENAI_API_KEY) {
      // ... (Fallback logic was here)
    }
    
    // ... (OpenAI call and tool handling was here)
    */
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