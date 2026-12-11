-- Sign-in for Shark Fantasy players (Chris, 11 Dec 2026: "I'd like someone
-- else to play at least that one day" -> "Continue with recommendations").
-- The play-signin edge function sends its own sign-in link through Resend
-- (Supabase's built-in email is rate-limited, and the site's own login form
-- never creates accounts). This is its rate limit: per salted IP hash, per
-- address and overall, as for the FPL email list. Service role only.
-- Safe to re-run.

create table if not exists private.play_signin_attempts (
  id bigserial primary key,
  ip_hash text,
  email_hash text not null,
  outcome text not null,
  created_at timestamptz not null default now()
);
create index if not exists play_signin_attempts_at on private.play_signin_attempts (created_at);
alter table private.play_signin_attempts enable row level security;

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
  -- Kept 30 days (privacy notice).
  delete from private.play_signin_attempts where created_at < now() - interval '30 days';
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
  return jsonb_build_object('ok', true, 'email', e);
end;
$$;

revoke all on function public.play_signin_admit(text, text) from public, anon, authenticated;
grant execute on function public.play_signin_admit(text, text) to service_role;

-- Open the weekly league to everyone (it was admins only): its views and
-- sf_join check sf.season_visible, which reads universes.is_public.
update sf.universes set is_public = true, name = 'Shark Fantasy'
 where id = 'weekly' and (not is_public or name <> 'Shark Fantasy');
