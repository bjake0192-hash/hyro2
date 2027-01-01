/*
  Bookings:
  - clients cannot change money/payment/status fields directly
  - legitimate status changes go through transition_booking_status
  - overlapping pending/confirmed bookings are rejected
  - existing completed test overlaps are left untouched
*/

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Cancel nothing automatically; completed historical overlaps stay as-is.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM bookings b1
    JOIN bookings b2
      ON b1.listing_id = b2.listing_id
     AND b1.id < b2.id
     AND b1.start_date <= b2.end_date
     AND b2.start_date <= b1.end_date
    WHERE b1.status IN ('pending', 'confirmed')
      AND b2.status IN ('pending', 'confirmed')
  ) THEN
    RAISE EXCEPTION 'Cannot add overlap constraint: pending/confirmed bookings already overlap';
  END IF;
END;
$$;

ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS bookings_no_overlapping_active;

ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_no_overlapping_active
  EXCLUDE USING gist (
    listing_id WITH =,
    daterange(start_date, end_date, '[]') WITH &&
  )
  WHERE (status IN ('pending', 'confirmed'));

CREATE OR REPLACE FUNCTION public.protect_booking_writes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  listing_owner uuid;
BEGIN
  IF public.is_service_role() OR public.is_staff() OR session_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    SELECT owner_id INTO listing_owner FROM listings WHERE id = NEW.listing_id;
    IF listing_owner IS NULL THEN
      RAISE EXCEPTION 'Listing not found';
    END IF;

    -- Manual / service bookings created by the listing owner.
    IF auth.uid() = listing_owner AND NEW.owner_id = listing_owner AND NEW.renter_id = listing_owner THEN
      IF NEW.payment_status NOT IN ('manual', 'service', 'free') THEN
        RAISE EXCEPTION 'Owner-created bookings must use manual, service, or free payment status';
      END IF;
      NEW.status := COALESCE(NEW.status, 'confirmed');
      RETURN NEW;
    END IF;

    IF NEW.renter_id IS DISTINCT FROM auth.uid() THEN
      RAISE EXCEPTION 'Renters can only create their own bookings';
    END IF;
    IF NEW.owner_id IS DISTINCT FROM listing_owner THEN
      RAISE EXCEPTION 'Booking owner must match the listing owner';
    END IF;

    -- Paid card bookings must be inserted by trusted server code after Stripe verification.
    IF NEW.payment_status = 'paid' AND COALESCE(NEW.total_amount, 0) > 0 THEN
      RAISE EXCEPTION 'Paid bookings must be created by the payment confirmation service';
    END IF;

    IF COALESCE(NEW.total_amount, 0) <= 0 THEN
      NEW.payment_status := COALESCE(NEW.payment_status, 'free');
      NEW.status := COALESCE(NEW.status, 'confirmed');
    ELSE
      NEW.payment_status := 'pending';
      NEW.status := 'pending';
    END IF;

    NEW.platform_fee_percentage := COALESCE(NEW.platform_fee_percentage, 10);
    NEW.platform_fee_amount := ROUND((COALESCE(NEW.total_amount, 0) * NEW.platform_fee_percentage / 100)::numeric, 2);
    RETURN NEW;
  END IF;

  -- Updates by renters/owners/children: freeze money, payment, parties, and dates.
  NEW.listing_id := OLD.listing_id;
  NEW.renter_id := OLD.renter_id;
  NEW.owner_id := OLD.owner_id;
  NEW.start_date := OLD.start_date;
  NEW.end_date := OLD.end_date;
  NEW.total_amount := OLD.total_amount;
  NEW.subtotal := OLD.subtotal;
  NEW.tax_amount := OLD.tax_amount;
  NEW.discount_amount := OLD.discount_amount;
  NEW.discount_code_id := OLD.discount_code_id;
  NEW.platform_fee_percentage := OLD.platform_fee_percentage;
  NEW.platform_fee_amount := OLD.platform_fee_amount;
  NEW.stripe_payment_intent_id := OLD.stripe_payment_intent_id;
  NEW.stripe_session_id := OLD.stripe_session_id;
  NEW.payment_status := OLD.payment_status;

  IF NEW.status IS DISTINCT FROM OLD.status
     AND current_setting('hyro.allow_booking_transition', true) IS DISTINCT FROM 'on' THEN
    RAISE EXCEPTION 'Booking status can only be changed through transition_booking_status';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_booking_writes ON public.bookings;
CREATE TRIGGER protect_booking_writes
  BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_booking_writes();

REVOKE ALL ON FUNCTION public.protect_booking_writes() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.transition_booking_status(
  p_booking_id uuid,
  p_status text,
  p_reason text DEFAULT NULL
)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  booking_row public.bookings;
  actor uuid := auth.uid();
BEGIN
  SELECT * INTO booking_row FROM bookings WHERE id = p_booking_id;
  IF booking_row.id IS NULL THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF p_status NOT IN ('pending', 'confirmed', 'completed', 'cancelled') THEN
    RAISE EXCEPTION 'Unsupported booking status';
  END IF;

  IF NOT (
    public.is_service_role()
    OR public.is_staff()
    OR actor = booking_row.owner_id
    OR actor = booking_row.renter_id
    OR actor = booking_row.assigned_to
  ) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  IF NOT (public.is_service_role() OR public.is_staff()) THEN
    IF p_status = 'confirmed' AND actor IS DISTINCT FROM booking_row.owner_id THEN
      RAISE EXCEPTION 'Only the owner can confirm a booking';
    END IF;
    IF p_status = 'completed' AND actor IS DISTINCT FROM booking_row.owner_id AND actor IS DISTINCT FROM booking_row.assigned_to THEN
      RAISE EXCEPTION 'Only the owner can complete a booking';
    END IF;
    IF p_status = 'cancelled' AND actor IS DISTINCT FROM booking_row.owner_id AND actor IS DISTINCT FROM booking_row.renter_id THEN
      RAISE EXCEPTION 'Only the renter or owner can cancel a booking';
    END IF;
    IF booking_row.status = 'cancelled' THEN
      RAISE EXCEPTION 'Cancelled bookings cannot change status';
    END IF;
    IF booking_row.status = 'completed' AND p_status <> 'completed' THEN
      RAISE EXCEPTION 'Completed bookings cannot change status';
    END IF;
  END IF;

  PERFORM set_config('hyro.allow_booking_transition', 'on', true);

  UPDATE bookings
  SET
    status = p_status,
    vendor_cancellation_reason = CASE
      WHEN p_status = 'cancelled' AND actor = booking_row.owner_id THEN COALESCE(p_reason, vendor_cancellation_reason)
      ELSE vendor_cancellation_reason
    END,
    cancelled_at = CASE WHEN p_status = 'cancelled' THEN NOW() ELSE cancelled_at END,
    cancelled_by = CASE WHEN p_status = 'cancelled' THEN actor ELSE cancelled_by END,
    updated_at = NOW()
  WHERE id = p_booking_id
  RETURNING * INTO booking_row;

  RETURN booking_row;
END;
$$;

REVOKE ALL ON FUNCTION public.transition_booking_status(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_booking_status(uuid, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_zero_amount_booking(p_booking jsonb)
RETURNS public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  inserted public.bookings;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF COALESCE((p_booking->>'total_amount')::numeric, 0) > 0 THEN
    RAISE EXCEPTION 'Zero-amount booking required';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM listings
    WHERE id = (p_booking->>'listing_id')::uuid
      AND owner_id = (p_booking->>'owner_id')::uuid
  ) THEN
    RAISE EXCEPTION 'Booking owner must match the listing owner';
  END IF;

  INSERT INTO bookings (
    listing_id, renter_id, owner_id, start_date, end_date, total_amount, status,
    delivery_address, delivery_notes, extras, subtotal, tax_amount, payment_status,
    delivery_latitude, delivery_longitude, customer_name, customer_company,
    customer_vat_number, customer_phone, customer_email, discount_code_id,
    discount_amount, listing_name, will_collect
  ) VALUES (
    (p_booking->>'listing_id')::uuid,
    auth.uid(),
    (p_booking->>'owner_id')::uuid,
    (p_booking->>'start_date')::date,
    (p_booking->>'end_date')::date,
    0,
    'confirmed',
    p_booking->>'delivery_address',
    p_booking->>'delivery_notes',
    COALESCE(p_booking->'extras', '[]'::jsonb),
    COALESCE((p_booking->>'subtotal')::numeric, 0),
    COALESCE((p_booking->>'tax_amount')::numeric, 0),
    'free',
    NULLIF(p_booking->>'delivery_latitude', '')::numeric,
    NULLIF(p_booking->>'delivery_longitude', '')::numeric,
    p_booking->>'customer_name',
    p_booking->>'customer_company',
    p_booking->>'customer_vat_number',
    p_booking->>'customer_phone',
    p_booking->>'customer_email',
    NULLIF(p_booking->>'discount_code_id', '')::uuid,
    COALESCE((p_booking->>'discount_amount')::numeric, 0),
    p_booking->>'listing_name',
    COALESCE((p_booking->>'will_collect')::boolean, false)
  )
  RETURNING * INTO inserted;

  RETURN inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.create_zero_amount_booking(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_zero_amount_booking(jsonb) TO authenticated, service_role;
