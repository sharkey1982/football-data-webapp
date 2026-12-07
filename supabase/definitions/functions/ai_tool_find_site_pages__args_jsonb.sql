-- Live definition exported from the database (function ai_tool_find_site_pages(args jsonb)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.ai_tool_find_site_pages(args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  q text := lower(coalesce(args->>'query', ''));
  sec text := nullif(args->>'section', '');
  words text[];
begin
  words := array(select w from unnest(regexp_split_to_array(regexp_replace(q, '[^a-z0-9 ]+', ' ', 'g'), '\s+')) w
                  where length(w) >= 3 and w not in ('the','and','for','who','what','which','how','are','was','did','does','with','this','that','from','best','most','fpl'));
  return jsonb_build_object('pages', coalesce((
    select jsonb_agg(x.page order by x.score desc) from (
      select jsonb_build_object('path', p.path, 'title', p.title, 'section', p.section, 'answers', p.answers, 'notes', p.notes,
               'sources', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('source', s.source, 'kind', s.kind,
                                  'describe', s.describe, 'notes', s.notes, 'default_order', s.default_order, 'max_rows', s.max_rows,
                                  'args', case when s.kind = 'rpc' then private.ai_source_args(s.source) end,
                                  'columns', private.ai_source_columns(s.source)))), '[]'::jsonb)
                             from public.ai_data_sources s where s.source = any (p.sources))) page,
             (select coalesce(sum(case when lower(p.title) like '%' || w || '%' then 3 else 0 end
                                + case when lower(coalesce(p.keywords, '')) like '%' || w || '%' then 2 else 0 end
                                + case when lower(p.answers) like '%' || w || '%' then 1 else 0 end), 0)
                from unnest(words) w)
             + case when sec is not null and p.section ilike sec then 3 else 0 end as score
        from public.ai_site_pages p
       where sec is null or p.section ilike sec
       order by 2 desc
       limit least(greatest(coalesce((args->>'limit')::int, 3), 1), 4)) x
     where x.score > 0), '[]'::jsonb),
   'sections', (select jsonb_agg(distinct section) from public.ai_site_pages),
   'note', 'Read a source with get_site_data (for a function source, pass args; defaults are filled in). Use the notes for codes and units; answer only from what it returns.');
end;
$function$
;
