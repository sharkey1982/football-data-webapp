-- Public Ask switches to prompt ask_public_v5 (every page through
-- find_site_pages and get_site_data: NFL, tennis and international first),
-- after the coverage run 'Site pages coverage v5 (2 Dec)' was checked and
-- ai-lab-run v18 (ai_tools_v6) is live (3 Dec 2026). Safe to re-run.
update public.ai_lab_settings set value = '"ask_public_v5"'::jsonb, updated_at = now()
 where key = 'ask_public_prompt' and value <> '"ask_public_v5"'::jsonb
   and exists (select 1 from public.ai_prompt_versions where prompt_id = 'ask_public_v5');
