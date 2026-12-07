-- Live definition exported from the database (function get_email_subscribers_admin()).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.get_email_subscribers_admin()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_season bigint := public.fpl_current_season_id();
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'subscriber_id', s.subscriber_id,
             'email', private.mask_email(s.email),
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
$function$
;
