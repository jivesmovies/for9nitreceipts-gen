ALTER TABLE public.flash_settings
  ADD COLUMN IF NOT EXISTS multi_wallet_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS enabled_networks jsonb NOT NULL DEFAULT '{
    "sepolia":{"enabled":false,"contract_address":null,"chain_id":11155111,"network_name":"Sepolia (ETH Testnet)","token_symbol":"EDU","is_native":false},
    "ethereum":{"enabled":false,"contract_address":null,"chain_id":1,"network_name":"Ethereum Mainnet","token_symbol":"ETH","is_native":true},
    "tron_usdt":{"enabled":false,"contract_address":null,"chain_id":728126428,"network_name":"TRON Mainnet","token_symbol":"USDT","is_native":false},
    "bnb":{"enabled":false,"contract_address":null,"chain_id":56,"network_name":"BNB Smart Chain","token_symbol":"BNB","is_native":true}
  }'::jsonb;

ALTER TABLE public.flash_settings
  DROP CONSTRAINT IF EXISTS flash_settings_enabled_networks_object_check;
ALTER TABLE public.flash_settings
  ADD CONSTRAINT flash_settings_enabled_networks_object_check
  CHECK (jsonb_typeof(enabled_networks) = 'object');

ALTER TABLE public.withdrawals
  ADD COLUMN IF NOT EXISTS network_key text NOT NULL DEFAULT 'sepolia',
  ADD COLUMN IF NOT EXISTS network_name text NOT NULL DEFAULT 'Sepolia (ETH Testnet)';

ALTER TABLE public.withdrawals
  DROP CONSTRAINT IF EXISTS withdrawals_chain_id_check,
  DROP CONSTRAINT IF EXISTS withdrawals_destination_wallet_check,
  DROP CONSTRAINT IF EXISTS withdrawals_tx_hash_check,
  DROP CONSTRAINT IF EXISTS withdrawals_network_key_check;

ALTER TABLE public.withdrawals
  ADD CONSTRAINT withdrawals_network_key_check
    CHECK (network_key IN ('sepolia', 'ethereum', 'tron_usdt', 'bnb')),
  ADD CONSTRAINT withdrawals_chain_id_check
    CHECK (
      (network_key = 'sepolia' AND chain_id = 11155111)
      OR (network_key = 'ethereum' AND chain_id = 1)
      OR (network_key = 'tron_usdt' AND chain_id = 728126428)
      OR (network_key = 'bnb' AND chain_id = 56)
    ),
  ADD CONSTRAINT withdrawals_destination_wallet_check
    CHECK (
      (network_key = 'tron_usdt' AND destination_wallet ~ '^T[1-9A-HJ-NP-Za-km-z]{33}$')
      OR (network_key <> 'tron_usdt' AND destination_wallet ~ '^0x[0-9A-Fa-f]{40}$')
    ),
  ADD CONSTRAINT withdrawals_tx_hash_check
    CHECK (
      (network_key = 'tron_usdt' AND tx_hash ~ '^[0-9A-Fa-f]{64}$')
      OR (network_key <> 'tron_usdt' AND tx_hash ~ '^0x[0-9A-Fa-f]{64}$')
    );

DROP POLICY IF EXISTS withdrawals_owner_insert ON public.withdrawals;
CREATE POLICY withdrawals_owner_insert
  ON public.withdrawals FOR INSERT TO authenticated
  WITH CHECK (
    (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::public.app_role))
    AND network_key IN ('sepolia', 'ethereum', 'tron_usdt', 'bnb')
  );

DROP FUNCTION IF EXISTS public.get_flash_public_settings();
CREATE FUNCTION public.get_flash_public_settings()
RETURNS TABLE (
  contract_address text,
  token_symbol text,
  is_active boolean,
  chain_id integer,
  network_name text,
  multi_wallet_enabled boolean,
  enabled_networks jsonb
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
    s.enabled_networks
  FROM public.flash_settings AS s
  WHERE s.id = 1 AND auth.uid() IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_flash_public_settings() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_flash_public_settings() TO authenticated;

NOTIFY pgrst, 'reload schema';
