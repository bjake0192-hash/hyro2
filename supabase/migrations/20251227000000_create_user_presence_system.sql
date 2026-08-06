/*
  # User Presence (Realtime Online + Active Last 24h)

  This migration adds a lightweight presence table that is updated by clients
  via a SECURITY DEFINER function. Admin can query it to see:
  - who is online "now" (recent heartbeat)
  - who has been active in the last 24 hours

  It also enables realtime replication for the presence table so the admin UI
  can subscribe and update live.
*/

-- Presence table (1 row per user)
CREATE TABLE IF NOT EXISTS public.user_presence (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_presence ENABLE ROW LEVEL SECURITY;

-- Users can read their own presence row
CREATE POLICY "Users can view own presence"
  ON public.user_presence
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- Master admin can view all presence rows
CREATE POLICY "Master admin can view all presence"
  ON public.user_presence
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
      AND profiles.is_master_admin = true
    )
  );

-- Allow users to upsert their own presence row as a fallback (RPC is preferred).
-- Restrict last_seen_at to be reasonably close to now to avoid abuse.
CREATE POLICY "Users can upsert own presence (restricted)"
  ON public.user_presence
  FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND last_seen_at <= (now() + interval '5 minutes')
  );

CREATE POLICY "Users can update own presence (restricted)"
  ON public.user_presence
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND last_seen_at <= (now() + interval '5 minutes')
  );

-- Helpful index for active/online queries
CREATE INDEX IF NOT EXISTS idx_user_presence_last_seen_at ON public.user_presence(last_seen_at DESC);

-- RPC: server-stamped heartbeat (preferred by the frontend)
CREATE OR REPLACE FUNCTION public.touch_user_presence()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_presence (user_id, last_seen_at, updated_at)
  VALUES (auth.uid(), now(), now())
  ON CONFLICT (user_id)
  DO UPDATE SET
    last_seen_at = EXCLUDED.last_seen_at,
    updated_at = EXCLUDED.updated_at;
END;
$$;

REVOKE ALL ON FUNCTION public.touch_user_presence() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.touch_user_presence() TO authenticated;

-- Enable realtime on presence table (for admin live updates)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'user_presence'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.user_presence;
  END IF;
END $$;

