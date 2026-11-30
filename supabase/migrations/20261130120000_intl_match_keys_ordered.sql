-- intl_import reconciliation: list a year's match keys in a fixed order so the
-- importer can page through them. The API returns at most 1,000 rows per call
-- and 2011 holds 1,118 matches, so a key past the first page was never seen
-- and a match the source file dropped (2011-09-14 Argentina v Brazil) could
-- not be removed: the men's import has failed since 20 Nov 2026.
-- CREATE OR REPLACE keeps the signature and grants; safe to re-run.

create or replace function public.intl_match_keys(p_year int)
returns setof text language sql stable security definer set search_path = '' as $$
  select match_key from intl.matches where extract(year from match_date) = p_year
  order by match_key collate "C"
$$;

create or replace function public.intlw_match_keys(p_year int)
returns setof text language sql stable security definer set search_path = '' as $$
  select match_key from intlw.matches where extract(year from match_date) = p_year
  order by match_key collate "C"
$$;
