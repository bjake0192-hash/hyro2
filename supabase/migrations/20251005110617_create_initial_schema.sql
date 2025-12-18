/*
  # Initial Database Schema for Equipment Hire Platform

  ## Overview
  This migration creates the complete database structure for a B2B/B2C equipment and vehicle hire platform.

  ## New Tables
  
  ### 1. `profiles`
  User profile information extending Supabase auth
  - `id` (uuid, primary key) - Links to auth.users
  - `email` (text) - User email
  - `full_name` (text) - User's full name
  - `company_name` (text, nullable) - For business accounts
  - `phone` (text, nullable) - Contact number
  - `location` (text, nullable) - User's location
  - `is_business` (boolean) - Whether this is a business account
  - `created_at` (timestamptz) - Account creation timestamp
  - `updated_at` (timestamptz) - Last update timestamp

  ### 2. `listings`
  Equipment and vehicle listings
  - `id` (uuid, primary key) - Unique listing identifier
  - `owner_id` (uuid) - References profiles(id)
  - `title` (text) - Listing title
  - `description` (text) - Detailed description
  - `category` (text) - Equipment category (vehicle, construction, tools, etc.)
  - `daily_rate` (decimal) - Price per day
  - `location` (text) - Equipment location
  - `latitude` (decimal, nullable) - GPS coordinate for location search
  - `longitude` (decimal, nullable) - GPS coordinate for location search
  - `images` (jsonb) - Array of image URLs
  - `specifications` (jsonb) - Equipment specifications
  - `status` (text) - active, inactive, maintenance
  - `created_at` (timestamptz) - Listing creation time
  - `updated_at` (timestamptz) - Last update time

  ### 3. `bookings`
  Hire bookings and reservations
  - `id` (uuid, primary key) - Unique booking identifier
  - `listing_id` (uuid) - References listings(id)
  - `renter_id` (uuid) - References profiles(id) - person renting
  - `owner_id` (uuid) - References profiles(id) - listing owner
  - `start_date` (date) - Hire start date
  - `end_date` (date) - Hire end date
  - `total_amount` (decimal) - Total booking cost
  - `status` (text) - pending, confirmed, active, completed, cancelled
  - `created_at` (timestamptz) - Booking creation time
  - `updated_at` (timestamptz) - Last update time

  ### 4. `availability_blocks`
  Blocked dates for listings (maintenance, personal use, etc.)
  - `id` (uuid, primary key) - Unique block identifier
  - `listing_id` (uuid) - References listings(id)
  - `start_date` (date) - Block start date
  - `end_date` (date) - Block end date
  - `reason` (text, nullable) - Reason for blocking
  - `created_at` (timestamptz) - Creation time

  ### 5. `reviews`
  Reviews and ratings for listings
  - `id` (uuid, primary key) - Unique review identifier
  - `listing_id` (uuid) - References listings(id)
  - `booking_id` (uuid) - References bookings(id)
  - `reviewer_id` (uuid) - References profiles(id)
  - `rating` (integer) - Rating 1-5
  - `comment` (text, nullable) - Review text
  - `created_at` (timestamptz) - Review creation time

  ## Security
  - Row Level Security (RLS) enabled on all tables
  - Policies ensure users can only:
    - View their own profile and public listing data
    - Create/edit their own listings
    - View bookings they're involved in
    - Create reviews for completed bookings

  ## Indexes
  - Location-based search on listings
  - Date range queries for availability
  - Owner lookups for dashboard analytics
*/

-- Create profiles table
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL,
  company_name text,
  phone text,
  location text,
  is_business boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Create listings table
CREATE TABLE IF NOT EXISTS listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  daily_rate decimal(10,2) NOT NULL,
  location text NOT NULL,
  latitude decimal(10,7),
  longitude decimal(10,7),
  images jsonb DEFAULT '[]'::jsonb,
  specifications jsonb DEFAULT '{}'::jsonb,
  status text DEFAULT 'active',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE listings ENABLE ROW LEVEL SECURITY;

-- Create bookings table
CREATE TABLE IF NOT EXISTS bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  renter_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  total_amount decimal(10,2) NOT NULL,
  status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

-- Create availability_blocks table
CREATE TABLE IF NOT EXISTS availability_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE availability_blocks ENABLE ROW LEVEL SECURITY;

-- Create reviews table
CREATE TABLE IF NOT EXISTS reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  reviewer_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

-- RLS Policies for profiles
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- RLS Policies for listings
CREATE POLICY "Anyone can view active listings"
  ON listings FOR SELECT
  TO authenticated
  USING (status = 'active' OR owner_id = auth.uid());

CREATE POLICY "Owners can insert own listings"
  ON listings FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Owners can update own listings"
  ON listings FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Owners can delete own listings"
  ON listings FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid());

-- RLS Policies for bookings
CREATE POLICY "Users can view own bookings"
  ON bookings FOR SELECT
  TO authenticated
  USING (renter_id = auth.uid() OR owner_id = auth.uid());

CREATE POLICY "Users can create bookings"
  ON bookings FOR INSERT
  TO authenticated
  WITH CHECK (renter_id = auth.uid());

CREATE POLICY "Owners and renters can update bookings"
  ON bookings FOR UPDATE
  TO authenticated
  USING (renter_id = auth.uid() OR owner_id = auth.uid())
  WITH CHECK (renter_id = auth.uid() OR owner_id = auth.uid());

-- RLS Policies for availability_blocks
CREATE POLICY "Anyone can view availability blocks"
  ON availability_blocks FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Owners can manage availability blocks"
  ON availability_blocks FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM listings
      WHERE listings.id = listing_id
      AND listings.owner_id = auth.uid()
    )
  );

CREATE POLICY "Owners can update availability blocks"
  ON availability_blocks FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM listings
      WHERE listings.id = listing_id
      AND listings.owner_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM listings
      WHERE listings.id = listing_id
      AND listings.owner_id = auth.uid()
    )
  );

CREATE POLICY "Owners can delete availability blocks"
  ON availability_blocks FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM listings
      WHERE listings.id = listing_id
      AND listings.owner_id = auth.uid()
    )
  );

-- RLS Policies for reviews
CREATE POLICY "Anyone can view reviews"
  ON reviews FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Renters can create reviews for their bookings"
  ON reviews FOR INSERT
  TO authenticated
  WITH CHECK (
    reviewer_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM bookings
      WHERE bookings.id = booking_id
      AND bookings.renter_id = auth.uid()
      AND bookings.status = 'completed'
    )
  );

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_listings_owner ON listings(owner_id);
CREATE INDEX IF NOT EXISTS idx_listings_status ON listings(status);
CREATE INDEX IF NOT EXISTS idx_listings_category ON listings(category);
CREATE INDEX IF NOT EXISTS idx_listings_location ON listings(location);
CREATE INDEX IF NOT EXISTS idx_bookings_listing ON bookings(listing_id);
CREATE INDEX IF NOT EXISTS idx_bookings_renter ON bookings(renter_id);
CREATE INDEX IF NOT EXISTS idx_bookings_owner ON bookings(owner_id);
CREATE INDEX IF NOT EXISTS idx_bookings_dates ON bookings(start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_availability_listing ON availability_blocks(listing_id);
CREATE INDEX IF NOT EXISTS idx_availability_dates ON availability_blocks(start_date, end_date);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add triggers for updated_at
CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_listings_updated_at
  BEFORE UPDATE ON listings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_bookings_updated_at
  BEFORE UPDATE ON bookings
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();