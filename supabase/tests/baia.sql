begin;
insert into auth.users(id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002');
insert into public.torre_tasks(id,user_id,title,area) values
  ('00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000001','Pasta A','personal'),
  ('00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000002','Pasta B','professional');
insert into public.torre_tasks(user_id,title,area,status,completed_at,archived_at) values
  ('00000000-0000-4000-8000-000000000001','Fechada','personal','completed',now(),null),
  ('00000000-0000-4000-8000-000000000001','Arquivo','personal','todo',null,now());
insert into public.torre_task_people(user_id,task_id,name,role) values
  ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','Lia','waiting_for');
insert into public.torre_labels(id,user_id,name) values
  ('00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000001','Radar');
insert into public.torre_task_labels(user_id,task_id,label_id) values
  ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000005');
set local role authenticated;
do $$
declare rows_json jsonb;
begin
  if has_function_privilege('anon','public.torre_baia_snapshot()','execute') then
    raise exception 'Acesso anônimo indevido';
  end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
  rows_json := public.torre_baia_snapshot()->'tarefas';
  if jsonb_array_length(rows_json) is distinct from 1
    or rows_json#>>'{0,0}' is distinct from 'Pasta A'
    or rows_json#>>'{0,6,0}' is distinct from 'Radar'
    or rows_json#>>'{0,7,0,0}' is distinct from 'Lia'
    or rows_json#>>'{0,8,0}' is distinct from 'observar' then
    raise exception 'Falha no recorte A';
  end if;
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
  rows_json := public.torre_baia_snapshot()->'tarefas';
  if jsonb_array_length(rows_json) is distinct from 1
    or rows_json#>>'{0,0}' is distinct from 'Pasta B'
    or rows_json#>'{0,7}' is distinct from '[]'::jsonb then
    raise exception 'Falha no isolamento B';
  end if;
  perform set_config('request.jwt.claim.sub','',true);
  if public.torre_baia_snapshot()->'tarefas' is distinct from '[]'::jsonb then
    raise exception 'Sessão ausente recebeu tarefas';
  end if;
end $$;
-- Exercita as mesmas RPCs da interface apenas nas contas fictícias desta transação.
do $$
declare
  task_id_a uuid := '00000000-0000-4000-8000-000000000003';
  task_id_b uuid := '00000000-0000-4000-8000-000000000004';
  label_a uuid := '00000000-0000-4000-8000-000000000005';
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
  perform public.torre_set_task_labels(task_id_a, array[]::uuid[]);
  perform public.torre_save_task(task_id_a, '{"title":"Teste de edição","priority":"high","status":"completed"}',null,'execution');
  if not exists(select 1 from public.torre_tasks where id=task_id_a and status='completed'
    and title='Teste de edição' and priority='high' and area='personal' and completed_at is not null) then
    raise exception 'Conclusão não confirmada';
  end if;
  perform public.torre_save_task(task_id_a, '{"status":"todo"}',null,'execution');
  perform public.torre_set_task_labels(task_id_a,array[label_a]);
  if not exists(select 1 from public.torre_tasks t join public.torre_task_labels l on l.task_id=t.id
    where t.id=task_id_a and t.status='todo' and t.title='Teste de edição' and l.label_id=label_a) then
    raise exception 'Reabertura ou restauração da etiqueta falhou';
  end if;
  begin
    perform public.torre_set_task_labels(task_id_b,array[label_a]);
    raise exception 'Gravação cruzada aceita';
  exception when others then
    if sqlerrm <> 'Tarefa não encontrada' then raise; end if;
  end;
end $$;
rollback;
