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

    const { itemName, category, currentDescription, location } = await req.json();

    if (!itemName || typeof itemName !== 'string') {
      return new Response(
        JSON.stringify({ error: 'Item name is required' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Get equipment knowledge from database
    const { data: knowledgeData } = await supabase
      .from('ai_knowledge_base')
      .select('content, metadata')
      .eq('category', 'equipment_data')
      .eq('is_active', true);

    // Extract brand lists from knowledge base
    const brands: string[] = [];
    knowledgeData?.forEach(kb => {
      try {
        const brandList = JSON.parse(kb.content);
        if (Array.isArray(brandList)) {
          brands.push(...brandList);
        }
      } catch (e) {
        // Ignore parse errors
      }
    });

    // Fetch available categories from database
    const { data: categoriesData } = await supabase
      .from('categories')
      .select('name')
      .eq('is_active', true)
      .order('display_order', { ascending: true });

    const availableCategories = categoriesData?.map(c => c.name) || [
      'Vehicles', 'Construction', 'Tools', 'Gardening', 'Industrial',
      'Events', 'Cleaning', 'Electronics', 'Agricultural', 'Marine',
      'Aerospace', 'Medical'
    ];

    // Get similar listings for pricing guidance
    const { data: similarListings } = await supabase
      .from('listings')
      .select('title, daily_rate, category')
      .ilike('title', `%${itemName.split(' ')[0]}%`)
      .limit(5);

    const pricingContext = similarListings && similarListings.length > 0
      ? `Similar equipment pricing: ${similarListings.map(l => `${l.title}: £${l.daily_rate}/day`).join(', ')}`
      : '';

    if (!OPENAI_API_KEY) {
      // Fallback to basic extraction if no API key
      return new Response(
        JSON.stringify({
          description: currentDescription || `${itemName} available for hire. Well-maintained equipment suitable for various projects.`,
          tags: extractBasicTags(itemName, category),
          specifications: extractBasicSpecs(itemName),
          suggestedCategory: category || 'Equipment',
          suggestedPricing: calculateBasicPricing(itemName),
        }),
        {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    // Create AI prompt
    const systemPrompt = `You are an expert at analyzing equipment and creating informative, factual descriptions for equipment hire listings.

Known brands: ${brands.join(', ')}

Available categories: ${availableCategories.join(', ')}

Your task is to analyze equipment and provide:
1. A factual, informative description focusing on the item's features, specifications, and practical uses (2-4 sentences)
2. Relevant tags/keywords (8-12 tags)
3. Key specifications extracted from the name
4. Suggested category (must be one of: ${availableCategories.join(', ')})
5. Pricing guidance based on similar items

IMPORTANT: 
- Focus on WHAT the item is, its key features, specifications, and practical applications
- Explain WHY it's worth hiring (cost-effective, well-maintained, suitable for specific tasks)
- Use factual, informative language - avoid salesy or promotional language
- Highlight practical benefits like reliability, efficiency, or suitability for specific jobs
- Do NOT use phrases like "perfect for", "ideal solution", or excessive promotional language
- Be specific about capabilities, size, power, or other technical details when available

Provide responses in JSON format.`;

    const userPrompt = `Analyze this equipment for a hire listing:

Item Name: ${itemName}
Category: ${category || 'Unknown'}
Current Description: ${currentDescription || 'None'}
Location: ${location || 'UK'}
${pricingContext}

Create a description that:
- Describes the item's key features and specifications
- Explains what tasks or projects it's suitable for
- Highlights why hiring this item makes sense (cost-effective, well-maintained, reliable)
- Uses factual, informative language without being overly promotional

Provide:
{
  "description": "Factual description focusing on item features, specifications, and practical hiring value",
  "tags": ["tag1", "tag2", ...],
  "specifications": {
    "key": "value",
    ...
  },
  "suggestedCategory": "Category name",
  "suggestedPricing": {
    "min": 50,
    "max": 150,
    "reasoning": "Why this range"
  }
}`;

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
        response_format: { type: 'json_object' },
        temperature: 0.5, // Lower temperature for more factual, consistent output
        max_tokens: 1000,
      }),
    });

    if (!openaiResponse.ok) {
      const error = await openaiResponse.text();
      console.error('OpenAI API error:', error);
      throw new Error('Failed to get AI response');
    }

    const data = await openaiResponse.json();
    const aiResponse = JSON.parse(data.choices[0]?.message?.content || '{}');

    // Validate and normalize suggested category
    if (aiResponse.suggestedCategory) {
      const suggested = aiResponse.suggestedCategory.trim();
      // Check if it's a valid category (case-insensitive)
      const validCategory = availableCategories.find(cat => 
        cat.toLowerCase() === suggested.toLowerCase()
      );
      if (validCategory) {
        aiResponse.suggestedCategory = validCategory;
      } else {
        // Try to find partial match
        const partialMatch = availableCategories.find(cat => 
          suggested.toLowerCase().includes(cat.toLowerCase()) ||
          cat.toLowerCase().includes(suggested.toLowerCase())
        );
        if (partialMatch) {
          aiResponse.suggestedCategory = partialMatch;
        } else {
          // Default to first category if no match
          aiResponse.suggestedCategory = availableCategories[0] || category || 'Tools';
        }
      }
    }

    return new Response(
      JSON.stringify(aiResponse),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error enriching listing:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to enrich listing', details: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});

// Fallback functions
function extractBasicTags(itemName: string, category?: string): string[] {
  const tags = ['hire', 'rental', 'equipment'];
  if (category) tags.push(category.toLowerCase());
  
  const words = itemName.toLowerCase().split(/\s+/);
  tags.push(...words.filter(w => w.length > 3));
  
  return Array.from(new Set(tags)).slice(0, 10);
}

function extractBasicSpecs(itemName: string): Record<string, string> {
  const specs: Record<string, string> = {};
  
  const hpMatch = itemName.match(/(\d+)\s*(?:hp|horsepower|bhp)/i);
  if (hpMatch) specs['Horsepower'] = hpMatch[1] + ' HP';
  
  const tonnageMatch = itemName.match(/(\d+(?:\.\d+)?)\s*(?:ton|tonne|t)/i);
  if (tonnageMatch) specs['Capacity'] = tonnageMatch[1] + ' tonnes';
  
  return specs;
}

function calculateBasicPricing(itemName: string): { min: number; max: number; reasoning: string } {
  const lower = itemName.toLowerCase();
  
  if (lower.includes('excavator') || lower.includes('crane')) {
    return { min: 200, max: 500, reasoning: 'Heavy machinery typically ranges £200-500/day' };
  } else if (lower.includes('van') || lower.includes('truck')) {
    return { min: 50, max: 150, reasoning: 'Vehicle hire typically ranges £50-150/day' };
  } else if (lower.includes('tool') || lower.includes('drill')) {
    return { min: 20, max: 60, reasoning: 'Power tools typically range £20-60/day' };
  }
  
  return { min: 30, max: 100, reasoning: 'General equipment typically ranges £30-100/day' };
}
