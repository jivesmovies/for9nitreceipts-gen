ALTER TABLE public.user_platform_access
  ALTER COLUMN platforms SET DEFAULT ARRAY[
    'bitcoin', 'binance', 'cashapp', 'paypal', 'coinbase', 'crypto.com',
    'wellsfargo', 'bofa', 'chase', 'revolut', 'bybit', 'bitget',
    'metamask', 'trustwallet', 'sms', 'email', 'boarding_pass'
  ]::text[];

ALTER TABLE public.mock_transactions
  ADD COLUMN IF NOT EXISTS message text;

CREATE OR REPLACE FUNCTION public.can_generate_platform(_platform text)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR _platform = ANY(
        COALESCE(
          (SELECT platforms FROM public.user_platform_access WHERE user_id = auth.uid()),
          ARRAY[
            'bitcoin', 'binance', 'cashapp', 'paypal', 'coinbase', 'crypto.com',
            'wellsfargo', 'bofa', 'chase', 'revolut', 'bybit', 'bitget',
            'metamask', 'trustwallet', 'sms', 'email', 'boarding_pass'
          ]::text[]
        )
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.enforce_mock_send_access()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  allowed_platforms text[];
BEGIN
  IF NEW.channel NOT IN ('sms', 'email') THEN
    RAISE EXCEPTION 'Invalid delivery channel';
  END IF;
  IF public.has_role(NEW.user_id, 'admin'::public.app_role) THEN
    RETURN NEW;
  END IF;
  SELECT platforms INTO allowed_platforms
  FROM public.user_platform_access
  WHERE user_id = NEW.user_id;
  IF NOT NEW.channel = ANY(
    COALESCE(
      allowed_platforms,
      ARRAY[
        'bitcoin', 'binance', 'cashapp', 'paypal', 'coinbase', 'crypto.com',
        'wellsfargo', 'bofa', 'chase', 'revolut', 'bybit', 'bitget',
        'metamask', 'trustwallet', 'sms', 'email', 'boarding_pass'
      ]::text[]
    )
  ) THEN
    RAISE EXCEPTION 'Not available at the moment. Contact admin.';
  END IF;
  RETURN NEW;
END;
$$;
