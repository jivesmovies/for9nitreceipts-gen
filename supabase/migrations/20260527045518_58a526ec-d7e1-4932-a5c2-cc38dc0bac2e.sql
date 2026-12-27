
-- 1. Suspended flag
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS suspended boolean NOT NULL DEFAULT false;

-- 2. Support messages (live chat)
CREATE TABLE IF NOT EXISTS public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,             -- the customer the thread belongs to
  sender_id uuid NOT NULL,           -- who sent the message (user or admin)
  is_admin boolean NOT NULL DEFAULT false,
  body text NOT NULL,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.support_messages TO authenticated;
GRANT ALL ON public.support_messages TO service_role;

ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "chat: user reads own thread"
ON public.support_messages FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "chat: user inserts own thread"
ON public.support_messages FOR INSERT TO authenticated
WITH CHECK (
  sender_id = auth.uid()
  AND (
    (user_id = auth.uid() AND is_admin = false)
    OR (public.has_role(auth.uid(), 'admin') AND is_admin = true)
  )
);

CREATE POLICY "chat: mark read"
ON public.support_messages FOR UPDATE TO authenticated
USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

ALTER PUBLICATION supabase_realtime ADD TABLE public.support_messages;
ALTER TABLE public.support_messages REPLICA IDENTITY FULL;

CREATE INDEX IF NOT EXISTS idx_support_messages_user ON public.support_messages(user_id, created_at);

-- 3. App settings
CREATE TABLE IF NOT EXISTS public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

GRANT SELECT ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "settings: read all auth"
ON public.app_settings FOR SELECT TO authenticated USING (true);

CREATE POLICY "settings: admin write"
ON public.app_settings FOR ALL TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.app_settings (key, value) VALUES
  ('signup_bonus_credits', '16'::jsonb),
  ('receipt_cost_credits', '1'::jsonb),
  ('maintenance_mode', 'false'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- 4. Admin functions
CREATE OR REPLACE FUNCTION public.admin_update_profile(
  _target_user uuid,
  _display_name text,
  _email text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  UPDATE public.profiles
    SET display_name = COALESCE(_display_name, display_name),
        email = COALESCE(_email, email),
        updated_at = now()
  WHERE id = _target_user;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_set_suspended(
  _target_user uuid,
  _suspended boolean
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  UPDATE public.profiles SET suspended = _suspended, updated_at = now()
  WHERE id = _target_user;
END; $$;

CREATE OR REPLACE FUNCTION public.admin_set_role(
  _target_user uuid,
  _role app_role
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = _target_user;
  INSERT INTO public.user_roles (user_id, role) VALUES (_target_user, _role);
END; $$;

CREATE OR REPLACE FUNCTION public.admin_stats()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  SELECT jsonb_build_object(
    'total_users', (SELECT count(*) FROM public.profiles),
    'suspended_users', (SELECT count(*) FROM public.profiles WHERE suspended),
    'total_admins', (SELECT count(*) FROM public.user_roles WHERE role = 'admin'),
    'total_credits', (SELECT COALESCE(sum(credits),0) FROM public.profiles),
    'credits_spent', (SELECT COALESCE(sum(-amount),0) FROM public.credit_transactions WHERE amount < 0),
    'receipts_generated', (SELECT count(*) FROM public.credit_transactions WHERE amount < 0),
    'new_users_7d', (SELECT count(*) FROM public.profiles WHERE created_at > now() - interval '7 days'),
    'unread_messages', (SELECT count(*) FROM public.support_messages WHERE is_admin = false AND read = false)
  ) INTO result;
  RETURN result;
END; $$;
