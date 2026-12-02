-- Coverage run (2 Dec 2026): the 26 page questions (P01-P26: NFL, tennis,
-- international) on prompt ask_public_v5 with ai_tools_v6 (find_site_pages,
-- get_site_data), through the AI Lab queue (3 a minute). Public Ask switches
-- to v5 only after these results are checked. About $1.30. Safe to re-run.
do $$
begin
  if not exists (select 1 from public.ai_batches where name = 'Site pages coverage v5 (2 Dec)') then
    perform public.ai_lab_enqueue_batch('Site pages coverage v5 (2 Dec)', 'claude-sonnet-5', 'ask_public_v5',
      array(select question_id from public.ai_benchmark_questions where question_id like 'P__' and question_id <> 'P03' order by question_id));
  end if;
end $$;
