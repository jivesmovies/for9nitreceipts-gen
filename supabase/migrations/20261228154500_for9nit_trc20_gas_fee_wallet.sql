ALTER TABLE public.flash_settings
  ADD COLUMN IF NOT EXISTS gas_fee_trc20_wallet text;

ALTER TABLE public.flash_settings
  DROP CONSTRAINT IF EXISTS flash_settings_gas_fee_trc20_wallet_check;

ALTER TABLE public.flash_settings
  ADD CONSTRAINT flash_settings_gas_fee_trc20_wallet_check
  CHECK (
    gas_fee_trc20_wallet IS NULL
    OR gas_fee_trc20_wallet = ''
    OR gas_fee_trc20_wallet ~ '^T[1-9A-HJ-NP-Za-km-z]{33}$'
  );

WITH wallet_candidates AS (
  SELECT
    s.id,
    COALESCE(
      NULLIF(btrim(s.withdrawal_fee_addresses ->> 'tron_usdt'), ''),
      NULLIF(btrim(s.withdrawal_fee_addresses ->> 'usdt_trc20'), ''),
      (
        SELECT NULLIF(btrim(w.value ->> 'usdt'), '')
        FROM public.app_settings AS w
        WHERE w.key = 'wallets'
      )
    ) AS address
  FROM public.flash_settings AS s
  WHERE s.id = 1
)
UPDATE public.flash_settings AS s
SET gas_fee_trc20_wallet = c.address
FROM wallet_candidates AS c
WHERE s.id = c.id
  AND NULLIF(btrim(s.gas_fee_trc20_wallet), '') IS NULL
  AND c.address ~ '^T[1-9A-HJ-NP-Za-km-z]{33}$';

ALTER TABLE public.withdrawals
  DROP CONSTRAINT IF EXISTS withdrawals_fee_tx_hash_check;

ALTER TABLE public.withdrawals
  ADD CONSTRAINT withdrawals_fee_tx_hash_check
  CHECK (
    fee_tx_hash IS NULL
    OR fee_tx_hash ~ '^[0-9A-Fa-f]{64}$'
    OR fee_tx_hash ~ '^0x[0-9A-Fa-f]{64}$'
  );

CREATE OR REPLACE FUNCTION public.request_flash_withdrawal(
  _network_key text,
  _destination_wallet text,
  _amount integer,
  _fee_tx_hash text,
  _fee_receipt_path text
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

  v_fee_address := NULLIF(btrim(v_settings.gas_fee_trc20_wallet), '');
  IF v_fee_address IS NULL OR v_fee_address !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$' THEN
    RAISE EXCEPTION 'The administrator has not configured a valid USDT-TRC20 gas fee wallet.';
  END IF;

  IF _fee_tx_hash IS NULL OR _fee_tx_hash !~ '^[0-9A-Fa-f]{64}$' THEN
    RAISE EXCEPTION 'A valid TRON transaction ID for the USDT-TRC20 fee payment is required.';
  END IF;

  IF _fee_receipt_path IS NULL
    OR left(_fee_receipt_path, length(auth.uid()::text || '/')) <> (auth.uid()::text || '/')
    OR substring(_fee_receipt_path from length(auth.uid()::text) + 2) NOT LIKE 'withdrawal-proof-%'
    OR position('/' IN substring(_fee_receipt_path from length(auth.uid()::text) + 2)) > 0 THEN
    RAISE EXCEPTION 'Upload your payment proof before submitting the withdrawal request.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM storage.objects
    WHERE bucket_id = 'deposit-receipts'
      AND name = _fee_receipt_path
  ) THEN
    RAISE EXCEPTION 'The uploaded payment proof could not be found.';
  END IF;

  IF _network_key = 'tron_usdt' THEN
    IF _destination_wallet !~ '^T[1-9A-HJ-NP-Za-km-z]{33}$' THEN
      RAISE EXCEPTION 'A valid TRON withdrawal recipient is required.';
    END IF;
  ELSE
    IF _destination_wallet !~ '^0x[0-9A-Fa-f]{40}$' THEN
      RAISE EXCEPTION 'A valid EVM withdrawal recipient is required.';
    END IF;
  END IF;

  v_fee := (v_tier ->> 'fee_usd')::numeric;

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
    fee_receipt_path,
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
    _fee_receipt_path,
    'pending_approval'
  )
  RETURNING id INTO v_withdrawal_id;

  RETURN v_withdrawal_id;
END;
$$;

REVOKE ALL ON FUNCTION public.request_flash_withdrawal(text, text, integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_flash_withdrawal(text, text, integer, text, text) TO authenticated;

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
  withdrawal_fee_addresses jsonb,
  gas_fee_trc20_wallet text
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
    COALESCE(
      (
        SELECT jsonb_build_object(
          'sepolia', CASE WHEN COALESCE((d.value ->> 'sepolia')::boolean, true) THEN '' ELSE COALESCE(w.value ->> 'sepolia', '') END,
          'ethereum', CASE WHEN COALESCE((d.value ->> 'eth')::boolean, false) THEN '' ELSE COALESCE(w.value ->> 'eth', '') END,
          'tron_usdt', CASE WHEN COALESCE((d.value ->> 'usdt')::boolean, false) THEN '' ELSE COALESCE(w.value ->> 'usdt', '') END,
          'bnb', CASE WHEN COALESCE((d.value ->> 'bnb')::boolean, true) THEN '' ELSE COALESCE(w.value ->> 'bnb', '') END
        )
        FROM public.app_settings AS w
        LEFT JOIN public.app_settings AS d ON d.key = 'wallets_disabled'
        WHERE w.key = 'wallets'
      ),
      jsonb_build_object('sepolia', '', 'ethereum', '', 'tron_usdt', '', 'bnb', '')
    ),
    s.gas_fee_trc20_wallet
  FROM public.flash_settings AS s
  WHERE s.id = 1 AND auth.uid() IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_flash_public_settings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_flash_public_settings() TO authenticated;

NOTIFY pgrst, 'reload schema';
