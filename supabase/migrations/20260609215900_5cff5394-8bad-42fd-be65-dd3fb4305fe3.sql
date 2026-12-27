CREATE OR REPLACE FUNCTION public.notify_credit_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _title text;
  _type text;
  _reason text;
BEGIN
  _reason := COALESCE(NEW.reason, '');

  IF _reason = 'Deposit approved' THEN
    RETURN NEW;
  END IF;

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
$function$;

CREATE OR REPLACE FUNCTION public.notify_deposit_review()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.status = OLD.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'approved' THEN
    INSERT INTO public.notifications (user_id, title, body, type)
    VALUES (
      NEW.user_id,
      'Deposit approved (+' || COALESCE(NEW.credits, 0) || ' credits)',
      COALESCE(NULLIF(NEW.review_note, ''), 'Your deposit was approved and credits were added to your balance.'),
      'credit'
    );
  ELSIF NEW.status = 'rejected' THEN
    INSERT INTO public.notifications (user_id, title, body, type)
    VALUES (
      NEW.user_id,
      'Deposit rejected',
      COALESCE(NULLIF(NEW.review_note, ''), 'Your deposit could not be verified. Please contact support if you believe this is a mistake.'),
      'announcement'
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_notify_deposit_review ON public.deposits;
CREATE TRIGGER trg_notify_deposit_review
AFTER UPDATE ON public.deposits
FOR EACH ROW EXECUTE FUNCTION public.notify_deposit_review();

DROP TRIGGER IF EXISTS trg_notify_credit_change ON public.credit_transactions;
CREATE TRIGGER trg_notify_credit_change
AFTER INSERT ON public.credit_transactions
FOR EACH ROW EXECUTE FUNCTION public.notify_credit_change();