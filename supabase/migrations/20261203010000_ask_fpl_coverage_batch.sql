-- Coverage run on prompt ask_public_v6 (ai_tools_v7): the FPL page questions
-- P27-P43 (P35 already run by hand) and a re-check of P01, P17 and P24, through
-- the AI Lab queue. Public Ask switches to v6 after these are checked.
-- About $0.90. Safe to re-run.
do $$
begin
  if not exists (select 1 from public.ai_batches where name = 'FPL pages coverage v6 (3 Dec)') then
    perform public.ai_lab_enqueue_batch('FPL pages coverage v6 (3 Dec)', 'claude-sonnet-5', 'ask_public_v6',
      array(select question_id from public.ai_benchmark_questions
             where (question_id between 'P27' and 'P43' and question_id <> 'P35') or question_id in ('P01', 'P17', 'P24')
             order by question_id));
  end if;
end $$;
