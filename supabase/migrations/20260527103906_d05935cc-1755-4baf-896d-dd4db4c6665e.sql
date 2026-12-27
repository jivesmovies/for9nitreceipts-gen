
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS username text UNIQUE;
CREATE INDEX IF NOT EXISTS profiles_username_lower_idx ON public.profiles (lower(username));

CREATE OR REPLACE FUNCTION public.get_email_for_username(_username text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email FROM public.profiles WHERE lower(username) = lower(_username) LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_email_for_username(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  user_count integer;
  starter_credits integer;
  assigned_role app_role;
  bonus_enabled boolean;
  bonus_credits integer;
  trial_enabled boolean;
  trial_credits integer;
  bonus_reason text;
  _bonus_val jsonb;
  _trial_val jsonb;
  _bonus_credits_val jsonb;
  _trial_credits_val jsonb;
  _username text;
begin
  select value into _bonus_val from public.app_settings where key = 'registration_bonus_enabled';
  select value into _trial_val from public.app_settings where key = 'trial_credits_enabled';
  select value into _bonus_credits_val from public.app_settings where key = 'registration_bonus_credits';
  select value into _trial_credits_val from public.app_settings where key = 'trial_credits_amount';

  bonus_enabled := coalesce((_bonus_val->>'enabled')::boolean, true);
  trial_enabled := coalesce((_trial_val->>'enabled')::boolean, true);
  bonus_credits := coalesce((_bonus_credits_val)::integer, 16);
  trial_credits := coalesce((_trial_credits_val)::integer, 100);

  select count(*) into user_count from public.profiles;
  if user_count = 0 then
    starter_credits := case when trial_enabled then trial_credits else 0 end;
    assigned_role := 'admin';
    bonus_reason := 'Trial credits';
  else
    starter_credits := case when bonus_enabled then bonus_credits else 0 end;
    assigned_role := 'user';
    bonus_reason := 'Welcome bonus';
  end if;

  _username := nullif(lower(new.raw_user_meta_data->>'username'), '');

  insert into public.profiles (id, email, display_name, username, credits)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)),
    _username,
    starter_credits
  );

  insert into public.user_roles (user_id, role) values (new.id, assigned_role);

  if starter_credits > 0 then
    insert into public.credit_transactions (user_id, amount, reason, performed_by)
    values (new.id, starter_credits, bonus_reason, new.id);
  end if;

  return new;
end;
$function$;
