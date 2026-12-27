CREATE TABLE public.receipt_history (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL,
  image_url text NOT NULL,
  platform text,
  method text,
  amount text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.receipt_history TO authenticated;
GRANT ALL ON public.receipt_history TO service_role;

ALTER TABLE public.receipt_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "receipts: self read"
  ON public.receipt_history FOR SELECT TO authenticated
  USING ((auth.uid() = user_id) OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "receipts: self insert"
  ON public.receipt_history FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "receipts: self delete"
  ON public.receipt_history FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

-- Storage policies for the private receipt-snapshots bucket
CREATE POLICY "receipt snapshots: self read"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'receipt-snapshots' AND (auth.uid()::text = (storage.foldername(name))[1] OR has_role(auth.uid(), 'admin'::app_role)));

CREATE POLICY "receipt snapshots: self insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'receipt-snapshots' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "receipt snapshots: self delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'receipt-snapshots' AND auth.uid()::text = (storage.foldername(name))[1]);