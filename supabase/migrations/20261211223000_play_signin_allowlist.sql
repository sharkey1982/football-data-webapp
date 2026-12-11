-- Shark Fantasy sign-in (11 Dec 2026), part 3. Part 2 marked accounts with
-- app_metadata.source, but Supabase Auth writes app_metadata after the row is
-- inserted, so the guard on auth.users never saw it and still refused them.
-- Instead, public.play_signin_admit (service role only, rate-limited) puts the
-- address on a short-lived allowlist just before the edge function creates
-- the account, and the guard lets through an address on that list.
-- Browser self sign-up stays closed. Safe to re-run.

create table if not exists private.play_signup_allow (
  email text primary key,
  expires_at timestamptz not null
);
alter table private.play_signup_allow enable row level security;

create or replace function private.reject_unlisted_signup()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if new.email is not null and exists (
    select 1 from private.play_signup_allow a where a.email = lower(new.email) and a.expires_at > now()
  ) then
    delete from private.play_signup_allow where email = lower(new.email);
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

create or replace function public.play_signin_admit(p_email text, p_ip text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  e text := lower(trim(coalesce(p_email, '')));
  v_salt text := (select salt from private.email_settings where id);
  v_ip text; v_eh text; n_ip_h int; n_ip_d int; n_em int; n_all int;
begin
  if length(e) > 254 or e !~ '^[^@\s<>,;"]+@[^@\s<>,;"]+\.[a-z]{2,}$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  v_ip := case when coalesce(p_ip, '') <> '' then private.email_hash(v_salt || ':ip:' || p_ip) end;
  v_eh := private.email_hash(v_salt || ':play:' || e);
  -- Kept 30 days (privacy notice); allowlist entries live ten minutes.
  delete from private.play_signin_attempts where created_at < now() - interval '30 days';
  delete from private.play_signup_allow where expires_at < now();
  select count(*) filter (where created_at > now() - interval '1 hour'), count(*) into n_ip_h, n_ip_d
    from private.play_signin_attempts where v_ip is not null and ip_hash = v_ip and created_at > now() - interval '24 hours';
  select count(*) into n_em from private.play_signin_attempts
   where email_hash = v_eh and created_at > now() - interval '24 hours' and outcome = 'sent';
  select count(*) into n_all from private.play_signin_attempts
   where created_at > now() - interval '24 hours' and outcome = 'sent';
  if n_ip_h >= 5 or n_ip_d >= 20 or n_em >= 5 or n_all >= 60 then
    insert into private.play_signin_attempts (ip_hash, email_hash, outcome)
    values (v_ip, v_eh, case when n_em >= 5 then 'rate_email' when n_all >= 60 then 'rate_global' else 'rate_ip' end);
    return jsonb_build_object('ok', false, 'reason', 'rate limited');
  end if;
  insert into private.play_signin_attempts (ip_hash, email_hash, outcome) values (v_ip, v_eh, 'sent');
  insert into private.play_signup_allow (email, expires_at) values (e, now() + interval '10 minutes')
  on conflict (email) do update set expires_at = excluded.expires_at;
  return jsonb_build_object('ok', true, 'email', e);
end;
$$;

revoke all on function public.play_signin_admit(text, text) from public, anon, authenticated;
grant execute on function public.play_signin_admit(text, text) to service_role;
