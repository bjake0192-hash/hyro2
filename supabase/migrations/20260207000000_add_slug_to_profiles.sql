-- Add slug column to profiles table
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS slug text UNIQUE;
CREATE INDEX IF NOT EXISTS idx_profiles_slug ON profiles(slug);

-- Function to generate slug from business name or full name
CREATE OR REPLACE FUNCTION generate_profile_slug()
RETURNS TRIGGER AS $$
DECLARE
  base_slug text;
  new_slug text;
  counter integer := 0;
BEGIN
  -- Only generate if slug is null or empty
  IF NEW.slug IS NULL OR NEW.slug = '' THEN
    -- Get base name
    base_slug := lower(regexp_replace(COALESCE(NEW.business_name, NEW.company_name, NEW.full_name, 'vendor'), '[^a-zA-Z0-9]', '-', 'g'));
    -- Remove leading/trailing hyphens
    base_slug := trim(both '-' from base_slug);
    
    -- Ensure non-empty
    IF base_slug = '' OR base_slug IS NULL THEN
      base_slug := 'vendor';
    END IF;
    
    new_slug := base_slug;
    
    -- Check for collisions
    -- For INSERT, we check all rows
    -- For UPDATE, we check all rows except current
    IF TG_OP = 'INSERT' THEN
        WHILE EXISTS (SELECT 1 FROM profiles WHERE slug = new_slug) LOOP
            counter := counter + 1;
            new_slug := base_slug || '-' || counter;
        END LOOP;
    ELSE
        WHILE EXISTS (SELECT 1 FROM profiles WHERE slug = new_slug AND id != NEW.id) LOOP
            counter := counter + 1;
            new_slug := base_slug || '-' || counter;
        END LOOP;
    END IF;
    
    NEW.slug := new_slug;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically generate slug on insert or update
DROP TRIGGER IF EXISTS ensure_profile_slug ON profiles;
CREATE TRIGGER ensure_profile_slug
  BEFORE INSERT OR UPDATE OF business_name, company_name, full_name, slug ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION generate_profile_slug();

-- Backfill existing profiles
-- We can't easily iterate in SQL without a block, but we can force an update
-- This might be slow for large tables, but fine for this scale
DO $$
DECLARE 
  r RECORD;
BEGIN
  FOR r IN SELECT id, business_name, company_name, full_name FROM profiles WHERE slug IS NULL LOOP
    -- The trigger will handle the generation
    UPDATE profiles SET slug = NULL WHERE id = r.id;
  END LOOP;
END $$;
