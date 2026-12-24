begin;
insert into auth.users(id) values ('aaf31200-0000-4000-8000-000000000001'),('aaf31200-0000-4000-8000-000000000002');
insert into public.torre_people(id,user_id,name) values ('ddf31200-0000-4000-8000-000000000001','aaf31200-0000-4000-8000-000000000001','Ana');
set local role authenticated;
select set_config('request.jwt.claim.sub','aaf31200-0000-4000-8000-000000000001',true);
do $$
declare
 task uuid:='bbf31200-0000-4000-8000-000000000001';
 owner uuid:='aaf31200-0000-4000-8000-000000000001';
 start_at timestamptz:=date_trunc('day',now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'+interval '1 day 10 hours';
begin
 -- Sem estimativa: 30 min técnicos, inclusive para um site antigo que não envia o campo.
 perform public.torre_save_task(task,'{"title":"Sem tempo","duration_minutes":30}');
 if not exists(select 1 from public.torre_tasks where id=task and duration_minutes=30 and not duration_estimated) then raise exception 'Default must be unestimated'; end if;
 -- Reservar sem estimativa ocupa 30 min e não cria estimativa.
 perform public.torre_save_task(task,'{"title":"Sem tempo"}',start_at);
 if not exists(select 1 from public.torre_scheduled_blocks where task_id=task and end_at-torre_scheduled_blocks.start_at=interval '30 minutes') then raise exception 'Reservation must use 30 min'; end if;
 if (select duration_estimated from public.torre_tasks where id=task) then raise exception 'Reservation must not estimate'; end if;
 -- 30 min escolhidos são estimativa e sobrevivem a uma edição que não envia o campo.
 perform public.torre_save_task(task,'{"duration_minutes":30,"duration_estimated":true}',start_at);
 perform public.torre_save_task(task,'{"title":"Trinta"}',start_at);
 if not (select duration_estimated from public.torre_tasks where id=task) then raise exception 'Explicit 30 lost'; end if;
 -- Retirar a estimativa.
 perform public.torre_save_task(task,'{"duration_minutes":45}');
 if not (select duration_estimated from public.torre_tasks where id=task) then raise exception 'Other values are estimates'; end if;
 perform public.torre_save_task(task,'{"duration_minutes":30,"duration_estimated":false}');
 if (select duration_estimated from public.torre_tasks where id=task) then raise exception 'Estimate not removed'; end if;
 -- Conversas: só conta o que foi preenchido.
 perform public.torre_save_conversation('eef31200-0000-4000-8000-000000000001','ddf31200-0000-4000-8000-000000000001',current_date,
  '{"agreements":[{"id":"fff31200-0000-4000-8000-000000000001","title":"Padrao","owner":"me","minutes":30,"createTask":true},{"id":"fff31200-0000-4000-8000-000000000002","title":"Informado","owner":"me","minutes":30,"minutesEstimated":true,"createTask":true}]}',0,'saved',true,gen_random_uuid());
 if (select duration_estimated from public.torre_tasks where user_id=owner and title='Padrao') then raise exception 'Conversation default estimated'; end if;
 if not (select duration_estimated from public.torre_tasks where user_id=owner and title='Informado') then raise exception 'Conversation estimate lost'; end if;
end $$;
-- Isolamento: outra pessoa não vê nem altera.
select set_config('request.jwt.claim.sub','aaf31200-0000-4000-8000-000000000002',true);
do $$
declare changed integer;
begin
 update public.torre_tasks set duration_estimated=true where id='bbf31200-0000-4000-8000-000000000001';
 get diagnostics changed=row_count;
 if changed<>0 then raise exception 'Isolation failed'; end if;
end $$;
reset role;
-- Modo IA: informar duração estima; desfazer devolve o estado anterior.
do $$
declare
 owner uuid:='aaf31200-0000-4000-8000-000000000001'; task uuid:='bbf31200-0000-4000-8000-000000000001'; run uuid:='ccf31200-0000-4000-8000-000000000001';
begin
 insert into public.torre_agent_runs(id,user_id,message,mode,state,token,expires_at,operations)
 values(run,owner,'teste','execute','ready',gen_random_uuid(),now()+interval '1 hour',jsonb_build_array(jsonb_build_object('entity','task','id',task,'before',public.torre_agent_snapshot(owner,'task',task),'patch','{"duration_minutes":30}'::jsonb)));
 perform public.torre_agent_apply(owner,run,false);
 if not (select duration_estimated from public.torre_tasks where id=task) then raise exception 'Agent estimate lost'; end if;
 perform public.torre_agent_apply(owner,run,true);
 if (select duration_estimated from public.torre_tasks where id=task) then raise exception 'Agent undo must restore'; end if;
end $$;
rollback;
