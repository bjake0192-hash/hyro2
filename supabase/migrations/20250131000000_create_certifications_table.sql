/*
  # Create Certifications Table

  1. New table: certifications
    - Stores available certifications that vendors can require for listings
    - Managed by master admins in AdminCRM
    - Used in autocomplete when vendor selects "certification" special circumstance

  2. Changes to listings table
    - Add required_certification_id (uuid) - References certifications(id)
    - Stores which certification is required for the listing
*/

-- Create certifications table
CREATE TABLE IF NOT EXISTS certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES profiles(id),
  is_active boolean DEFAULT true NOT NULL
);

-- Add required_certification_id to listings
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'required_certification_id'
  ) THEN
    ALTER TABLE listings ADD COLUMN required_certification_id uuid REFERENCES certifications(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Enable RLS
ALTER TABLE certifications ENABLE ROW LEVEL SECURITY;

-- RLS Policies for certifications
-- Public read access (for autocomplete)
CREATE POLICY "Certifications are viewable by everyone"
  ON certifications FOR SELECT
  USING (is_active = true);

-- Only master admins can insert/update/delete
CREATE POLICY "Only master admins can insert certifications"
  ON certifications FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE POLICY "Only master admins can update certifications"
  ON certifications FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE POLICY "Only master admins can delete certifications"
  ON certifications FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

-- Create index for faster searches
CREATE INDEX IF NOT EXISTS idx_certifications_name ON certifications(name);
CREATE INDEX IF NOT EXISTS idx_certifications_active ON certifications(is_active);

-- Insert some default certifications
INSERT INTO certifications (name, description, is_active) VALUES
  ('CSCS Card', 'Construction Skills Certification Scheme card required for construction sites', true),
  ('CPCS Card', 'Construction Plant Competence Scheme card for plant operators', true),
  ('IPAF', 'International Powered Access Federation certification for MEWP operators', true),
  ('PASMA', 'Prefabricated Access Suppliers and Manufacturers Association certification', true),
  ('First Aid', 'Valid First Aid at Work certificate', true),
  ('Forklift License', 'Forklift truck operator license', true),
  ('HGV License', 'Heavy Goods Vehicle driving license', true),
  ('Crane Operator', 'Crane operator certification', true),
  ('Confined Spaces', 'Confined spaces entry certification', true),
  ('Asbestos Awareness', 'Asbestos awareness training certificate', true)
ON CONFLICT (name) DO NOTHING;

