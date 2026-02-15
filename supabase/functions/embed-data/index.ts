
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
  // We do a left join to find listings where listing_embeddings.id is null
  const { data: listings, error } = await supabase
    .from('listings')
    .select('id, title, description, category, location, daily_rate')
    .eq('status', 'active');

  if (error) {
    console.error("Error fetching listings:", error);
    return;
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
      // Skip if exists (or you could update it if you want to refresh)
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
        if (successCount % 10 === 0) console.log(`Processed ${successCount} listings...`);
      }
    }
    
    // Rate limit prevention
    await new Promise(resolve => setTimeout(resolve, 200)); 
  }

  console.log(`Finished listings. Generated ${successCount} new embeddings.`);
}

async function processKnowledgeBase() {
  console.log("Processing Knowledge Base...");

  const { data: kbArticles, error } = await supabase
    .from('ai_knowledge_base')
    .select('id, topic, content, category')
    .is('embedding', null); // Only fetch those without embeddings

  if (error) {
    console.error("Error fetching KB articles:", error);
    return;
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

  console.log(`Finished Knowledge Base. Updated ${successCount} articles.`);
}

// Run the processors
await processKnowledgeBase();
await processListings();

console.log("Script completed.");
