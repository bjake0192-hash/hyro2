/*
  # Multi-Region and Localization Support

  ## Overview
  This migration adds comprehensive multi-region support to enable country-specific websites
  (e.g., .com/de for Germany, .com/fr for France) with localized listings, content, and configuration.

  ## 1. New Tables
  
  ### `countries`
  Stores supported countries with their localization settings
  - `code` (text, primary key) - ISO 3166-1 alpha-2 country code
  - `name_en` (text) - English name
  - `name_local` (text) - Local language name
  - `currency_code` (text) - ISO 4217 currency code
  - `currency_symbol` (text) - Currency symbol
  - `language_code` (text) - ISO 639-1 language code
  - `url_prefix` (text) - URL prefix
  - `google_maps_region` (text) - Google Maps region code
  - `default_latitude` (numeric) - Default map center latitude
  - `default_longitude` (numeric) - Default map center longitude
  - `default_zoom` (integer) - Default map zoom level
  - `is_active` (boolean) - Whether this country site is active
  - `created_at` (timestamp)
  - `updated_at` (timestamp)

  ### `translations`
  Stores UI text translations
  - `id` (uuid, primary key)
  - `key` (text) - Translation key
  - `language_code` (text) - Language code
  - `value` (text) - Translated text
  - `created_at` (timestamp)

  ## 2. Modified Tables
  
  ### `listings`
  - Add `country_code` (text) - Links listing to country
  - Add `region` (text) - Region/state
  - Add `city` (text) - City name

  ### `profiles`
  - Add `country_code` (text) - User's country
  - Add `language_preference` (text) - Preferred language

  ## 3. Security
  - Enable RLS on new tables
  - Public read access to countries and translations

  ## 4. Initial Data
  - 10 European countries seeded
  - Basic translations for EN, DE, FR
*/

-- Create countries table
CREATE TABLE IF NOT EXISTS countries (
  code text PRIMARY KEY,
  name_en text NOT NULL,
  name_local text NOT NULL,
  currency_code text NOT NULL,
  currency_symbol text NOT NULL,
  language_code text NOT NULL,
  url_prefix text NOT NULL UNIQUE,
  google_maps_region text NOT NULL,
  default_latitude numeric NOT NULL,
  default_longitude numeric NOT NULL,
  default_zoom integer DEFAULT 6,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create translations table
CREATE TABLE IF NOT EXISTS translations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL,
  language_code text NOT NULL,
  value text NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(key, language_code)
);

-- Seed initial countries BEFORE adding columns and foreign keys
INSERT INTO countries (code, name_en, name_local, currency_code, currency_symbol, language_code, url_prefix, google_maps_region, default_latitude, default_longitude, default_zoom, is_active)
VALUES
  ('GB', 'United Kingdom', 'United Kingdom', 'GBP', '£', 'en', '', 'GB', 54.5, -2.0, 6, true),
  ('DE', 'Germany', 'Deutschland', 'EUR', '€', 'de', '/de', 'DE', 51.1657, 10.4515, 6, true),
  ('FR', 'France', 'France', 'EUR', '€', 'fr', '/fr', 'FR', 46.2276, 2.2137, 6, true),
  ('ES', 'Spain', 'España', 'EUR', '€', 'es', '/es', 'ES', 40.4637, -3.7492, 6, true),
  ('IT', 'Italy', 'Italia', 'EUR', '€', 'it', '/it', 'IT', 41.8719, 12.5674, 6, true),
  ('NL', 'Netherlands', 'Nederland', 'EUR', '€', 'nl', '/nl', 'NL', 52.1326, 5.2913, 7, true),
  ('BE', 'Belgium', 'België', 'EUR', '€', 'nl', '/be', 'BE', 50.5039, 4.4699, 7, true),
  ('AT', 'Austria', 'Österreich', 'EUR', '€', 'de', '/at', 'AT', 47.5162, 14.5501, 7, true),
  ('CH', 'Switzerland', 'Schweiz', 'CHF', 'CHF', 'de', '/ch', 'CH', 46.8182, 8.2275, 7, true),
  ('IE', 'Ireland', 'Ireland', 'EUR', '€', 'en', '/ie', 'IE', 53.4129, -8.2439, 7, true)
ON CONFLICT (code) DO NOTHING;

-- Add country and region fields to listings
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'country_code'
  ) THEN
    ALTER TABLE listings ADD COLUMN country_code text DEFAULT 'GB';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'region'
  ) THEN
    ALTER TABLE listings ADD COLUMN region text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'listings' AND column_name = 'city'
  ) THEN
    ALTER TABLE listings ADD COLUMN city text;
  END IF;
END $$;

-- Add country and language preferences to profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'country_code'
  ) THEN
    ALTER TABLE profiles ADD COLUMN country_code text DEFAULT 'GB';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'language_preference'
  ) THEN
    ALTER TABLE profiles ADD COLUMN language_preference text DEFAULT 'en';
  END IF;
END $$;

-- Add foreign keys
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'listings_country_code_fkey'
  ) THEN
    ALTER TABLE listings
    ADD CONSTRAINT listings_country_code_fkey
    FOREIGN KEY (country_code) REFERENCES countries(code);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'profiles_country_code_fkey'
  ) THEN
    ALTER TABLE profiles
    ADD CONSTRAINT profiles_country_code_fkey
    FOREIGN KEY (country_code) REFERENCES countries(code);
  END IF;
END $$;

-- Enable RLS
ALTER TABLE countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE translations ENABLE ROW LEVEL SECURITY;

-- RLS Policies for countries (public read)
CREATE POLICY "Anyone can view active countries"
  ON countries FOR SELECT
  USING (is_active = true);

-- RLS Policies for translations (public read)
CREATE POLICY "Anyone can view translations"
  ON translations FOR SELECT
  USING (true);

-- Seed basic English translations
INSERT INTO translations (key, language_code, value)
VALUES
  ('nav.signin', 'en', 'Sign In'),
  ('nav.signup', 'en', 'Sign Up'),
  ('nav.dashboard', 'en', 'Dashboard'),
  ('nav.mylistings', 'en', 'My Listings'),
  ('nav.signout', 'en', 'Sign Out'),
  ('search.placeholder', 'en', 'Search equipment...'),
  ('search.location', 'en', 'Location'),
  ('search.dates', 'en', 'Select dates'),
  ('search.button', 'en', 'Search'),
  ('home.hero.title', 'en', 'Hire Equipment Near You'),
  ('home.hero.subtitle', 'en', 'Connect with local equipment owners and find what you need'),
  ('footer.company', 'en', 'Company'),
  ('footer.legal', 'en', 'Legal')
ON CONFLICT (key, language_code) DO NOTHING;

-- Seed German translations
INSERT INTO translations (key, language_code, value)
VALUES
  ('nav.signin', 'de', 'Anmelden'),
  ('nav.signup', 'de', 'Registrieren'),
  ('nav.dashboard', 'de', 'Dashboard'),
  ('nav.mylistings', 'de', 'Meine Angebote'),
  ('nav.signout', 'de', 'Abmelden'),
  ('search.placeholder', 'de', 'Ausrüstung suchen...'),
  ('search.location', 'de', 'Standort'),
  ('search.dates', 'de', 'Daten auswählen'),
  ('search.button', 'de', 'Suchen'),
  ('home.hero.title', 'de', 'Geräte in Ihrer Nähe mieten'),
  ('home.hero.subtitle', 'de', 'Verbinden Sie sich mit lokalen Gerätebesitzern und finden Sie, was Sie brauchen'),
  ('footer.company', 'de', 'Unternehmen'),
  ('footer.legal', 'de', 'Rechtliches')
ON CONFLICT (key, language_code) DO NOTHING;

-- Seed French translations
INSERT INTO translations (key, language_code, value)
VALUES
  ('nav.signin', 'fr', 'Se connecter'),
  ('nav.signup', 'fr', 'S''inscrire'),
  ('nav.dashboard', 'fr', 'Tableau de bord'),
  ('nav.mylistings', 'fr', 'Mes annonces'),
  ('nav.signout', 'fr', 'Se déconnecter'),
  ('search.placeholder', 'fr', 'Rechercher du matériel...'),
  ('search.location', 'fr', 'Emplacement'),
  ('search.dates', 'fr', 'Sélectionner les dates'),
  ('search.button', 'fr', 'Rechercher'),
  ('home.hero.title', 'fr', 'Louez du matériel près de chez vous'),
  ('home.hero.subtitle', 'fr', 'Connectez-vous avec des propriétaires locaux et trouvez ce dont vous avez besoin'),
  ('footer.company', 'fr', 'Entreprise'),
  ('footer.legal', 'fr', 'Mentions légales')
ON CONFLICT (key, language_code) DO NOTHING;

-- Create indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_listings_country_code ON listings(country_code) WHERE status = 'available';
CREATE INDEX IF NOT EXISTS idx_listings_country_city ON listings(country_code, city) WHERE status = 'available';
CREATE INDEX IF NOT EXISTS idx_translations_language ON translations(language_code);
