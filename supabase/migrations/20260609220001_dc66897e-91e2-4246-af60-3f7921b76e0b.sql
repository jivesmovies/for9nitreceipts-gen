CREATE POLICY "notif: self insert"
ON public.notifications FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);