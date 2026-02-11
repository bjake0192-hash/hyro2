-- Create investor_news table for managing investor news/updates

CREATE TABLE IF NOT EXISTS investor_news (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  image_url text,
  is_published boolean DEFAULT false,
  published_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Enable RLS
ALTER TABLE investor_news ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can read published news
CREATE POLICY "Anyone can view published investor news"
  ON investor_news
  FOR SELECT
  USING (is_published = true);

-- Policy: Only master admins can insert/update/delete
CREATE POLICY "Master admins can manage investor news"
  ON investor_news
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_investor_news_published ON investor_news(is_published, published_at DESC);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_investor_news_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_investor_news_updated_at
  BEFORE UPDATE ON investor_news
  FOR EACH ROW
  EXECUTE FUNCTION update_investor_news_updated_at();

