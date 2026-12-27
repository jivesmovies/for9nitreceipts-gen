
ALTER TABLE public.support_messages ADD COLUMN IF NOT EXISTS attachment_url text;

INSERT INTO storage.buckets (id, name, public) VALUES ('chat-attachments', 'chat-attachments', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "chat-attachments public read" ON storage.objects FOR SELECT
USING (bucket_id = 'chat-attachments');

CREATE POLICY "chat-attachments auth upload" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'chat-attachments');
