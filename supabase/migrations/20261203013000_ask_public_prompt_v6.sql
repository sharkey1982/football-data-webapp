-- Public Ask switches to prompt ask_public_v6 (the FPL pages through
-- find_site_pages / get_site_data function sources), after the coverage run
-- 'FPL pages coverage v6 (3 Dec)' (16 of 17 FPL page questions answered from
-- the data; FPL Live correctly asks for the team ID). ai-lab-run v19
-- (ai_tools_v7) is live. Safe to re-run.
update public.ai_lab_settings set value = '"ask_public_v6"'::jsonb, updated_at = now()
 where key = 'ask_public_prompt' and value <> '"ask_public_v6"'::jsonb
   and exists (select 1 from public.ai_prompt_versions where prompt_id = 'ask_public_v6');
