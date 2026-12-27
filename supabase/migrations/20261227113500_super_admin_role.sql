ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'super_admin';

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND (
        role = _role
        OR (_role::text = 'admin' AND role::text = 'super_admin')
      )
  )
$$;

CREATE OR REPLACE FUNCTION public.admin_set_role(
  _target_user uuid,
  _role app_role
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF (
    _role::text = 'super_admin'
    OR EXISTS (
      SELECT 1
      FROM public.user_roles
      WHERE user_id = _target_user AND role::text = 'super_admin'
    )
  ) AND NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'Only super admins can assign or modify super admin roles';
  END IF;
  DELETE FROM public.user_roles WHERE user_id = _target_user;
  INSERT INTO public.user_roles (user_id, role) VALUES (_target_user, _role);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_stats()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE result jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  SELECT jsonb_build_object(
    'total_users', (SELECT count(*) FROM public.profiles),
    'suspended_users', (SELECT count(*) FROM public.profiles WHERE suspended),
    'total_admins', (SELECT count(DISTINCT user_id) FROM public.user_roles WHERE role::text IN ('admin', 'super_admin')),
    'total_credits', (SELECT COALESCE(sum(credits),0) FROM public.profiles),
    'credits_spent', (SELECT COALESCE(sum(-amount),0) FROM public.credit_transactions WHERE amount < 0),
    'receipts_generated', (SELECT count(*) FROM public.credit_transactions WHERE amount < 0),
    'new_users_7d', (SELECT count(*) FROM public.profiles WHERE created_at > now() - interval '7 days'),
    'unread_messages', (SELECT count(*) FROM public.support_messages WHERE is_admin = false AND read = false)
  ) INTO result;
  RETURN result;
END;
$$;
