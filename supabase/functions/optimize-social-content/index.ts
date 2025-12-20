import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { content, platforms } = await req.json();

    if (!content) {
      return new Response(
        JSON.stringify({ error: "Content is required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const optimized: Record<string, string> = {};

    for (const platform of platforms || ["facebook", "instagram", "twitter", "linkedin"]) {
      optimized[platform] = optimizeForPlatform(content, platform);
    }

    return new Response(
      JSON.stringify({ optimized }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function optimizeForPlatform(content: string, platform: string): string {
  let optimized = content;

  switch (platform) {
    case "twitter":
      // Twitter: 280 character limit, use shorter sentences
      optimized = content.substring(0, 280);
      // Add line breaks for readability
      optimized = optimized.replace(/\. /g, ".\n");
      break;

    case "instagram":
      // Instagram: Add line breaks, emojis work well
      optimized = content.replace(/\. /g, ".\n\n");
      // Keep original length but format better
      break;

    case "facebook":
      // Facebook: Can be longer, add formatting
      optimized = content;
      // Add paragraph breaks
      optimized = optimized.replace(/\. /g, ".\n");
      break;

    case "linkedin":
      // LinkedIn: Professional tone, can be longer
      optimized = content;
      // Add professional formatting
      optimized = optimized.replace(/\. /g, ".\n\n");
      break;

    default:
      optimized = content;
  }

  return optimized;
}
