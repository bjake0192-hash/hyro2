/*
  # Create User Files Table

  1. New Table
    - `user_files`
      - `id` (uuid, primary key)
      - `user_id` (uuid, references profiles)
      - `file_name` (text) - Display name of the file
      - `file_url` (text) - URL to the file (PDF, etc.)
      - `file_type` (text) - Type: 'after_action_report', 'invoice', 'receipt', etc.
      - `related_booking_id` (uuid, references bookings) - Optional link to booking
      - `related_report_id` (uuid, references after_action_reports) - Optional link to report
      - `file_size` (bigint) - File size in bytes
      - `mime_type` (text) - MIME type (e.g., 'application/pdf')
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `user_files` table
    - Users can only view their own files
    - Users can insert their own files
    - Users can delete their own files

  3. Indexes
    - Index on user_id for faster queries
    - Index on related_booking_id for booking-related files
    - Index on file_type for filtering
*/

-- Create user_files table
CREATE TABLE IF NOT EXISTS user_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_url text NOT NULL,
  file_type text NOT NULL CHECK (file_type IN ('after_action_report', 'invoice', 'receipt', 'contract', 'other')),
  related_booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  related_report_id uuid REFERENCES after_action_reports(id) ON DELETE SET NULL,
  file_size bigint,
  mime_type text DEFAULT 'application/pdf',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE user_files ENABLE ROW LEVEL SECURITY;

-- Users can view their own files
CREATE POLICY "Users can view their own files"
  ON user_files
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Users can insert their own files
CREATE POLICY "Users can insert their own files"
  ON user_files
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own files
CREATE POLICY "Users can delete their own files"
  ON user_files
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_user_files_user_id ON user_files(user_id);
CREATE INDEX IF NOT EXISTS idx_user_files_related_booking_id ON user_files(related_booking_id);
CREATE INDEX IF NOT EXISTS idx_user_files_file_type ON user_files(file_type);
CREATE INDEX IF NOT EXISTS idx_user_files_created_at ON user_files(created_at DESC);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_user_files_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update updated_at
DROP TRIGGER IF EXISTS update_user_files_updated_at ON user_files;
CREATE TRIGGER update_user_files_updated_at
  BEFORE UPDATE ON user_files
  FOR EACH ROW
  EXECUTE FUNCTION update_user_files_updated_at();

