ALTER TABLE public.withdrawals
  ADD COLUMN IF NOT EXISTS tier_usd integer;

ALTER TABLE public.withdrawals
  DROP CONSTRAINT IF EXISTS withdrawals_tier_usd_check;

ALTER TABLE public.withdrawals
  ADD CONSTRAINT withdrawals_tier_usd_check
  CHECK (tier_usd IS NULL OR tier_usd > 0);

DROP FUNCTION IF EXISTS public.request_flash_withdrawal(text, text, integer, text, text);

CREATE FUNCTION public.request_flash_withdrawal(
  _network_key text,
  _destination_wallet text,
  _tier_usd integer,
  _token_amount numeric,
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

  IF _tier_usd IS NULL OR _tier_usd <= 0
    OR _token_amount IS NULL
    OR NOT (_token_amount > 0)
    OR _token_amount::text !~ '^[0-9]+(\.[0-9]{1,18})?$' THEN
    RAISE EXCEPTION 'A valid package value and converted token amount are required.';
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
  WHERE (tiers.value ->> 'amount')::integer = _tier_usd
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
    tier_usd,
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
    _token_amount::text,
    _tier_usd,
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

REVOKE ALL ON FUNCTION public.request_flash_withdrawal(text, text, integer, numeric, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_flash_withdrawal(text, text, integer, numeric, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
