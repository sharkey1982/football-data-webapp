-- ============================================================================
-- Chris, 1 Dec 2026: "we have a new subscriber, you should be notifying me
-- of this. We don't ever seem to have sorted out the resend data for this
-- site."
--
-- 1. New-subscriber alert: when someone confirms (public.email_confirm), the
--    admin gets an email (social-notify, kind new_subscriber) saying what
--    they signed up for and the list size.
-- 2. The admin address: every FixtureShark admin email (daily update,
--    overnight, X post notices, weekly test, this alert) goes to
--    social_settings.notify_email, else the admin login's address. The login
--    address (Hotmail) has been on Resend's suppression list since 16 Nov
--    (a spam report), so nothing has arrived since. Chris chose his Gmail.
--    The repo is public, so the address is never written here: the admin
--    sets it on /admin/email (admin_set_notify_email, is_admin() only).
-- Safe to re-run.
-- ============================================================================

create or replace function public.email_confirm(p_token text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare v_id bigint := private.email_token_owner(p_token, array['confirm']); s private.email_subscribers;
begin
  if v_id is null then return jsonb_build_object('state', 'invalid'); end if;
  select * into s from private.email_subscribers where subscriber_id = v_id for update;
  if s.status = 'unsubscribed' then return jsonb_build_object('state', 'invalid'); end if;
  if s.status = 'confirmed' then
    return jsonb_build_object('state', 'already', 'football', 'football_market' = any (s.topics),
                              'manage', private.email_new_token(v_id, 'manage', null));
  end if;
  update private.email_subscribers set status = 'confirmed', confirmed_at = now(), updated_at = now() where subscriber_id = v_id;
  -- Tell the admin (best effort: social_notify swallows its own errors).
  perform private.social_notify(jsonb_build_object(
    'kind', 'new_subscriber',
    'email', s.email,
    'late_news', 'alerts' = any (s.topics),
    'football', 'football_market' = any (s.topics),
    'fpl_entry_id', s.fpl_entry_id,
    'club', (select t.canonical_name from public.teams t where t.team_id = s.club_team_id),
    'watchlist', coalesce(array_length(s.watchlist, 1), 0),
    'confirmed_total', (select count(*) from private.email_subscribers where status = 'confirmed')));
  return jsonb_build_object('state', 'confirmed', 'football', 'football_market' = any (s.topics),
                            'manage', private.email_new_token(v_id, 'manage', null));
end;
$$;

-- The admin address, read and set from /admin/email.
create or replace function public.admin_get_notify_email()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return jsonb_build_object(
    'notify_email', (select notify_email from public.social_settings limit 1),
    'login_email', (select email from public.app_users where is_admin and email is not null order by created_at limit 1));
end;
$$;
revoke all on function public.admin_get_notify_email() from public, anon;
grant execute on function public.admin_get_notify_email() to authenticated;

create or replace function public.admin_set_notify_email(p_email text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare e text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if e is not null and e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'not an email address'; end if;
  update public.social_settings set notify_email = e;
  return public.admin_get_notify_email();
end;
$$;
revoke all on function public.admin_set_notify_email(text) from public, anon;
grant execute on function public.admin_set_notify_email(text) to authenticated;
