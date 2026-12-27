CREATE OR REPLACE FUNCTION public.enforce_profile_self_update()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    IF NEW.id IS DISTINCT FROM OLD.id
      OR NEW.email IS DISTINCT FROM OLD.email
      OR NEW.suspended IS DISTINCT FROM OLD.suspended
      OR NEW.username IS DISTINCT FROM OLD.username
      OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Users may only update their display name and avatar';
    END IF;
    IF NEW.credits IS DISTINCT FROM OLD.credits
      AND current_setting('app.allow_credit_rpc', true) IS DISTINCT FROM 'on' THEN
      RAISE EXCEPTION 'Credits may only be changed through the credit RPC';
    END IF;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.spend_credits(_amount integer, _reason text)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  new_balance integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF _amount <= 0 THEN
    RAISE EXCEPTION 'Amount must be positive';
  END IF;

  -- Allow this transaction's credit update while keeping direct client edits blocked.
  PERFORM set_config('app.allow_credit_rpc', 'on', true);
  UPDATE public.profiles
  SET credits = credits - _amount, updated_at = now()
  WHERE id = auth.uid() AND credits >= _amount
  RETURNING credits INTO new_balance;
  PERFORM set_config('app.allow_credit_rpc', 'off', true);

  IF new_balance IS NULL THEN
    RAISE EXCEPTION 'Insufficient credits';
  END IF;

  INSERT INTO public.credit_transactions (user_id, amount, reason, performed_by)
  VALUES (auth.uid(), -_amount, COALESCE(_reason, 'Receipt generated'), auth.uid());

  RETURN new_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.spend_credits(integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.spend_credits(integer, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.spend_credits(integer, text) TO authenticated;
