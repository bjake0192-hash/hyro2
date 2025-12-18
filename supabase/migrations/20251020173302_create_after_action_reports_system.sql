/*
  # Create After-Action Reports System

  1. New Tables
    - `after_action_reports`
      - `id` (uuid, primary key)
      - `booking_id` (uuid, references bookings)
      - `listing_id` (uuid, references listings)
      - `vendor_id` (uuid, references profiles)
      - `renter_id` (uuid, references profiles)
      - `photos` (jsonb array of URLs)
      - `damage_description` (text)
      - `collection_time` (timestamptz)
      - `inspector_name` (text)
      - `pdf_url` (text)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Storage
    - Create storage bucket for after-action report photos
    - Enable public access for report photos (authenticated users only)

  3. Security
    - Enable RLS on `after_action_reports` table
    - Add policy for vendors to create reports for their bookings
    - Add policy for vendors to view their own reports
    - Add policy for renters to view reports for their bookings
*/

-- Create after_action_reports table
CREATE TABLE IF NOT EXISTS after_action_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  vendor_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  renter_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  photos jsonb DEFAULT '[]'::jsonb,
  damage_description text,
  collection_time timestamptz NOT NULL,
  inspector_name text NOT NULL,
  pdf_url text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(booking_id)
);

-- Enable RLS
ALTER TABLE after_action_reports ENABLE ROW LEVEL SECURITY;

-- Vendors can create reports for their own bookings
CREATE POLICY "Vendors can create after-action reports"
  ON after_action_reports
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = vendor_id);

-- Vendors can view reports for their listings
CREATE POLICY "Vendors can view their reports"
  ON after_action_reports
  FOR SELECT
  TO authenticated
  USING (auth.uid() = vendor_id);

-- Renters can view reports for their bookings
CREATE POLICY "Renters can view reports for their bookings"
  ON after_action_reports
  FOR SELECT
  TO authenticated
  USING (auth.uid() = renter_id);

-- Vendors can update their own reports (in case they need to add PDF URL)
CREATE POLICY "Vendors can update their reports"
  ON after_action_reports
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = vendor_id)
  WITH CHECK (auth.uid() = vendor_id);

-- Create storage bucket for after-action report photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('after-action-reports', 'after-action-reports', false)
ON CONFLICT (id) DO NOTHING;

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_after_action_reports_booking_id ON after_action_reports(booking_id);
CREATE INDEX IF NOT EXISTS idx_after_action_reports_listing_id ON after_action_reports(listing_id);
CREATE INDEX IF NOT EXISTS idx_after_action_reports_vendor_id ON after_action_reports(vendor_id);
CREATE INDEX IF NOT EXISTS idx_after_action_reports_renter_id ON after_action_reports(renter_id);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_after_action_reports_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update updated_at
DROP TRIGGER IF EXISTS update_after_action_reports_updated_at ON after_action_reports;
CREATE TRIGGER update_after_action_reports_updated_at
  BEFORE UPDATE ON after_action_reports
  FOR EACH ROW
  EXECUTE FUNCTION update_after_action_reports_updated_at();
