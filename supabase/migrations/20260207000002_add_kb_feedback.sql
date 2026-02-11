-- Create table for tracking helpdesk article feedback
CREATE TABLE IF NOT EXISTS ai_knowledge_base_feedback (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  article_id uuid REFERENCES ai_knowledge_base(id) ON DELETE CASCADE,
  is_helpful boolean NOT NULL,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  
  -- Prevent multiple feedback submissions from same user for same article (optional)
  CONSTRAINT unique_user_article_feedback UNIQUE (article_id, user_id)
);

-- Enable RLS
ALTER TABLE ai_knowledge_base_feedback ENABLE ROW LEVEL SECURITY;

-- Allow anyone (even anonymous) to insert feedback
CREATE POLICY "Anyone can insert feedback" 
ON ai_knowledge_base_feedback FOR INSERT 
TO public 
WITH CHECK (true);

-- Only admins can view feedback (adjust role name as needed)
CREATE POLICY "Admins can view feedback" 
ON ai_knowledge_base_feedback FOR SELECT 
TO authenticated 
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.is_admin = true
  )
);
