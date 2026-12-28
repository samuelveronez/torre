begin;
insert into auth.users(id) values ('aaf41200-0000-4000-8000-000000000001'),('aaf41200-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','aaf41200-0000-4000-8000-000000000001',true);
do $$
declare task uuid:='bbf41200-0000-4000-8000-000000000001'; rejected boolean:=false;
begin
 perform public.torre_save_task(task,'{"title":"Projeto"}');
 insert into public.torre_subtasks(id,task_id,title,position) values
  ('ccf41200-0000-4000-8000-000000000001',task,'Primeira',1),('ccf41200-0000-4000-8000-000000000002',task,'Segunda',2);
 update public.torre_subtasks set done=true where id='ccf41200-0000-4000-8000-000000000001';
 -- Editar e concluir a tarefa principal não altera as subtarefas.
 perform public.torre_save_task(task,'{"title":"Projeto novo","status":"completed"}');
 if (select count(*) from public.torre_subtasks where task_id=task and done)<>1 then raise exception 'Parent changed subtasks'; end if;
 if (select count(*) from public.torre_tasks)<>1 then raise exception 'Subtasks must not be tasks'; end if;
 begin
  insert into public.torre_subtasks(task_id,title) values(task,'   ');
 exception when check_violation then rejected:=true;
 end;
 if not rejected then raise exception 'Blank title accepted'; end if;
end $$;
-- Isolamento: outra pessoa não lê, altera, apaga nem vincula à tarefa alheia.
select set_config('request.jwt.claim.sub','aaf41200-0000-4000-8000-000000000002',true);
do $$
declare changed integer; rejected integer:=0; task uuid:='bbf41200-0000-4000-8000-000000000001';
begin
 if exists(select 1 from public.torre_subtasks) then raise exception 'Read isolation failed'; end if;
 update public.torre_subtasks set title='Invadida'; get diagnostics changed=row_count;
 if changed<>0 then raise exception 'Update isolation failed'; end if;
 delete from public.torre_subtasks; get diagnostics changed=row_count;
 if changed<>0 then raise exception 'Delete isolation failed'; end if;
 begin
  insert into public.torre_subtasks(task_id,title) values(task,'Alheia');
 exception when foreign_key_violation then rejected:=rejected+1;
 end;
 begin
  insert into public.torre_subtasks(user_id,task_id,title) values('aaf41200-0000-4000-8000-000000000001',task,'Falsa');
 exception when insufficient_privilege then rejected:=rejected+1;
 end;
 if rejected<>2 then raise exception 'Insert isolation failed'; end if;
end $$;
reset role;
set local role anon;
do $$ begin
 perform 1 from public.torre_subtasks;
 raise exception 'Anon can read';
exception when insufficient_privilege then null;
end $$;
reset role;
do $$ begin
 delete from public.torre_tasks where id='bbf41200-0000-4000-8000-000000000001';
 if exists(select 1 from public.torre_subtasks) then raise exception 'Cascade failed'; end if;
end $$;
rollback;
