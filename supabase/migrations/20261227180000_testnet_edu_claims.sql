CREATE TABLE IF NOT EXISTS public.flash_settings (
  id smallint PRIMARY KEY CHECK (id = 1),
  contract_address text,
  rpc_url text,
  token_symbol text NOT NULL DEFAULT 'EDU',
  is_active boolean NOT NULL DEFAULT false,
  chain_id integer NOT NULL DEFAULT 11155111 CHECK (chain_id = 11155111),
  network_name text NOT NULL DEFAULT 'Sepolia' CHECK (network_name = 'Sepolia'),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id),
  CONSTRAINT flash_settings_contract_address_check
    CHECK (contract_address IS NULL OR contract_address ~ '^0x[0-9A-Fa-f]{40}$'),
  CONSTRAINT flash_settings_rpc_url_check
    CHECK (rpc_url IS NULL OR (length(rpc_url) <= 2048 AND rpc_url ~ '^https://[^[:space:]]+$')),
  CONSTRAINT flash_settings_token_symbol_check
    CHECK (token_symbol ~ '^[A-Z][A-Z0-9]{0,7}$'),
  CONSTRAINT flash_settings_active_config_check
    CHECK (NOT is_active OR (contract_address IS NOT NULL AND rpc_url IS NOT NULL))
);

ALTER TABLE public.flash_settings
  DROP CONSTRAINT IF EXISTS flash_settings_token_symbol_check;
ALTER TABLE public.flash_settings
  ADD CONSTRAINT flash_settings_token_symbol_check
  CHECK (token_symbol ~ '^[A-Z][A-Z0-9]{0,7}$');

INSERT INTO public.flash_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.flash_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.flash_settings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.flash_settings TO authenticated;

DROP POLICY IF EXISTS flash_settings_admin_select ON public.flash_settings;
CREATE POLICY flash_settings_admin_select
  ON public.flash_settings FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS flash_settings_admin_insert ON public.flash_settings;
CREATE POLICY flash_settings_admin_insert
  ON public.flash_settings FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS flash_settings_admin_update ON public.flash_settings;
CREATE POLICY flash_settings_admin_update
  ON public.flash_settings FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS flash_settings_admin_delete ON public.flash_settings;
CREATE POLICY flash_settings_admin_delete
  ON public.flash_settings FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.get_flash_public_settings()
RETURNS TABLE (
  contract_address text,
  token_symbol text,
  is_active boolean,
  chain_id integer,
  network_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT s.contract_address, s.token_symbol, s.is_active, s.chain_id, s.network_name
  FROM public.flash_settings AS s
  WHERE s.id = 1 AND auth.uid() IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_flash_public_settings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_flash_public_settings() TO authenticated;

CREATE TABLE IF NOT EXISTS public.withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  destination_wallet text NOT NULL CHECK (destination_wallet ~ '^0x[0-9A-Fa-f]{40}$'),
  tx_hash text NOT NULL UNIQUE CHECK (tx_hash ~ '^0x[0-9A-Fa-f]{64}$'),
  amount text NOT NULL
    CHECK (
      length(amount) <= 50
      AND amount ~ '^(?:0|[1-9][0-9]*)(?:\.[0-9]{1,18})?$'
      AND amount::numeric > 0
    ),
  token_symbol text NOT NULL DEFAULT 'EDU',
  chain_id integer NOT NULL DEFAULT 11155111 CHECK (chain_id = 11155111),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.withdrawals
  DROP CONSTRAINT IF EXISTS withdrawals_token_symbol_check;
ALTER TABLE public.withdrawals
  ADD CONSTRAINT withdrawals_token_symbol_check
  CHECK (token_symbol ~ '^[A-Z][A-Z0-9]{0,7}$');

ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.withdrawals FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.withdrawals TO authenticated;

DROP POLICY IF EXISTS withdrawals_owner_select ON public.withdrawals;
CREATE POLICY withdrawals_owner_select
  ON public.withdrawals FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS withdrawals_owner_insert ON public.withdrawals;
CREATE POLICY withdrawals_owner_insert
  ON public.withdrawals FOR INSERT TO authenticated
  WITH CHECK (
    (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::public.app_role))
    AND chain_id = 11155111
    AND token_symbol ~ '^[A-Z][A-Z0-9]{0,7}$'
  );

DROP POLICY IF EXISTS withdrawals_admin_update ON public.withdrawals;
CREATE POLICY withdrawals_admin_update
  ON public.withdrawals FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS withdrawals_admin_delete ON public.withdrawals;
CREATE POLICY withdrawals_admin_delete
  ON public.withdrawals FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));
