-- Public Ask switches to prompt ask_public_v4 (best XI and the Optimiser),
-- now that ai-lab-run v16 has best_fpl_xi and optimal_fpl_squad
-- (2 Dec 2026). Safe to re-run.
update public.ai_lab_settings set value = '"ask_public_v4"'::jsonb, updated_at = now()
 where key = 'ask_public_prompt' and value <> '"ask_public_v4"'::jsonb
   and exists (select 1 from public.ai_prompt_versions where prompt_id = 'ask_public_v4');
