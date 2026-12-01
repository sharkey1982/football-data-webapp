-- Fix for 20261201130000: admin_set_notify_email's UPDATE had no WHERE, and
-- PostgREST requests run with pg_safeupdate ("UPDATE requires a WHERE
-- clause"), so Save on /admin/email failed (Chris, 1 Dec 2026 13:44).
-- social_settings is a single row keyed by id = true. Safe to re-run.
create or replace function public.admin_set_notify_email(p_email text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare e text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if e is not null and e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'not an email address'; end if;
  update public.social_settings set notify_email = e where id;
  return public.admin_get_notify_email();
end;
$$;
revoke all on function public.admin_set_notify_email(text) from public, anon;
grant execute on function public.admin_set_notify_email(text) to authenticated;
