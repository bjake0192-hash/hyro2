-- Create listing_templates table for managing listing section templates

CREATE TABLE IF NOT EXISTS listing_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  content text NOT NULL,
  display_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Enable RLS
ALTER TABLE listing_templates ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can read active templates
CREATE POLICY "Anyone can view active listing templates"
  ON listing_templates
  FOR SELECT
  USING (is_active = true);

-- Policy: Only master admins can manage templates
CREATE POLICY "Master admins can manage listing templates"
  ON listing_templates
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_listing_templates_active ON listing_templates(is_active, display_order);

-- Create updated_at trigger
CREATE OR REPLACE FUNCTION update_listing_templates_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_listing_templates_updated_at
  BEFORE UPDATE ON listing_templates
  FOR EACH ROW
  EXECUTE FUNCTION update_listing_templates_updated_at();

