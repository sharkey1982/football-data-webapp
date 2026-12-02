-- ============================================================================
-- Ask the Shark prompt v2 (2 Dec 2026). The first public test answer called
-- Bournemouth's Tavernier "James" (the data says Tavernier): names must be
-- given exactly as the tools return them. Public Ask switches to v2.
-- Safe to re-run.
-- ============================================================================
insert into public.ai_prompt_versions (prompt_id, body, notes)
select 'ask_public_v2',
  body || E'\n- Give player, team and competition names exactly as the tool results give them. Never add a first name or any detail the tools did not return.',
  'ask_public_v1 plus: names exactly as the tools give them (first test added a wrong first name).'
from public.ai_prompt_versions where prompt_id = 'ask_public_v1'
on conflict (prompt_id) do nothing;

update public.ai_lab_settings set value = '"ask_public_v2"'::jsonb, updated_at = now()
 where key = 'ask_public_prompt' and value = '"ask_public_v1"'::jsonb;
