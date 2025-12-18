/*
  # Vacancies Table for Careers Page

  This migration creates a table to store job vacancies that can be created
  by admins and displayed on the careers page.

  ## New Table
  - `vacancies`
    - `id` (uuid, primary key)
    - `title` (text) - Job title
    - `description` (text) - Full job description
    - `location` (text) - Job location
    - `department` (text) - Department/team
    - `employment_type` (text) - full-time, part-time, contract, etc.
    - `salary_range` (text) - Salary or compensation range
    - `requirements` (text) - Job requirements
    - `responsibilities` (text) - Job responsibilities
    - `application_deadline` (date, nullable) - Application deadline
    - `status` (text) - active, inactive, closed
    - `created_by` (uuid) - References profiles(id) - admin who created it
    - `created_at` (timestamptz)
    - `updated_at` (timestamptz)

  ## Security
  - Enable RLS
  - Public read access for active vacancies
  - Only admins can create/update/delete
*/

-- Create vacancies table
CREATE TABLE IF NOT EXISTS vacancies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  location text NOT NULL,
  department text,
  employment_type text DEFAULT 'full-time',
  salary_range text,
  requirements text,
  responsibilities text,
  application_deadline date,
  status text DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'closed')),
  created_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE vacancies ENABLE ROW LEVEL SECURITY;

-- Public read access for active vacancies
CREATE POLICY "Public can view active vacancies"
  ON vacancies
  FOR SELECT
  USING (status = 'active');

-- Admins can view all vacancies
CREATE POLICY "Admins can view all vacancies"
  ON vacancies
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND (profiles.is_admin = true OR profiles.is_master_admin = true)
    )
  );

-- Admins can insert vacancies
CREATE POLICY "Admins can create vacancies"
  ON vacancies
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND (profiles.is_admin = true OR profiles.is_master_admin = true)
    )
  );

-- Admins can update vacancies
CREATE POLICY "Admins can update vacancies"
  ON vacancies
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND (profiles.is_admin = true OR profiles.is_master_admin = true)
    )
  );

-- Admins can delete vacancies
CREATE POLICY "Admins can delete vacancies"
  ON vacancies
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND (profiles.is_admin = true OR profiles.is_master_admin = true)
    )
  );

-- Create index for status filtering
CREATE INDEX IF NOT EXISTS idx_vacancies_status ON vacancies(status);
CREATE INDEX IF NOT EXISTS idx_vacancies_created_at ON vacancies(created_at DESC);

