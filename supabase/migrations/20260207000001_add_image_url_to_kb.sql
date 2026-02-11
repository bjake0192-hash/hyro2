-- Add image_url column to ai_knowledge_base table
ALTER TABLE ai_knowledge_base ADD COLUMN IF NOT EXISTS image_url text;
