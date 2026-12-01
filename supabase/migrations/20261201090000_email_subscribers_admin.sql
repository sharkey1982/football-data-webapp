-- ============================================================================
-- Chris, 1 Dec 2026: "Add the sign ups onto the admin page so I can see who
-- they are and what they've signed up for."
--
-- public.get_email_subscribers_admin(): every subscriber row (confirmed,
-- pending and unsubscribed; unsubscribed rows are deleted within 30 days as
-- before) with what they signed up for. is_admin() only: addresses never
-- leave the database for anyone else. Read-only. Shown on /admin/email.
-- ============================================================================

create or replace function public.get_email_subscribers_admin()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_season bigint := public.fpl_current_season_id();
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'subscriber_id', s.subscriber_id,
             'email', s.email,
             'status', s.status,
             'weekly', true,
             'late_news', 'alerts' = any (s.topics),
             'football', 'football_market' = any (s.topics),
             'fpl_entry_id', s.fpl_entry_id,
             'club', t.canonical_name,
             'watchlist', (select coalesce(jsonb_agg(p.web_name order by p.web_name), '[]'::jsonb)
                             from public.fpl_players p
                            where p.season_id = v_season and p.fpl_player_id = any (s.watchlist)),
             'late_news_sent', (select count(*) from private.email_alert_log a where a.subscriber_id = s.subscriber_id),
             'created_at', s.created_at,
             'confirmed_at', s.confirmed_at,
             'unsubscribed_at', s.unsubscribed_at)
           order by s.created_at desc)
      from private.email_subscribers s
      left join public.teams t on t.team_id = s.club_team_id), '[]'::jsonb);
end;
$$;
revoke all on function public.get_email_subscribers_admin() from public, anon;
grant execute on function public.get_email_subscribers_admin() to authenticated;
