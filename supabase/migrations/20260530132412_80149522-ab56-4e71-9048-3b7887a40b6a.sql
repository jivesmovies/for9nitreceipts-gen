CREATE OR REPLACE FUNCTION public.get_email_for_username(_username text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT email FROM public.profiles
  WHERE lower(username) = lower(_username)
     OR lower(display_name) = lower(_username)
  ORDER BY (lower(username) = lower(_username)) DESC
  LIMIT 1;
$$;