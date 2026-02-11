import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

// Common hashtags by category
const HASHTAG_CATEGORIES: Record<string, string[]> = {
  equipment: ["#equipment", "#construction", "#tools", "#machinery", "#heavyequipment", "#constructionequipment", "#hire", "#rental"],
  vehicles: ["#vehicles", "#vanhire", "#truckhire", "#commercialvehicles", "#fleet", "#transport"],
  careers: ["#hiring", "#careers", "#jobs", "#nowhiring", "#jobopportunity", "#careeropportunity", "#joinourteam", "#workwithus"],
  business: ["#business", "#entrepreneur", "#smallbusiness", "#localbusiness", "#businessgrowth"],
  construction: ["#construction", "#building", "#constructionlife", "#constructionworker", "#builders", "#constructionindustry"],
  rental: ["#rental", "#hire", "#equipmenthire", "#toolhire", "#machineryhire"],
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { content, category, platform } = await req.json();

    if (!content) {
      return new Response(
        JSON.stringify({ error: "Content is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const suggestions = suggestHashtags(content, category, platform);

    return new Response(
      JSON.stringify({ hashtags: suggestions }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function suggestHashtags(content: string, category?: string, platform?: string): string[] {
  const suggestions: Set<string> = new Set();
  const contentLower = content.toLowerCase();

  // Add category-based hashtags
  if (category && HASHTAG_CATEGORIES[category.toLowerCase()]) {
    HASHTAG_CATEGORIES[category.toLowerCase()].forEach((tag) => suggestions.add(tag));
  }

  // Extract keywords from content
  const keywords = extractKeywords(contentLower);
  keywords.forEach((keyword) => {
    if (keyword.length > 3) {
      // Convert to hashtag format
      const hashtag = `#${keyword.replace(/\s+/g, "")}`;
      if (hashtag.length <= 30) {
        suggestions.add(hashtag);
      }
    }
  });

  // Platform-specific suggestions
  if (platform === "instagram") {
    // Instagram allows up to 30 hashtags, suggest more
    suggestions.add("#instagood");
    suggestions.add("#photooftheday");
  } else if (platform === "twitter") {
    // Twitter: fewer hashtags, trending topics
    suggestions.add("#trending");
  } else if (platform === "linkedin") {
    // LinkedIn: professional hashtags
    suggestions.add("#professional");
    suggestions.add("#industry");
  }

  // Convert to array and limit
  const hashtags = Array.from(suggestions);
  const maxHashtags = platform === "instagram" ? 30 : platform === "twitter" ? 2 : 10;
  
  return hashtags.slice(0, maxHashtags);
}

function extractKeywords(text: string): string[] {
  // Simple keyword extraction
  const words = text.split(/\s+/);
  const keywords: string[] = [];
  const stopWords = new Set([
    "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by",
    "is", "are", "was", "were", "be", "been", "being", "have", "has", "had", "do", "does", "did",
    "will", "would", "should", "could", "may", "might", "must", "can", "this", "that", "these", "those",
  ]);

  for (const word of words) {
    const cleaned = word.replace(/[^\w]/g, "").toLowerCase();
    if (cleaned.length > 3 && !stopWords.has(cleaned)) {
      keywords.push(cleaned);
    }
  }

  return keywords;
}

