/*
  # Add Tags to Listings

  1. Changes
    - Add `tags` column to listings table to store searchable keywords
    - Add `ai_enriched` column to track if AI has enhanced the listing
    - Add `specifications_text` column for searchable text version of specifications
  
  2. Notes
    - Tags will be stored as a text array for efficient searching
    - This enables fuzzy matching and intelligent search
    - AI can enhance listings by adding relevant tags based on the item name
*/

-- Add tags column to store searchable keywords
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'tags'
  ) THEN
    ALTER TABLE listings ADD COLUMN tags text[] DEFAULT ARRAY[]::text[];
  END IF;
END $$;

-- Add ai_enriched flag to track AI-enhanced listings
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'ai_enriched'
  ) THEN
    ALTER TABLE listings ADD COLUMN ai_enriched boolean DEFAULT false;
  END IF;
END $$;

-- Add specifications_text for searchable specs
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'specifications_text'
  ) THEN
    ALTER TABLE listings ADD COLUMN specifications_text text DEFAULT '';
  END IF;
END $$;

-- Create index for tag searches using GIN
CREATE INDEX IF NOT EXISTS listings_tags_idx ON listings USING GIN(tags);

-- Create index for text search on title, description, and category
CREATE INDEX IF NOT EXISTS listings_title_idx ON listings(title);
CREATE INDEX IF NOT EXISTS listings_category_idx ON listings(category);
