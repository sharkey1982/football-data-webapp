-- Live definition exported from the database (function ai_data_source_spec(p_source text)).
-- Do not edit here: change it with a migration; the next export will reflect it.

CREATE OR REPLACE FUNCTION public.ai_data_source_spec(p_source text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object('source', s.source, 'kind', s.kind, 'max_rows', s.max_rows, 'default_order', s.default_order,
           'columns', private.ai_source_columns(s.source), 'args', private.ai_source_args(s.source),
           'pages', (select coalesce(jsonb_agg(jsonb_build_object('path', p.path, 'label', p.title)), '[]'::jsonb)
                       from public.ai_site_pages p where s.source = any (p.sources)))
    from public.ai_data_sources s where s.source = p_source;
$function$
;
