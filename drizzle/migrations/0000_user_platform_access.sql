CREATE TABLE public.user_platform_access (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  platforms text[] NOT NULL DEFAULT ARRAY['bitcoin','binance','cashapp','paypal']::text[],
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT valid_receipt_platforms CHECK (platforms <@ ARRAY['bitcoin','binance','cashapp','paypal','coinbase','crypto.com','wellsfargo','bofa','chase','revolut','bybit','bitget','metamask','trustwallet']::text[])
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_platform_access TO authenticated;
GRANT ALL ON public.user_platform_access TO service_role;
ALTER TABLE public.user_platform_access ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Platform access: self or admin read" ON public.user_platform_access FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Platform access: admin manage" ON public.user_platform_access FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE OR REPLACE FUNCTION public.can_generate_platform(_platform text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND _platform = ANY(coalesce((SELECT platforms FROM public.user_platform_access WHERE user_id = auth.uid()), ARRAY['bitcoin','binance','cashapp','paypal']::text[]));
$$;
REVOKE ALL ON FUNCTION public.can_generate_platform(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_generate_platform(text) TO authenticated;
CREATE OR REPLACE FUNCTION public.spend_platform_credits(_platform text, _amount integer) RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_generate_platform(_platform) THEN
    RAISE EXCEPTION 'Not available at the moment. Contact admin.';
  END IF;
  RETURN public.spend_credits(_amount, 'Generated receipt: ' || _platform);
END;
$$;
REVOKE ALL ON FUNCTION public.spend_platform_credits(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.spend_platform_credits(text, integer) TO authenticated;
CREATE OR REPLACE FUNCTION public.enforce_receipt_platform_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.can_generate_platform(NEW.platform) THEN
    RAISE EXCEPTION 'Not available at the moment. Contact admin.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER enforce_receipt_platform_access BEFORE INSERT ON public.receipt_history FOR EACH ROW EXECUTE FUNCTION public.enforce_receipt_platform_access();
ALTER PUBLICATION supabase_realtime ADD TABLE public.user_platform_access;