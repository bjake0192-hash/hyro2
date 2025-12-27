-- Global commission settings (5-tier structure + effective date)
-- Stored as a singleton row (id=1) so the UI can upsert safely.

CREATE TABLE IF NOT EXISTS public.global_commission_settings (
  id integer PRIMARY KEY DEFAULT 1,
  tiers jsonb NOT NULL DEFAULT '[]'::jsonb,
  effective_from date NOT NULL DEFAULT CURRENT_DATE,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Ensure singleton row exists
INSERT INTO public.global_commission_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.global_commission_settings ENABLE ROW LEVEL SECURITY;

-- Master admins can manage global commission settings
DROP POLICY IF EXISTS "Master admins can read global commission settings" ON public.global_commission_settings;
CREATE POLICY "Master admins can read global commission settings"
ON public.global_commission_settings
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_master_admin = true
  )
);

DROP POLICY IF EXISTS "Master admins can update global commission settings" ON public.global_commission_settings;
CREATE POLICY "Master admins can update global commission settings"
ON public.global_commission_settings
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_master_admin = true
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_master_admin = true
  )
);

DROP POLICY IF EXISTS "Master admins can insert global commission settings" ON public.global_commission_settings;
CREATE POLICY "Master admins can insert global commission settings"
ON public.global_commission_settings
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_master_admin = true
  )
);

-- Business accounts can read global commission settings (needed to show commission on listing creation)
DROP POLICY IF EXISTS "Business users can read global commission settings" ON public.global_commission_settings;
CREATE POLICY "Business users can read global commission settings"
ON public.global_commission_settings
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_business = true
  )
);

