/*
  # Enable Realtime for Messages, Notifications, and Bookings

  1. Changes
    - Enable realtime replication for messages table
    - Enable realtime replication for notifications table
    - Enable realtime replication for bookings table
  
  2. Purpose
    - Allows real-time updates for chat messages
    - Enables live notification badge updates
    - Supports real-time booking status changes
*/

-- Enable realtime for messages
ALTER PUBLICATION supabase_realtime ADD TABLE messages;

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;

-- Enable realtime for bookings
ALTER PUBLICATION supabase_realtime ADD TABLE bookings;
