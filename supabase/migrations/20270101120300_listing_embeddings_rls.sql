/*
  listing_embeddings had RLS disabled and full anon CRUD.
  Chatbot search uses match_listings(); writes stay service-role only.
*/

ALTER TABLE public.listing_embeddings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.listing_embeddings FROM anon, authenticated;
GRANT SELECT ON TABLE public.listing_embeddings TO anon, authenticated;
GRANT ALL ON TABLE public.listing_embeddings TO service_role;

DROP POLICY IF EXISTS "Public can read embeddings for active listings" ON public.listing_embeddings;
CREATE POLICY "Public can read embeddings for active listings"
  ON public.listing_embeddings
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.listings
      WHERE listings.id = listing_embeddings.listing_id
        AND listings.status = 'active'
        AND listings.is_deleted = false
    )
  );

DROP POLICY IF EXISTS "Staff can manage listing embeddings" ON public.listing_embeddings;
CREATE POLICY "Staff can manage listing embeddings"
  ON public.listing_embeddings
  FOR ALL
  TO authenticated
  USING (public.is_staff())
  WITH CHECK (public.is_staff());

ALTER FUNCTION public.match_listings(vector, double precision, integer, text, text)
  SET search_path = public;
ALTER FUNCTION public.match_knowledge_base(vector, double precision, integer)
  SET search_path = public;

REVOKE ALL ON FUNCTION public.match_listings(vector, double precision, integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.match_knowledge_base(vector, double precision, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.match_listings(vector, double precision, integer, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.match_knowledge_base(vector, double precision, integer) TO anon, authenticated, service_role;
