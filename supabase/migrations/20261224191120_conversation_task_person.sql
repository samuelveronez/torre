create or replace function public.torre_save_conversation(p_id uuid,p_person uuid,p_date date,p_content jsonb,p_version integer,p_state text,p_create boolean,p_request uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare u uuid:=auth.uid(); r public.torre_conversations; a jsonb; old_a jsonb; actions jsonb:='[]'; task uuid; aid uuid; ids uuid[]:='{}'; n integer;
 waiting_person public.torre_people;
begin
 if u is null then raise exception 'Entre novamente'; end if;
 if p_request is null or p_state is null or p_state not in ('draft','saved') or p_date is null or p_content is null or p_version is null then raise exception 'Conversa inválida'; end if;
 if not exists(select 1 from public.torre_people where id=p_person and user_id=u) then raise exception 'Pessoa indisponível'; end if;
 perform pg_advisory_xact_lock(hashtextextended('torre-conversation-person:'||u::text||p_person::text,0));
 select * into r from public.torre_conversations where id=p_id and user_id=u for update;
 if found then
  if r.last_request=p_request then return to_jsonb(r); end if;
  if r.version<>p_version or r.person_id<>p_person then raise exception 'A conversa mudou em outra janela. Recarregue antes de salvar.'; end if;
 else
  if p_version<>0 then raise exception 'Conversa indisponível'; end if;
  insert into public.torre_conversations(id,user_id,person_id,conversation_date) values(p_id,u,p_person,p_date) returning * into r;
 end if;
 if jsonb_typeof(p_content->'agreements') is distinct from 'array' or jsonb_array_length(p_content->'agreements')>20 then raise exception 'Até 20 combinados'; end if;
 for a in select value from jsonb_array_elements(p_content->'agreements') loop
  aid:=(a->>'id')::uuid;
  if aid is null or aid=any(ids) or a->>'owner' is null or a->>'owner' not in ('me','other','unknown') then raise exception 'Combinado inválido'; end if;
  ids:=array_append(ids,aid);
  select task_id into task from public.torre_conversation_tasks where agreement_id=aid and user_id=u and conversation_id=p_id;
  if task is not null then
   select value into old_a from jsonb_array_elements(r.agreements) where value->>'id'=aid::text;
   if old_a is null then raise exception 'Vínculo de tarefa inválido'; end if;
   a:=old_a;
  else
   a:=a-'taskId';
   if p_create and coalesce((a->>'createTask')::boolean,false) then
    if a->>'owner'='unknown' then raise exception 'Defina o responsável antes de criar a tarefa'; end if;
    if a->>'owner'='other' and (nullif(btrim(a->>'person'),'') is null or nullif(a->>'followUp','') is null) then raise exception 'Informe responsável e acompanhamento'; end if;
    n:=coalesce((a->>'minutes')::integer,30);
    insert into public.torre_tasks(user_id,title,description,area,duration_minutes,due_date,status,waiting_for,follow_up_date)
    values(u,btrim(a->>'title'),coalesce(a->>'sourceText',''),'professional',n,nullif(a->>'due','')::date,
      case when a->>'owner'='other' then 'waiting' else 'todo' end,
      case when a->>'owner'='other' then btrim(a->>'person') else null end,
      case when a->>'owner'='other' then nullif(a->>'followUp','')::date else null end) returning id into task;
    if a->>'owner' = 'other' then
     select * into waiting_person
     from public.torre_people
     where user_id = u
       and lower(btrim(name)) = lower(btrim(a->>'person'));
     if found then
      perform public.torre_set_task_people(
       task,
       jsonb_build_array(jsonb_build_object(
        'personId', waiting_person.id,
        'name', btrim(waiting_person.name),
        'role', 'waiting_for'
       ))
      );
     end if;
    end if;
    insert into public.torre_conversation_tasks(agreement_id,user_id,conversation_id,task_id) values(aid,u,p_id,task);
    a:=a||jsonb_build_object('taskId',task,'createTask',false);
   end if;
  end if;
  actions:=actions||jsonb_build_array(a);
 end loop;
 if exists(select 1 from public.torre_conversation_tasks where conversation_id=p_id and user_id=u and not(agreement_id=any(ids))) then raise exception 'Preserve combinados com tarefas vinculadas'; end if;
 update public.torre_conversations set conversation_date=p_date,state=p_state,raw_text=coalesce(p_content->>'raw_text',''),check_in=coalesce(p_content->>'check_in',''),decisions=coalesce(p_content->>'decisions',''),agreements=actions,version=version+1,last_request=p_request,updated_at=now() where id=p_id and user_id=u returning * into r;
 return to_jsonb(r);
end $$;
