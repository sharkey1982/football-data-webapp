-- Shark Fantasy sign-in (11 Dec 2026), part 2. The guard on auth.users
-- (private.reject_unlisted_signup) refuses every new account except the
-- admin's. Let one more kind through: accounts the play-signin edge function
-- creates with the service role, marked app_metadata.source = 'play-signin'.
-- app_metadata can only be set with the service role, so self sign-up from
-- the browser stays closed. Such accounts are never admins (handle_new_auth_user
-- reads admin_bootstrap_emails only). Safe to re-run.
create or replace function private.reject_unlisted_signup()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if new.email is not null and coalesce(new.raw_app_meta_data ->> 'source', '') = 'play-signin' then
    return new;
  end if;
  if new.email is null or not exists (
    select 1 from public.admin_bootstrap_emails b where lower(b.email) = lower(new.email)
  ) then
    raise exception 'Sign-up is closed' using errcode = '42501';
  end if;
  return new;
end;
$function$;
