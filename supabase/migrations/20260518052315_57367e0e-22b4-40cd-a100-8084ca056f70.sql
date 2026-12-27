
revoke execute on function public.admin_adjust_credits(uuid, integer, text) from anon;
revoke execute on function public.spend_credits(integer, text) from anon;
revoke execute on function public.has_role(uuid, app_role) from anon;
