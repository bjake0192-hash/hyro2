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

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { title, description, tags } = await req.json();

    if (!title || typeof title !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Title is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Fetch available categories from database
    const { data: categoriesData, error: categoriesError } = await supabase
      .from('categories')
      .select('name')
      .eq('is_active', true)
      .order('display_order', { ascending: true });

    if (categoriesError || !categoriesData || categoriesData.length === 0) {
      // Fallback to default categories if database fetch fails
      const defaultCategories = [
        'Vehicles', 'Construction', 'Tools', 'Gardening', 'Industrial',
        'Events', 'Cleaning', 'Electronics', 'Agricultural', 'Marine',
        'Aerospace', 'Medical'
      ];
      return new Response(
        JSON.stringify({ category: assignCategoryFallback(title, description, defaultCategories) }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const availableCategories = categoriesData.map(c => c.name);

    // If no OpenAI API key, use fallback logic
    if (!OPENAI_API_KEY) {
      return new Response(
        JSON.stringify({ category: assignCategoryFallback(title, description || '', availableCategories) }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Use AI to assign category
    const systemPrompt = `You are a category classification expert for an equipment and vehicle hire platform.
Your task is to analyze listing information and assign the most appropriate category from the available options.

Available categories: ${availableCategories.join(', ')}

Rules:
- Choose the SINGLE most appropriate category
- Return ONLY the category name, nothing else
- If unsure, choose the most general category that fits
- Consider the primary use case of the item`;

    const userPrompt = `Analyze this listing and assign the best category:

Title: ${title}
Description: ${description || 'No description provided'}
Tags: ${tags ? tags.join(', ') : 'None'}

Available categories: ${availableCategories.join(', ')}

Return ONLY the category name that best fits this listing.`;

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
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.3, // Lower temperature for more consistent category assignment
        max_tokens: 50,
      }),
    });

    if (!openaiResponse.ok) {
      // Fallback if AI fails
      return new Response(
        JSON.stringify({ category: assignCategoryFallback(title, description || '', availableCategories) }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const data = await openaiResponse.json();
    const aiCategory = data.choices[0]?.message?.content?.trim() || '';

    // Validate AI response is a valid category
    const normalizedCategory = normalizeCategory(aiCategory, availableCategories);
    
    return new Response(
      JSON.stringify({ category: normalizedCategory }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error assigning category:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to assign category', details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

// Fallback category assignment using keyword matching
function assignCategoryFallback(title: string, description: string, availableCategories: string[]): string {
  const text = `${title} ${description}`.toLowerCase();
  
  // Define keyword mappings
  const categoryKeywords: Record<string, string[]> = {
    'Vehicles': ['car', 'van', 'truck', 'vehicle', 'automobile', 'motor', 'suv', 'pickup', 'lorry', 'bus', 'motorcycle', 'bike', 'scooter'],
    'Construction': ['excavator', 'crane', 'bulldozer', 'loader', 'construction', 'concrete', 'mixer', 'scaffold', 'digger', 'dumper'],
    'Tools': ['drill', 'saw', 'tool', 'wrench', 'hammer', 'screwdriver', 'grinder', 'sander', 'nail gun'],
    'Gardening': ['mower', 'lawn', 'garden', 'hedge', 'trimmer', 'chainsaw', 'tiller', 'cultivator', 'pruner'],
    'Industrial': ['forklift', 'pallet', 'industrial', 'warehouse', 'factory', 'machinery', 'production'],
    'Events': ['tent', 'marquee', 'event', 'party', 'stage', 'sound', 'lighting', 'catering'],
    'Cleaning': ['vacuum', 'cleaner', 'pressure', 'washer', 'steam', 'carpet', 'floor'],
    'Electronics': ['camera', 'projector', 'sound', 'audio', 'video', 'computer', 'laptop', 'tablet', 'drone'],
    'Agricultural': ['tractor', 'harvester', 'plow', 'agricultural', 'farm', 'crop', 'livestock'],
    'Marine': ['boat', 'yacht', 'marine', 'watercraft', 'sailboat', 'kayak', 'canoe'],
    'Aerospace': ['aircraft', 'helicopter', 'drone', 'aviation', 'aerospace', 'plane'],
    'Medical': ['medical', 'hospital', 'wheelchair', 'stretcher', 'medical equipment'],
  };

  // Score each category based on keyword matches
  const scores: Record<string, number> = {};
  availableCategories.forEach(cat => {
    scores[cat] = 0;
    const keywords = categoryKeywords[cat] || [];
    keywords.forEach(keyword => {
      if (text.includes(keyword)) {
        scores[cat] += 1;
      }
    });
  });

  // Find category with highest score
  const bestCategory = Object.entries(scores).reduce((a, b) => 
    scores[a[0]] > scores[b[0]] ? a : b
  )[0];

  // If no matches, default to first category or 'Tools'
  return scores[bestCategory] > 0 ? bestCategory : (availableCategories[0] || 'Tools');
}

// Normalize AI response to match available categories
function normalizeCategory(aiResponse: string, availableCategories: string[]): string {
  // Remove quotes and extra whitespace
  const cleaned = aiResponse.replace(/['"]/g, '').trim();
  
  // Exact match
  if (availableCategories.includes(cleaned)) {
    return cleaned;
  }
  
  // Case-insensitive match
  const lowerMatch = availableCategories.find(cat => 
    cat.toLowerCase() === cleaned.toLowerCase()
  );
  if (lowerMatch) {
    return lowerMatch;
  }
  
  // Partial match
  const partialMatch = availableCategories.find(cat => 
    cleaned.toLowerCase().includes(cat.toLowerCase()) ||
    cat.toLowerCase().includes(cleaned.toLowerCase())
  );
  if (partialMatch) {
    return partialMatch;
  }
  
  // Default to first category if no match
  return availableCategories[0] || 'Tools';
}

