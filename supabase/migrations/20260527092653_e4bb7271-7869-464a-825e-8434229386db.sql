
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = 'public'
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
begin
  -- Load settings (default to legacy values if not set yet)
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
    if trial_enabled then
      starter_credits := trial_credits;
    else
      starter_credits := 0;
    end if;
    assigned_role := 'admin';
    bonus_reason := 'Trial credits';
  else
    if bonus_enabled then
      starter_credits := bonus_credits;
    else
      starter_credits := 0;
    end if;
    assigned_role := 'user';
    bonus_reason := 'Welcome bonus';
  end if;

  insert into public.profiles (id, email, display_name, credits)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email,'@',1)), starter_credits);

  insert into public.user_roles (user_id, role) values (new.id, assigned_role);

  if starter_credits > 0 then
    insert into public.credit_transactions (user_id, amount, reason, performed_by)
    values (new.id, starter_credits, bonus_reason, new.id);
  end if;

  return new;
end;
$function$;
