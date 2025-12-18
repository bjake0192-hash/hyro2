/*
  # Create Payment Tracking Tables

  1. New Tables
    - `payment_transactions` - Track all payment transactions
    - `refunds` - Track refunds
    - `payouts` - Track vendor payouts
    - `payment_errors` - Track payment processing errors
*/

-- Payment Transactions Table
CREATE TABLE IF NOT EXISTS payment_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  transaction_type text NOT NULL, -- 'payment', 'refund', 'payout', 'fee'
  amount numeric(10,2) NOT NULL,
  currency text DEFAULT 'GBP',
  payment_method text, -- 'stripe', 'card', 'bank_transfer', etc.
  payment_provider_id text, -- Stripe payment intent ID, etc.
  status text NOT NULL, -- 'pending', 'processing', 'completed', 'failed', 'cancelled'
  platform_fee_amount numeric(10,2) DEFAULT 0,
  error_message text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE payment_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own transactions"
  ON payment_transactions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Master admin can view all transactions"
  ON payment_transactions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE INDEX IF NOT EXISTS idx_payment_transactions_user_id ON payment_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_booking_id ON payment_transactions(booking_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status ON payment_transactions(status);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_type ON payment_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_created_at ON payment_transactions(created_at DESC);

-- Refunds Table
CREATE TABLE IF NOT EXISTS refunds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  transaction_id uuid REFERENCES payment_transactions(id) ON DELETE SET NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  amount numeric(10,2) NOT NULL,
  reason text NOT NULL,
  status text DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'rejected'
  processed_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  processed_at timestamptz,
  rejection_reason text,
  refund_provider_id text, -- Stripe refund ID, etc.
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE refunds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own refunds"
  ON refunds FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Master admin can manage refunds"
  ON refunds FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE INDEX IF NOT EXISTS idx_refunds_user_id ON refunds(user_id);
CREATE INDEX IF NOT EXISTS idx_refunds_booking_id ON refunds(booking_id);
CREATE INDEX IF NOT EXISTS idx_refunds_status ON refunds(status);

-- Payouts Table
CREATE TABLE IF NOT EXISTS payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  amount numeric(10,2) NOT NULL,
  currency text DEFAULT 'GBP',
  status text DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'
  payout_method text, -- 'bank_transfer', 'stripe', etc.
  payout_provider_id text, -- Stripe payout ID, etc.
  scheduled_date date,
  processed_at timestamptz,
  error_message text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE payouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Vendors can view own payouts"
  ON payouts FOR SELECT
  TO authenticated
  USING (auth.uid() = vendor_id);

CREATE POLICY "Master admin can view all payouts"
  ON payouts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE POLICY "Master admin can update payouts"
  ON payouts FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE INDEX IF NOT EXISTS idx_payouts_vendor_id ON payouts(vendor_id);
CREATE INDEX IF NOT EXISTS idx_payouts_status ON payouts(status);
CREATE INDEX IF NOT EXISTS idx_payouts_scheduled_date ON payouts(scheduled_date);

-- Payment Errors Table
CREATE TABLE IF NOT EXISTS payment_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id uuid REFERENCES payment_transactions(id) ON DELETE SET NULL,
  booking_id uuid REFERENCES bookings(id) ON DELETE SET NULL,
  user_id uuid REFERENCES profiles(id) ON DELETE SET NULL,
  error_type text NOT NULL, -- 'card_declined', 'insufficient_funds', 'network_error', 'provider_error', etc.
  error_code text,
  error_message text NOT NULL,
  error_details jsonb DEFAULT '{}'::jsonb,
  is_resolved boolean DEFAULT false,
  resolved_by uuid REFERENCES profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  resolution_notes text,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE payment_errors ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own payment errors"
  ON payment_errors FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Master admin can view all payment errors"
  ON payment_errors FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE POLICY "Master admin can update payment errors"
  ON payment_errors FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

CREATE INDEX IF NOT EXISTS idx_payment_errors_user_id ON payment_errors(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_errors_resolved ON payment_errors(is_resolved);
CREATE INDEX IF NOT EXISTS idx_payment_errors_type ON payment_errors(error_type);
CREATE INDEX IF NOT EXISTS idx_payment_errors_created_at ON payment_errors(created_at DESC);

