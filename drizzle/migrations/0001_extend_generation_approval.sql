ALTER TABLE public.user_platform_access DROP CONSTRAINT valid_receipt_platforms;
ALTER TABLE public.user_platform_access ADD CONSTRAINT valid_receipt_platforms CHECK (platforms <@ ARRAY['bitcoin','binance','cashapp','paypal','coinbase','crypto.com','wellsfargo','bofa','chase','revolut','bybit','bitget','metamask','trustwallet','sms','email','boarding_pass']::text[]);
ALTER TABLE public.mock_transactions ADD COLUMN channel text NOT NULL DEFAULT 'email';
CREATE OR REPLACE FUNCTION public.enforce_mock_send_access() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.channel NOT IN ('sms', 'email') THEN
    RAISE EXCEPTION 'Invalid delivery channel';
  END IF;
  IF NOT NEW.channel = ANY(coalesce((SELECT platforms FROM public.user_platform_access WHERE user_id = NEW.user_id), ARRAY['bitcoin','binance','cashapp','paypal']::text[])) THEN
    RAISE EXCEPTION 'Not available at the moment. Contact admin.';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER enforce_mock_send_access BEFORE INSERT OR UPDATE ON public.mock_transactions FOR EACH ROW EXECUTE FUNCTION public.enforce_mock_send_access();