-- Public Ask switches to prompt ask_public_v3 (captain card, page links,
-- no internal names), now that ai-lab-run v15 has captain_options and
-- link_pages and public.fpl_points_distribution is filled (2 Dec 2026).
-- Safe to re-run.
update public.ai_lab_settings set value = '"ask_public_v3"'::jsonb, updated_at = now()
 where key = 'ask_public_prompt' and value <> '"ask_public_v3"'::jsonb
   and exists (select 1 from public.ai_prompt_versions where prompt_id = 'ask_public_v3');
