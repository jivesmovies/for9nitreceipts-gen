CREATE TABLE IF NOT EXISTS public.user_platform_access (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  platforms text[] NOT NULL DEFAULT ARRAY['bitcoin', 'binance', 'cashapp', 'paypal']::text[],
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_platform_access
  DROP CONSTRAINT IF EXISTS valid_receipt_platforms;
ALTER TABLE public.user_platform_access
  ADD CONSTRAINT valid_receipt_platforms
  CHECK (platforms <@ ARRAY[
    'bitcoin', 'binance', 'cashapp', 'paypal', 'coinbase', 'crypto.com',
    'wellsfargo', 'bofa', 'chase', 'revolut', 'bybit', 'bitget',
    'metamask', 'trustwallet', 'sms', 'email', 'boarding_pass'
  ]::text[]);
ALTER TABLE public.user_platform_access ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_platform_access TO authenticated, service_role;

DROP POLICY IF EXISTS "Platform access: self or admin read" ON public.user_platform_access;
DROP POLICY IF EXISTS "Platform access: admin manage" ON public.user_platform_access;
CREATE POLICY "Platform access: self or admin read"
  ON public.user_platform_access FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Platform access: admin manage"
  ON public.user_platform_access FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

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
          ARRAY['bitcoin', 'binance', 'cashapp', 'paypal']::text[]
        )
      )
    );
$$;
REVOKE ALL ON FUNCTION public.can_generate_platform(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_generate_platform(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.spend_platform_credits(_platform text, _amount integer)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.can_generate_platform(_platform) THEN
    RAISE EXCEPTION 'Not available at the moment. Contact admin.';
  END IF;
  RETURN public.spend_credits(_amount, 'Generated receipt: ' || _platform);
END;
$$;
REVOKE ALL ON FUNCTION public.spend_platform_credits(text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.spend_platform_credits(text, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_receipt_platform_access()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.can_generate_platform(NEW.platform) THEN
    RAISE EXCEPTION 'Not available at the moment. Contact admin.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS enforce_receipt_platform_access ON public.receipt_history;
CREATE TRIGGER enforce_receipt_platform_access
  BEFORE INSERT ON public.receipt_history
  FOR EACH ROW EXECUTE FUNCTION public.enforce_receipt_platform_access();

ALTER TABLE public.mock_transactions
  ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'email';
ALTER TABLE public.mock_transactions
  DROP CONSTRAINT IF EXISTS mock_transactions_channel_check;
ALTER TABLE public.mock_transactions
  ADD CONSTRAINT mock_transactions_channel_check CHECK (channel IN ('sms', 'email'));
ALTER TABLE public.mock_transactions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mock_transactions TO authenticated, service_role;

DROP POLICY IF EXISTS "Users can view own mock transactions" ON public.mock_transactions;
DROP POLICY IF EXISTS "Users can insert own mock transactions" ON public.mock_transactions;
DROP POLICY IF EXISTS "Users can update own mock transactions" ON public.mock_transactions;
DROP POLICY IF EXISTS "Mock transactions: admin full access" ON public.mock_transactions;
CREATE POLICY "Users can view own mock transactions"
  ON public.mock_transactions FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Mock transactions: admin full access"
  ON public.mock_transactions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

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
    COALESCE(allowed_platforms, ARRAY['bitcoin', 'binance', 'cashapp', 'paypal']::text[])
  ) THEN
    RAISE EXCEPTION 'Not available at the moment. Contact admin.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS enforce_mock_send_access ON public.mock_transactions;
CREATE TRIGGER enforce_mock_send_access
  BEFORE INSERT OR UPDATE ON public.mock_transactions
  FOR EACH ROW EXECUTE FUNCTION public.enforce_mock_send_access();

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipt-snapshots', 'receipt-snapshots', false)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

DROP POLICY IF EXISTS "Chat attachments: user upload own or admin" ON storage.objects;
DROP POLICY IF EXISTS "chat-attachments auth upload" ON storage.objects;
CREATE POLICY "Chat attachments: user upload own or admin"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'chat-attachments'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.has_role(auth.uid(), 'admin'::public.app_role)
    )
  );

DROP POLICY IF EXISTS "Avatars: admin full access" ON storage.objects;
CREATE POLICY "Avatars: admin full access"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'avatars' AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (bucket_id = 'avatars' AND public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Receipt snapshots: admin full access" ON storage.objects;
CREATE POLICY "Receipt snapshots: admin full access"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'receipt-snapshots' AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (bucket_id = 'receipt-snapshots' AND public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Deposit receipts: admin full access" ON storage.objects;
CREATE POLICY "Deposit receipts: admin full access"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'deposit-receipts' AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (bucket_id = 'deposit-receipts' AND public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Chat attachments: admin full access" ON storage.objects;
CREATE POLICY "Chat attachments: admin full access"
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'chat-attachments' AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (bucket_id = 'chat-attachments' AND public.has_role(auth.uid(), 'admin'::public.app_role));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.credit_transactions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.support_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.deposits TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.receipt_history TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;

DROP POLICY IF EXISTS "Profiles: admin full access" ON public.profiles;
CREATE POLICY "Profiles: admin full access"
  ON public.profiles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Tx: self insert" ON public.credit_transactions;
DROP POLICY IF EXISTS "Credit transactions: admin full access" ON public.credit_transactions;
CREATE POLICY "Credit transactions: admin full access"
  ON public.credit_transactions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Support messages: admin full access" ON public.support_messages;
CREATE POLICY "Support messages: admin full access"
  ON public.support_messages FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
GRANT DELETE ON public.support_messages TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_support_message_self_update()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
      OR NEW.sender_id IS DISTINCT FROM OLD.sender_id
      OR NEW.is_admin IS DISTINCT FROM OLD.is_admin
      OR NEW.body IS DISTINCT FROM OLD.body
      OR NEW.attachment_url IS DISTINCT FROM OLD.attachment_url
      OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Users may only update the read status of their own messages';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS enforce_support_message_self_update ON public.support_messages;
CREATE TRIGGER enforce_support_message_self_update
  BEFORE UPDATE ON public.support_messages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_support_message_self_update();

DROP POLICY IF EXISTS "Deposits: admin full access" ON public.deposits;
CREATE POLICY "Deposits: admin full access"
  ON public.deposits FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
DROP POLICY IF EXISTS "deposits: self insert" ON public.deposits;
CREATE POLICY "deposits: self insert"
  ON public.deposits FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
    AND review_note IS NULL
  );

DROP POLICY IF EXISTS "Receipt history: admin full access" ON public.receipt_history;
CREATE POLICY "Receipt history: admin full access"
  ON public.receipt_history FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

DROP POLICY IF EXISTS "Notifications: admin full access" ON public.notifications;
CREATE POLICY "Notifications: admin full access"
  ON public.notifications FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.enforce_profile_self_update()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.credits IS DISTINCT FROM OLD.credits
      OR NEW.suspended IS DISTINCT FROM OLD.suspended
      OR NEW.username IS DISTINCT FROM OLD.username
      OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Users may only update their display name and avatar';
    END IF;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS enforce_profile_self_update ON public.profiles;
CREATE TRIGGER enforce_profile_self_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_self_update();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
    AND NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'user_platform_access'
    ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.user_platform_access';
  END IF;
END;
$$;
