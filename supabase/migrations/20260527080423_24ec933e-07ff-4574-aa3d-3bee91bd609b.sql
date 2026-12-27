CREATE TABLE public.mock_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  recipient_email text NOT NULL,
  sender_email text,
  sender_display_name text,
  amount numeric(12,2) NOT NULL,
  tx_type text NOT NULL CHECK (tx_type IN ('deposit', 'withdraw')),
  platform text NOT NULL DEFAULT 'for9nit',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  sent_at timestamptz,
  error_message text,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE public.mock_transactions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.mock_transactions TO authenticated;
GRANT ALL ON public.mock_transactions TO service_role;

CREATE POLICY "Users can view own mock transactions"
  ON public.mock_transactions
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own mock transactions"
  ON public.mock_transactions
  FOR INSERT
  TO authenticated
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own mock transactions"
  ON public.mock_transactions
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER mock_transactions_updated_at
  BEFORE UPDATE ON public.mock_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();