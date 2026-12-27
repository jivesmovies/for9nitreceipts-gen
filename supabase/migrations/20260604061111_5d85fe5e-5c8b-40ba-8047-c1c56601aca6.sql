CREATE POLICY "receipts: admin delete"
  ON public.receipt_history FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "receipt snapshots: admin delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'receipt-snapshots' AND has_role(auth.uid(), 'admin'::app_role));

ALTER PUBLICATION supabase_realtime ADD TABLE public.receipt_history;
ALTER TABLE public.receipt_history REPLICA IDENTITY FULL;