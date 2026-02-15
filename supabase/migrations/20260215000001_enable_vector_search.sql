
-- Enable the pgvector extension to work with embedding vectors
CREATE EXTENSION IF NOT EXISTS vector;

-- Add embedding column to ai_knowledge_base
ALTER TABLE ai_knowledge_base ADD COLUMN IF NOT EXISTS embedding vector(1536);

-- Create a table for listing embeddings (to separate vector data from core listing data)
CREATE TABLE IF NOT EXISTS listing_embeddings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid REFERENCES listings(id) ON DELETE CASCADE,
  content text, -- The text that was embedded (e.g. "Title: Excavator... Desc: ...")
  embedding vector(1536),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Index for faster vector similarity search
CREATE INDEX IF NOT EXISTS ai_knowledge_base_embedding_idx ON ai_knowledge_base USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

CREATE INDEX IF NOT EXISTS listing_embeddings_embedding_idx ON listing_embeddings USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- Function to match knowledge base articles
CREATE OR REPLACE FUNCTION match_knowledge_base (
  query_embedding vector(1536),
  match_threshold float,
  match_count int
)
RETURNS TABLE (
  id uuid,
  topic text,
  content text,
  category text,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    ai_knowledge_base.id,
    ai_knowledge_base.topic,
    ai_knowledge_base.content,
    ai_knowledge_base.category,
    1 - (ai_knowledge_base.embedding <=> query_embedding) AS similarity
  FROM ai_knowledge_base
  WHERE 1 - (ai_knowledge_base.embedding <=> query_embedding) > match_threshold
  AND ai_knowledge_base.is_active = true
  ORDER BY ai_knowledge_base.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;

-- Function to match listings
CREATE OR REPLACE FUNCTION match_listings (
  query_embedding vector(1536),
  match_threshold float,
  match_count int,
  filter_location text DEFAULT NULL,
  filter_category text DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  listing_id uuid,
  content text,
  similarity float
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    listing_embeddings.id,
    listing_embeddings.listing_id,
    listing_embeddings.content,
    1 - (listing_embeddings.embedding <=> query_embedding) AS similarity
  FROM listing_embeddings
  JOIN listings ON listings.id = listing_embeddings.listing_id
  WHERE 1 - (listing_embeddings.embedding <=> query_embedding) > match_threshold
  AND listings.status = 'active'
  AND listings.is_deleted = false
  -- Optional Filters
  AND (filter_location IS NULL OR listings.location ILIKE '%' || filter_location || '%')
  AND (filter_category IS NULL OR listings.category ILIKE '%' || filter_category || '%')
  ORDER BY listing_embeddings.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
