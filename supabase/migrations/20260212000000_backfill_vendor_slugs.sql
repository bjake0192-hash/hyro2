-- Backfill slugs for profiles that don't have one
-- This ensures that the new cleaner URL structure (without IDs) works for existing users

UPDATE profiles
SET slug = lower(regexp_replace(trim(coalesce(company_name, business_name, full_name)), '[^a-zA-Z0-9]+', '-', 'g'))
WHERE slug IS NULL AND (company_name IS NOT NULL OR business_name IS NOT NULL OR full_name IS NOT NULL);

-- Remove leading/trailing hyphens if any
UPDATE profiles
SET slug = trim(both '-' from slug)
WHERE slug IS NOT NULL;
