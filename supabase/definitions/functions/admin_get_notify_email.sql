-- Live definition exported from the database (function admin_get_notify_email()).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.admin_get_notify_email()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'notify_email', (select notify_email from public.social_settings limit 1),
    'login_email', (select email from public.app_users where is_admin and email is not null order by created_at limit 1));
end;
$function$
;
