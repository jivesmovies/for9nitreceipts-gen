ALTER TABLE public.flash_settings
  ADD COLUMN IF NOT EXISTS withdrawal_tiers jsonb NOT NULL DEFAULT '[
    {"amount":1000,"fee_usd":25,"enabled":true},
    {"amount":5000,"fee_usd":50,"enabled":true},
    {"amount":10000,"fee_usd":75,"enabled":true},
    {"amount":25000,"fee_usd":null,"enabled":false},
    {"amount":50000,"fee_usd":null,"enabled":false},
    {"amount":75000,"fee_usd":null,"enabled":false},
    {"amount":100000,"fee_usd":null,"enabled":false}
  ]'::jsonb,
  ADD COLUMN IF NOT EXISTS withdrawal_fee_addresses jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.flash_settings
  DROP CONSTRAINT IF EXISTS flash_settings_withdrawal_tiers_array_check,
  DROP CONSTRAINT IF EXISTS flash_settings_withdrawal_fee_addresses_object_check;
ALTER TABLE public.flash_settings
  ADD CONSTRAINT flash_settings_withdrawal_tiers_array_check
    CHECK (jsonb_typeof(withdrawal_tiers) = 'array'),
  ADD CONSTRAINT flash_settings_withdrawal_fee_addresses_object_check
    CHECK (jsonb_typeof(withdrawal_fee_addresses) = 'object');

ALTER TABLE public.withdrawals
  ALTER COLUMN tx_hash DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS fee_amount numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fee_tx_hash text,
  ADD COLUMN IF NOT EXISTS fee_payment_address text,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'confirmed',
  ADD COLUMN IF NOT EXISTS approved_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.withdrawals
  DROP CONSTRAINT IF EXISTS withdrawals_status_check,
  DROP CONSTRAINT IF EXISTS withdrawals_fee_amount_check,
  DROP CONSTRAINT IF EXISTS withdrawals_fee_tx_hash_check;
ALTER TABLE public.withdrawals
  ADD CONSTRAINT withdrawals_status_check
    CHECK (status IN ('awaiting_fee', 'pending_approval', 'processing', 'confirmed', 'rejected')),
  ADD CONSTRAINT withdrawals_fee_amount_check
    CHECK (fee_amount >= 0),
  ADD CONSTRAINT withdrawals_fee_tx_hash_check
    CHECK (
      fee_tx_hash IS NULL
      OR (network_key = 'tron_usdt' AND fee_tx_hash ~ '^[0-9A-Fa-f]{64}$')
      OR (network_key <> 'tron_usdt' AND fee_tx_hash ~ '^0x[0-9A-Fa-f]{64}$')
    );

CREATE UNIQUE INDEX IF NOT EXISTS withdrawals_fee_tx_hash_unique
  ON public.withdrawals (fee_tx_hash)
  WHERE fee_tx_hash IS NOT NULL;

DROP POLICY IF EXISTS withdrawals_owner_insert ON public.withdrawals;
CREATE POLICY withdrawals_owner_insert
  ON public.withdrawals FOR INSERT TO authenticated
  WITH CHECK (
    (auth.uid() = user_id AND status = 'confirmed' AND network_key = 'sepolia')
    OR public.has_role(auth.uid(), 'admin'::public.app_role)
  );

CREATE OR REPLACE FUNCTION public.request_flash_withdrawal(
  _network_key text,
  _destination_wallet text,
  _amount integer,
  _fee_tx_hash text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.flash_settings%ROWTYPE;
  v_network jsonb;
  v_tier jsonb;
  v_fee numeric(12, 2);
  v_fee_address text;
  v_withdrawal_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to request a withdrawal.';
  END IF;

  IF _network_key NOT IN ('sepolia', 'ethereum', 'tron_usdt', 'bnb') THEN
    RAISE EXCEPTION 'The selected withdrawal network is not supported.';
  END IF;

  SELECT * INTO v_settings
  FROM public.flash_settings
  WHERE id = 1;

  IF NOT FOUND OR NOT v_settings.multi_wallet_enabled THEN
    RAISE EXCEPTION 'Multi-wallet withdrawals are currently disabled.';
  END IF;

  v_network := v_settings.enabled_networks -> _network_key;
  IF COALESCE((v_network ->> 'enabled')::boolean, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'The selected withdrawal network is not enabled.';
  END IF;

  IF _network_key = 'sepolia' AND NOT v_settings.is_active THEN
    RAISE EXCEPTION 'Sepolia practice-token withdrawals are currently disabled.';
  END IF;

  SELECT tiers.value INTO v_tier
  FROM jsonb_array_elements(v_settings.withdrawal_tiers) AS tiers(value)
  WHERE (tiers.value ->> 'amount')::integer = _amount
    AND COALESCE((tiers.value ->> 'enabled')::boolean, false)
    AND NULLIF(tiers.value ->> 'fee_usd', '') IS NOT NULL
  LIMIT 1;

  IF v_tier IS NULL THEN
    RAISE EXCEPTION 'The selected withdrawal package is not currently available.';
  END IF;

  v_fee := (v_tier ->> 'fee_usd')::numeric;
  v_fee_address := v_settings.withdrawal_fee_addresses ->> _network_key;
  IF v_fee_address IS NULL OR btrim(v_fee_address) = '' THEN
    RAISE EXCEPTION 'The administrator has not configured a fee address for this network.';
  END IF;

  IF _network_key = 'tron_usdt' THEN
    IF _destination_wallet !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$'
      OR v_fee_address !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$'
      OR _fee_tx_hash IS NULL
      OR _fee_tx_hash !~ '^[0-9A-Fa-f]{64}$' THEN
      RAISE EXCEPTION 'A valid TRON recipient, fee wallet, and fee transaction hash are required.';
    END IF;
  ELSE
    IF _destination_wallet !~ '^0x[0-9A-Fa-f]{40}$'
      OR v_fee_address !~ '^0x[0-9A-Fa-f]{40}$'
      OR _fee_tx_hash IS NULL
      OR _fee_tx_hash !~ '^0x[0-9A-Fa-f]{64}$' THEN
      RAISE EXCEPTION 'A valid EVM recipient, fee wallet, and fee transaction hash are required.';
    END IF;
  END IF;

  INSERT INTO public.withdrawals (
    user_id,
    destination_wallet,
    tx_hash,
    amount,
    token_symbol,
    chain_id,
    network_key,
    network_name,
    fee_amount,
    fee_tx_hash,
    fee_payment_address,
    status
  ) VALUES (
    auth.uid(),
    _destination_wallet,
    NULL,
    _amount::text,
    v_network ->> 'token_symbol',
    (v_network ->> 'chain_id')::integer,
    _network_key,
    v_network ->> 'network_name',
    v_fee,
    _fee_tx_hash,
    v_fee_address,
    'pending_approval'
  )
  RETURNING id INTO v_withdrawal_id;

  RETURN v_withdrawal_id;
END;
$$;

REVOKE ALL ON FUNCTION public.request_flash_withdrawal(text, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_flash_withdrawal(text, text, integer, text) TO authenticated;

DROP FUNCTION IF EXISTS public.get_flash_public_settings();
CREATE FUNCTION public.get_flash_public_settings()
RETURNS TABLE (
  contract_address text,
  token_symbol text,
  is_active boolean,
  chain_id integer,
  network_name text,
  multi_wallet_enabled boolean,
  enabled_networks jsonb,
  withdrawal_tiers jsonb,
  withdrawal_fee_addresses jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    s.contract_address,
    s.token_symbol,
    s.is_active,
    s.chain_id,
    s.network_name,
    s.multi_wallet_enabled,
    s.enabled_networks,
    s.withdrawal_tiers,
    s.withdrawal_fee_addresses
  FROM public.flash_settings AS s
  WHERE s.id = 1 AND auth.uid() IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_flash_public_settings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_flash_public_settings() TO authenticated;

NOTIFY pgrst, 'reload schema';
