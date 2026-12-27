
CREATE TYPE public.deposit_status AS ENUM ('pending', 'approved', 'rejected');

CREATE TABLE public.deposits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount > 0),
  credits integer NOT NULL DEFAULT 0,
  method text,
  note text,
  receipt_url text,
  status public.deposit_status NOT NULL DEFAULT 'pending',
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.deposits TO authenticated;
GRANT ALL ON public.deposits TO service_role;

ALTER TABLE public.deposits ENABLE ROW LEVEL SECURITY;

CREATE POLICY "deposits: self read" ON public.deposits FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "deposits: self insert" ON public.deposits FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'pending');

CREATE POLICY "deposits: admin update" ON public.deposits FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "deposits: admin delete" ON public.deposits FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_deposits_status_created ON public.deposits (status, created_at DESC);
CREATE INDEX idx_deposits_user ON public.deposits (user_id, created_at DESC);

-- Storage bucket for receipt images
INSERT INTO storage.buckets (id, name, public) VALUES ('deposit-receipts', 'deposit-receipts', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "receipts: public read" ON storage.objects FOR SELECT
  USING (bucket_id = 'deposit-receipts');

CREATE POLICY "receipts: user upload own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'deposit-receipts' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "receipts: admin delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'deposit-receipts' AND public.has_role(auth.uid(), 'admin'));

-- Approve deposit: credits user + marks approved (single transaction)
CREATE OR REPLACE FUNCTION public.admin_review_deposit(_deposit_id uuid, _approve boolean, _note text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE d public.deposits;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  SELECT * INTO d FROM public.deposits WHERE id = _deposit_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Deposit not found'; END IF;
  IF d.status <> 'pending' THEN RAISE EXCEPTION 'Already reviewed'; END IF;

  IF _approve THEN
    UPDATE public.deposits SET status = 'approved', reviewed_by = auth.uid(),
      reviewed_at = now(), review_note = _note, updated_at = now() WHERE id = _deposit_id;
    IF d.credits > 0 THEN
      UPDATE public.profiles SET credits = credits + d.credits, updated_at = now() WHERE id = d.user_id;
      INSERT INTO public.credit_transactions (user_id, amount, reason, performed_by)
      VALUES (d.user_id, d.credits, 'Deposit approved', auth.uid());
    END IF;
  ELSE
    UPDATE public.deposits SET status = 'rejected', reviewed_by = auth.uid(),
      reviewed_at = now(), review_note = _note, updated_at = now() WHERE id = _deposit_id;
  END IF;
END;
$$;
