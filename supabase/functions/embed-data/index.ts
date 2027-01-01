
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!; // Must use service role key to bypass RLS
const openAiKey = Deno.env.get('OPENAI_API_KEY')!;

const supabase = createClient(supabaseUrl, supabaseKey);

console.log("Starting embedding generation script...");

async function generateEmbedding(text: string) {
  try {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openAiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'text-embedding-3-small',
        input: text.replace(/\n/g, ' '),
      }),
    });

    if (!response.ok) {
      console.error('OpenAI API Error:', await response.text());
      return null;
    }

    const data = await response.json();
    return data.data[0].embedding;
  } catch (e) {
    console.error('Error calling OpenAI:', e);
    return null;
  }
}

async function processListings() {
  console.log("Processing listings...");
  
  // 1. Fetch listings that don't have embeddings yet
  const { data: listings, error } = await supabase
    .from('listings')
    .select('id, title, description, category, location, daily_rate')
    .eq('status', 'active');

  if (error) {
    console.error("Error fetching listings:", error);
    return 0;
  }

  console.log(`Found ${listings.length} active listings.`);

  let successCount = 0;

  for (const listing of listings) {
    // Check if embedding already exists
    const { data: existing } = await supabase
      .from('listing_embeddings')
      .select('id')
      .eq('listing_id', listing.id)
      .single();

    if (existing) {
      continue;
    }

    // Create a rich text representation of the listing
    const content = `
      Title: ${listing.title}
      Category: ${listing.category}
      Description: ${listing.description}
      Location: ${listing.location}
      Price: £${listing.daily_rate}/day
    `.trim();

    const embedding = await generateEmbedding(content);

    if (embedding) {
      const { error: insertError } = await supabase
        .from('listing_embeddings')
        .insert({
          listing_id: listing.id,
          content: content,
          embedding: embedding
        });

      if (insertError) {
        console.error(`Failed to insert embedding for listing ${listing.id}:`, insertError);
      } else {
        successCount++;
      }
    }
    
    // Rate limit prevention
    await new Promise(resolve => setTimeout(resolve, 200)); 
  }

  return successCount;
}

async function processKnowledgeBase() {
  console.log("Processing Knowledge Base...");

  const { data: kbArticles, error } = await supabase
    .from('ai_knowledge_base')
    .select('id, topic, content, category')
    .is('embedding', null); 

  if (error) {
    console.error("Error fetching KB articles:", error);
    return 0;
  }

  console.log(`Found ${kbArticles.length} KB articles without embeddings.`);

  let successCount = 0;

  for (const article of kbArticles) {
    const textToEmbed = `Topic: ${article.topic}\nCategory: ${article.category}\nContent: ${article.content}`;
    const embedding = await generateEmbedding(textToEmbed);

    if (embedding) {
      const { error: updateError } = await supabase
        .from('ai_knowledge_base')
        .update({ embedding: embedding })
        .eq('id', article.id);

      if (updateError) {
        console.error(`Failed to update KB article ${article.id}:`, updateError);
      } else {
        successCount++;
      }
    }
    
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  return successCount;
}

Deno.serve(async (req) => {
  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    let authorized = Boolean(serviceKey) && token === serviceKey;

    if (!authorized && token) {
      const userClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_ANON_KEY")!,
        { global: { headers: { Authorization: authHeader } } }
      );
      const { data } = await userClient.auth.getUser();
      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("is_admin, is_master_admin, account_type")
          .eq("id", data.user.id)
          .single();
        authorized = Boolean(
          profile?.is_admin ||
          profile?.is_master_admin ||
          profile?.account_type === "master" ||
          profile?.account_type === "admin"
        );
      }
    }

    if (!authorized) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const kbCount = await processKnowledgeBase();
    const listingsCount = await processListings();

    return new Response(
      JSON.stringify({
        success: true,
        message: "Embeddings generated successfully",
        details: {
          knowledge_base_updated: kbCount,
          listings_updated: listingsCount
        }
      }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
});
