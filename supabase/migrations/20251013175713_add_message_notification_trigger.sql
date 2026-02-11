/*
  # Add Message Notification Trigger

  1. New Functions
    - `create_message_notification` - Function to create a notification when a new message is sent
  
  2. New Triggers
    - Trigger on messages INSERT to automatically create notifications
  
  3. Changes
    - When a message is inserted, automatically create a notification for the receiver
    - Notification includes sender's name and message preview
    - This ensures chat messages appear in the notification panel and badge count
*/

-- Function to create a notification when a message is sent
CREATE OR REPLACE FUNCTION create_message_notification()
RETURNS TRIGGER AS $$
DECLARE
  sender_name text;
  message_preview text;
BEGIN
  -- Get the sender's name
  SELECT COALESCE(full_name, 'Someone') INTO sender_name
  FROM profiles
  WHERE id = NEW.sender_id;

  -- Create a preview of the message (first 50 characters)
  message_preview := CASE
    WHEN length(NEW.content) > 50
    THEN substring(NEW.content, 1, 50) || '...'
    ELSE NEW.content
  END;

  -- Insert notification for the receiver
  INSERT INTO notifications (
    user_id,
    type,
    title,
    message,
    related_id,
    is_read,
    created_at
  ) VALUES (
    NEW.receiver_id,
    'message',
    'New message from ' || sender_name,
    message_preview,
    NEW.booking_id,
    false,
    NOW()
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger to run after message insert
DROP TRIGGER IF EXISTS message_notification_trigger ON messages;
CREATE TRIGGER message_notification_trigger
  AFTER INSERT ON messages
  FOR EACH ROW
  EXECUTE FUNCTION create_message_notification();
