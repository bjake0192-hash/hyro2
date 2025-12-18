/*
  # Add Booking Notification Trigger

  1. New Functions
    - `create_booking_notification` - Function to create notifications when a new booking is created
  
  2. New Triggers
    - Trigger on bookings INSERT to automatically create notifications for both owner and renter
  
  3. Changes
    - When a booking is inserted, automatically create notifications for:
      - The listing owner (new booking received)
      - The renter (booking confirmation)
    - Notifications include listing details and booking dates
    - This ensures bookings appear in the notification panel and badge count
*/

-- Function to create notifications when a booking is created
CREATE OR REPLACE FUNCTION create_booking_notification()
RETURNS TRIGGER AS $$
DECLARE
  listing_title text;
  renter_name text;
BEGIN
  -- Get the listing title
  SELECT title INTO listing_title
  FROM listings
  WHERE id = NEW.listing_id;

  -- Get the renter's name
  SELECT COALESCE(full_name, 'Someone') INTO renter_name
  FROM profiles
  WHERE id = NEW.renter_id;

  -- Insert notification for the listing owner (someone booked their item)
  INSERT INTO notifications (
    user_id,
    type,
    title,
    message,
    related_id,
    is_read,
    created_at
  ) VALUES (
    NEW.owner_id,
    'booking',
    'New Booking Received',
    renter_name || ' has booked your "' || listing_title || '" from ' || 
    TO_CHAR(NEW.start_date, 'DD Mon YYYY') || ' to ' || TO_CHAR(NEW.end_date, 'DD Mon YYYY'),
    NEW.id,
    false,
    NOW()
  );

  -- Insert notification for the renter (booking confirmation)
  INSERT INTO notifications (
    user_id,
    type,
    title,
    message,
    related_id,
    is_read,
    created_at
  ) VALUES (
    NEW.renter_id,
    'booking',
    'Booking Confirmed',
    'Your booking for "' || listing_title || '" has been confirmed for ' || 
    TO_CHAR(NEW.start_date, 'DD Mon YYYY') || ' to ' || TO_CHAR(NEW.end_date, 'DD Mon YYYY'),
    NEW.id,
    false,
    NOW()
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to run after booking insert
DROP TRIGGER IF EXISTS booking_notification_trigger ON bookings;
CREATE TRIGGER booking_notification_trigger
  AFTER INSERT ON bookings
  FOR EACH ROW
  EXECUTE FUNCTION create_booking_notification();
