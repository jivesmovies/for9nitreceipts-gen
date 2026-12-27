CREATE TABLE IF NOT EXISTS public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id)
);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.platform_settings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.platform_settings TO authenticated;

DROP POLICY IF EXISTS platform_settings_admin_select ON public.platform_settings;
CREATE POLICY platform_settings_admin_select
  ON public.platform_settings
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS platform_settings_admin_insert ON public.platform_settings;
CREATE POLICY platform_settings_admin_insert
  ON public.platform_settings
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS platform_settings_admin_update ON public.platform_settings;
CREATE POLICY platform_settings_admin_update
  ON public.platform_settings
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS platform_settings_admin_delete ON public.platform_settings;
CREATE POLICY platform_settings_admin_delete
  ON public.platform_settings
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE TABLE IF NOT EXISTS public.platform_secrets (
  key text PRIMARY KEY CHECK (key = 'flash_readonly_rpc_url'),
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.platform_secrets FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.platform_secrets TO service_role;

CREATE OR REPLACE FUNCTION public.admin_save_readonly_token_config(
  _contract_address text,
  _network_name text,
  _rpc_url text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _rpc text := NULLIF(btrim(_rpc_url), '');
  _network text := btrim(_network_name);
  _contract text := btrim(_contract_address);
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Only admins can update token connection settings';
  END IF;

  IF _contract IS NULL OR _contract !~ '^0x[0-9A-Fa-f]{40}$' THEN
    RAISE EXCEPTION 'Enter a valid EVM contract address';
  END IF;

  IF _network IS NULL OR _network = '' OR length(_network) > 80 THEN
    RAISE EXCEPTION 'Network name is required and must be 80 characters or fewer';
  END IF;

  IF _rpc IS NOT NULL THEN
    IF length(_rpc) > 2048 OR _rpc !~ '^https://[^[:space:]]+$' THEN
      RAISE EXCEPTION 'RPC URL must be a valid HTTPS endpoint';
    END IF;

    INSERT INTO public.platform_secrets (key, value, updated_at)
    VALUES ('flash_readonly_rpc_url', _rpc, now())
    ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at;
  ELSIF NOT EXISTS (
    SELECT 1 FROM public.platform_secrets WHERE key = 'flash_readonly_rpc_url'
  ) THEN
    RAISE EXCEPTION 'Enter an RPC URL to configure the connection';
  END IF;

  INSERT INTO public.platform_settings (key, value, updated_at, updated_by)
  VALUES (
    'flash_readonly_token',
    jsonb_build_object(
      'contract_address', _contract,
      'network_name', _network,
      'rpc_configured', true
    ),
    now(),
    auth.uid()
  )
  ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value,
        updated_at = EXCLUDED.updated_at,
        updated_by = EXCLUDED.updated_by;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_save_readonly_token_config(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_save_readonly_token_config(text, text, text) TO authenticated;
