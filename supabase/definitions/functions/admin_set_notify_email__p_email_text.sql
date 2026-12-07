-- Live definition exported from the database (function admin_set_notify_email(p_email text)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.admin_set_notify_email(p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare e text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if e is not null and e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'not an email address'; end if;
  update public.social_settings set notify_email = e where id;
  return public.admin_get_notify_email();
end;
$function$
;
