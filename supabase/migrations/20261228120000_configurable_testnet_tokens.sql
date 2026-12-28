ALTER TABLE public.flash_settings
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

ALTER TABLE public.flash_settings
  DROP CONSTRAINT IF EXISTS flash_settings_token_symbol_check;
ALTER TABLE public.flash_settings
  ADD CONSTRAINT flash_settings_token_symbol_check
  CHECK (token_symbol ~ '^[A-Z][A-Z0-9]{0,7}$');

ALTER TABLE public.withdrawals
  DROP CONSTRAINT IF EXISTS withdrawals_token_symbol_check;
ALTER TABLE public.withdrawals
  ADD CONSTRAINT withdrawals_token_symbol_check
  CHECK (token_symbol ~ '^[A-Z][A-Z0-9]{0,7}$');

GRANT SELECT, INSERT, UPDATE ON public.flash_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.withdrawals TO authenticated;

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

NOTIFY pgrst, 'reload schema';
