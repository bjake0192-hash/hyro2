/*
  # Create Suspension and Security Tables

  1. New Tables
    - `account_suspensions` - Track account suspensions/bans
    - `ip_blacklist` - IP address blacklist
    - `security_events` - Security-related events (failed logins, etc.)
*/

-- Account Suspensions Table
CREATE TABLE IF NOT EXISTS account_suspensions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  suspended_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  reason text NOT NULL,
  suspension_type text DEFAULT 'temporary', -- 'temporary', 'permanent', 'warning'
  starts_at timestamptz DEFAULT now() NOT NULL,
  ends_at timestamptz, -- NULL for permanent suspensions
  is_active boolean DEFAULT true,
  lifted_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  lifted_at timestamptz,
  lift_reason text,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE account_suspensions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own suspensions"
  ON account_suspensions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Master admin can manage suspensions"
  ON account_suspensions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE INDEX IF NOT EXISTS idx_suspensions_user_id ON account_suspensions(user_id);
CREATE INDEX IF NOT EXISTS idx_suspensions_active ON account_suspensions(is_active, ends_at);

-- IP Blacklist Table
CREATE TABLE IF NOT EXISTS ip_blacklist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ip_address text UNIQUE NOT NULL,
  reason text NOT NULL,
  added_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE ip_blacklist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Master admin can manage IP blacklist"
  ON ip_blacklist FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE INDEX IF NOT EXISTS idx_ip_blacklist_ip ON ip_blacklist(ip_address);
CREATE INDEX IF NOT EXISTS idx_ip_blacklist_active ON ip_blacklist(is_active);

-- Security Events Table
CREATE TABLE IF NOT EXISTS security_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  event_type text NOT NULL, -- 'failed_login', 'suspicious_activity', 'password_reset', 'account_locked', etc.
  ip_address text,
  user_agent text,
  details jsonb DEFAULT '{}'::jsonb,
  severity text DEFAULT 'low', -- 'low', 'medium', 'high', 'critical'
  is_resolved boolean DEFAULT false,
  resolved_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE security_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own security events"
  ON security_events FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Master admin can view all security events"
  ON security_events FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE POLICY "Master admin can update security events"
  ON security_events FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE INDEX IF NOT EXISTS idx_security_events_user_id ON security_events(user_id);
CREATE INDEX IF NOT EXISTS idx_security_events_type ON security_events(event_type);
CREATE INDEX IF NOT EXISTS idx_security_events_severity ON security_events(severity);
CREATE INDEX IF NOT EXISTS idx_security_events_resolved ON security_events(is_resolved);
CREATE INDEX IF NOT EXISTS idx_security_events_created_at ON security_events(created_at DESC);

