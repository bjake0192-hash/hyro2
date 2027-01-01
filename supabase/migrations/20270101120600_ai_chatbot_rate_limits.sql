-- Durable counters for ai-chatbot abuse protection.
-- Edge functions are stateless, so limits live in Postgres and are written with the service role.

CREATE TABLE IF NOT EXISTS public.ai_chatbot_usage (
  bucket_key text NOT NULL,
  window_kind text NOT NULL CHECK (window_kind IN ('minute', 'day')),
  window_start timestamptz NOT NULL,
  request_count integer NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket_key, window_kind, window_start)
);

ALTER TABLE public.ai_chatbot_usage ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ai_chatbot_usage FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.ai_chatbot_usage TO service_role;

CREATE OR REPLACE FUNCTION public.consume_ai_chatbot_quota(
  p_bucket_key text,
  p_minute_limit integer,
  p_day_limit integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  minute_start timestamptz := date_trunc('minute', now());
  day_start timestamptz := date_trunc('day', now());
  minute_count integer;
  day_count integer;
BEGIN
  IF p_bucket_key IS NULL OR length(p_bucket_key) < 3 THEN
    RAISE EXCEPTION 'Invalid rate limit key';
  END IF;

  INSERT INTO public.ai_chatbot_usage (bucket_key, window_kind, window_start, request_count)
  VALUES (p_bucket_key, 'minute', minute_start, 1)
  ON CONFLICT (bucket_key, window_kind, window_start)
  DO UPDATE SET request_count = public.ai_chatbot_usage.request_count + 1
  RETURNING request_count INTO minute_count;

  INSERT INTO public.ai_chatbot_usage (bucket_key, window_kind, window_start, request_count)
  VALUES (p_bucket_key, 'day', day_start, 1)
  ON CONFLICT (bucket_key, window_kind, window_start)
  DO UPDATE SET request_count = public.ai_chatbot_usage.request_count + 1
  RETURNING request_count INTO day_count;

  DELETE FROM public.ai_chatbot_usage
  WHERE window_start < now() - interval '2 days';

  RETURN jsonb_build_object(
    'allowed', minute_count <= p_minute_limit AND day_count <= p_day_limit,
    'minute_count', minute_count,
    'day_count', day_count,
    'minute_limit', p_minute_limit,
    'day_limit', p_day_limit
  );
END;
$$;

REVOKE ALL ON FUNCTION public.consume_ai_chatbot_quota(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_ai_chatbot_quota(text, integer, integer) TO service_role;
