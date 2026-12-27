CREATE TABLE public.notifications (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  title text NOT NULL,
  body text,
  type text NOT NULL DEFAULT 'info',
  read boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "notif: self read" ON public.notifications
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "notif: admin insert" ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "notif: self update" ON public.notifications
  FOR UPDATE TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "notif: self or admin delete" ON public.notifications
  FOR DELETE TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_notifications_user_created ON public.notifications (user_id, created_at DESC);

-- Auto-create a notification when credits change / receipts are generated
CREATE OR REPLACE FUNCTION public.notify_credit_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _title text;
  _type text;
  _reason text;
BEGIN
  _reason := COALESCE(NEW.reason, '');
  IF NEW.amount < 0 THEN
    _type := 'transaction';
    _title := 'Credits used: ' || NEW.amount || ' credits';
  ELSE
    _type := 'credit';
    _title := 'Credits added: +' || NEW.amount || ' credits';
  END IF;

  INSERT INTO public.notifications (user_id, title, body, type)
  VALUES (
    NEW.user_id,
    _title,
    CASE WHEN _reason <> '' THEN _reason ELSE 'Your credit balance was updated.' END,
    _type
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notify_credit_change
AFTER INSERT ON public.credit_transactions
FOR EACH ROW EXECUTE FUNCTION public.notify_credit_change();

ALTER TABLE public.notifications REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;