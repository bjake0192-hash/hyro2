
-- Create ai_user_memories table for long-term chatbot learning
CREATE TABLE IF NOT EXISTS ai_user_memories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  memory_key text NOT NULL, -- e.g., 'preferred_location', 'equipment_preference', 'business_type'
  memory_value text NOT NULL, -- e.g., 'London', 'Automatic vans only', 'Construction company'
  confidence integer DEFAULT 1, -- 1-5 scale of how sure we are about this memory
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, memory_key)
);

-- Enable RLS
ALTER TABLE ai_user_memories ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view their own memories"
  ON ai_user_memories FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own memories"
  ON ai_user_memories FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own memories"
  ON ai_user_memories FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own memories"
  ON ai_user_memories FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_ai_memories_user ON ai_user_memories(user_id);
