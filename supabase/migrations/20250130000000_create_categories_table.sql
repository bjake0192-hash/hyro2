/*
  # Create Categories Table
  
  Creates a categories table to store available categories for listings.
  Categories are displayed on the home page sorted by most active listings.
*/

-- Create categories table
CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  icon text, -- Icon identifier (e.g., 'car', 'hammer', 'wrench')
  display_order integer DEFAULT 0, -- For manual ordering if needed
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;

-- Create policy: Everyone can read active categories
CREATE POLICY "Categories are viewable by everyone"
  ON categories FOR SELECT
  USING (is_active = true);

-- Create policy: Only service role can insert/update/delete
CREATE POLICY "Service role can manage categories"
  ON categories FOR ALL
  USING (auth.role() = 'service_role');

-- Insert default categories
INSERT INTO categories (name, icon, display_order) VALUES
  ('Vehicles', 'car', 1),
  ('Construction', 'hammer', 2),
  ('Tools', 'wrench', 3),
  ('Gardening', 'flower', 4),
  ('Industrial', 'factory', 5),
  ('Events', 'party-popper', 6),
  ('Cleaning', 'sparkles', 7),
  ('Electronics', 'cpu', 8),
  ('Agricultural', 'tractor', 9),
  ('Marine', 'anchor', 10),
  ('Aerospace', 'plane', 11),
  ('Medical', 'heart', 12)
ON CONFLICT (name) DO NOTHING;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS categories_name_idx ON categories(name);
CREATE INDEX IF NOT EXISTS categories_active_idx ON categories(is_active);

