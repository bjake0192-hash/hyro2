/*
  # Remove Message Notification Trigger

  1. Changes
    - Remove the trigger that creates notifications for messages
    - Messages should only appear in the Messages panel (chat icon)
    - They should NOT create entries in the notifications table (bell icon)
  
  2. Notes
    - The Messages panel already tracks unread messages via the messages table
    - The chat icon badge count is based on unread messages
    - No need to duplicate this in the notifications system
*/

-- Drop the trigger
DROP TRIGGER IF EXISTS message_notification_trigger ON messages;

-- Drop the function
DROP FUNCTION IF EXISTS create_message_notification();
