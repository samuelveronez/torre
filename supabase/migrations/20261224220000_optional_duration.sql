-- Duração opcional: distingue a duração informada pelo dono dos 30 min técnicos. Aditiva.
-- duration_minutes continua obrigatória: sem estimativa, a agenda usa 30 min como base.
-- O site e as Edge Functions funcionam antes e depois desta migration.
begin;

alter table public.torre_tasks add column duration_estimated boolean not null default false;
comment on column public.torre_tasks.duration_estimated is 'Falso: sem estimativa; duration_minutes é só a base técnica (30 min) para reservas.';

-- Os 30 min antigos não distinguem escolha de padrão: ficam sem estimativa. Os demais valores foram escolhidos.
update public.torre_tasks set duration_estimated=true where duration_minutes<>30;

-- Qualquer valor diferente do padrão é uma estimativa, inclusive vindo de versões antigas do site.
create function public.torre_duration_estimate() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.duration_minutes<>30 then new.duration_estimated:=true; end if;
 return new;
end $$;
create trigger torre_duration_estimate before insert or update on public.torre_tasks
 for each row execute function public.torre_duration_estimate();

-- As funções abaixo repetem a versão anterior e acrescentam somente duration_estimated.
create or replace function public.torre_save_task(p_task uuid,p_fields jsonb,p_at timestamptz default null,p_kind text default 'execution')
returns void language plpgsql set search_path='' as $$
declare owner uuid:=(select auth.uid()); t public.torre_tasks; existing boolean;
begin
 if owner is null then raise exception 'Entre na Torre'; end if;
 select * into t from public.torre_tasks where id=p_task and user_id=owner for update;
 existing:=found;
 if not existing then
  t:=jsonb_populate_record(null::public.torre_tasks,jsonb_build_object('area','personal','duration_minutes',30,'duration_estimated',false,'description','','status','todo','priority','none'));
 end if;
 t:=jsonb_populate_record(t,p_fields);
 if p_at is null then delete from public.torre_scheduled_blocks where user_id=owner and task_id=p_task; end if;
 if existing then
  update public.torre_tasks set title=t.title,description=t.description,reference_url=t.reference_url,area=t.area,duration_minutes=t.duration_minutes,duration_estimated=t.duration_estimated,due_date=t.due_date,status=t.status,waiting_for=t.waiting_for,follow_up_date=t.follow_up_date,priority=t.priority,focus_date=t.focus_date where id=p_task and user_id=owner;
 else
  insert into public.torre_tasks(id,user_id,title,description,reference_url,area,duration_minutes,duration_estimated,due_date,status,waiting_for,follow_up_date,priority,focus_date,radar_task_id)
  values(p_task,owner,t.title,t.description,t.reference_url,t.area,t.duration_minutes,t.duration_estimated,t.due_date,t.status,t.waiting_for,t.follow_up_date,t.priority,t.focus_date,t.radar_task_id);
 end if;
 if p_at is not null and t.status<>'completed' then
  -- Preserve unchanged existing blocks even after the displayed range is narrowed.
  if not exists(select 1 from public.torre_scheduled_blocks where user_id=owner and task_id=p_task and start_at=p_at and end_at=p_at+pg_catalog.make_interval(mins=>t.duration_minutes) and kind=p_kind) then
   delete from public.torre_scheduled_blocks where user_id=owner and task_id=p_task;
   insert into public.torre_scheduled_blocks(user_id,task_id,start_at,end_at,kind)
   values(owner,p_task,p_at,p_at+pg_catalog.make_interval(mins=>t.duration_minutes),p_kind);
  end if;
 end if;
end $$;

create or replace function public.torre_agent_write(p_user uuid,p_entity text,p_id uuid,p_patch jsonb,p_create boolean)
returns void language plpgsql set search_path='' as $$
declare t public.torre_tasks; l public.torre_labels; x uuid; labels jsonb; k text;
begin
 if jsonb_typeof(p_patch)<>'object' or p_patch='{}'::jsonb then raise exception 'Alteração vazia ou inválida'; end if;
 if p_entity='task' then
  -- Informar a duração é estimar, salvo quando o desfazer restaura o valor anterior.
  if p_patch ? 'duration_minutes' and not p_patch ? 'duration_estimated' then p_patch:=p_patch||jsonb_build_object('duration_estimated',true); end if;
  for k in select jsonb_object_keys(p_patch) loop
   if k not in ('title','description','reference_url','area','duration_minutes','duration_estimated','due_date','status','waiting_for','follow_up_date','priority','archived_at','label_ids') then raise exception 'Campo não permitido: %',k; end if;
  end loop;
  if p_create then
   t:=jsonb_populate_record(null::public.torre_tasks,jsonb_build_object('id',p_id,'user_id',p_user,'description','','area','personal','duration_minutes',30,'duration_estimated',false,'status','todo','source','torre','google_completion_pending',false,'priority','none')||p_patch);
   insert into public.torre_tasks(id,user_id,title,description,reference_url,area,duration_minutes,duration_estimated,due_date,status,waiting_for,follow_up_date,priority,archived_at)
   values(p_id,p_user,t.title,t.description,t.reference_url,t.area,t.duration_minutes,t.duration_estimated,t.due_date,t.status,t.waiting_for,t.follow_up_date,t.priority,t.archived_at);
  else
   select * into t from public.torre_tasks where id=p_id and user_id=p_user for update;
   if not found then raise exception 'Tarefa indisponível'; end if;
   if exists(select 1 from public.torre_scheduled_blocks where task_id=p_id and user_id=p_user) and p_patch ?| array['area','duration_minutes','status'] and p_patch->>'status' is distinct from 'completed' then raise exception 'Use o editor para decidir sobre o horário reservado'; end if;
   t:=jsonb_populate_record(t,p_patch);
   update public.torre_tasks set title=t.title,description=t.description,reference_url=t.reference_url,area=t.area,duration_minutes=t.duration_minutes,duration_estimated=t.duration_estimated,due_date=t.due_date,status=t.status,waiting_for=t.waiting_for,follow_up_date=t.follow_up_date,priority=t.priority,archived_at=t.archived_at where id=p_id and user_id=p_user;

  end if;
  if p_patch ? 'label_ids' then
   labels:=p_patch->'label_ids';
   if jsonb_typeof(labels)<>'array' or jsonb_array_length(labels)>50 then raise exception 'Labels inválidas'; end if;
   for x in select value::uuid from jsonb_array_elements_text(labels) loop
    perform 1 from public.torre_labels where id=x and user_id=p_user and not archived for share;
    if not found then raise exception 'Label indisponível'; end if;
   end loop;
   delete from public.torre_task_labels where task_id=p_id and user_id=p_user;
   insert into public.torre_task_labels(user_id,task_id,label_id) select distinct p_user,p_id,value::uuid from jsonb_array_elements_text(labels);
  end if;
 elsif p_entity='label' then
  for k in select jsonb_object_keys(p_patch) loop
   if k not in ('name','description','color','archived') then raise exception 'Campo de label não permitido'; end if;
  end loop;
  if p_create then
   l:=jsonb_populate_record(null::public.torre_labels,jsonb_build_object('description','','color','#2563eb','archived',false)||p_patch);
   insert into public.torre_labels(id,user_id,name,description,color,archived) values(p_id,p_user,l.name,l.description,l.color,l.archived);
  else
   select * into l from public.torre_labels where id=p_id and user_id=p_user for update;
   if not found then raise exception 'Label indisponível'; end if;
   l:=jsonb_populate_record(l,p_patch);
   update public.torre_labels set name=l.name,description=l.description,color=l.color,archived=l.archived where id=p_id and user_id=p_user;
  end if;
 else raise exception 'Recurso inválido'; end if;
end $$;

create or replace function public.torre_agent_apply(p_user uuid,p_run uuid,p_undo boolean default false)
returns jsonb language plpgsql set search_path='' as $$
declare r public.torre_agent_runs; op jsonb; before_value jsonb; after_value jsonb; changes jsonb:='[]'; patch jsonb; entity text; target uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('torre-agent:'||p_user::text,0));
 select * into r from public.torre_agent_runs where id=p_run and user_id=p_user for update;
 if not found then raise exception 'Pedido indisponível'; end if;
 if (not p_undo and r.state='applied') or (p_undo and r.state='undone') then return to_jsonb(r); end if;
 if p_undo then
  if r.state<>'applied' then raise exception 'Pedido não pode ser desfeito'; end if;
  for op in select value from jsonb_array_elements(r.audit) with ordinality a(value,n) order by n desc loop
   entity:=op->>'entity';target:=(op->>'id')::uuid;
   after_value:=public.torre_agent_snapshot(p_user,entity,target);
   if after_value is distinct from op->'after' then raise exception 'O registro mudou depois desta ação. Revise antes de desfazer.'; end if;
   before_value:=nullif(op->'before','null'::jsonb);
   if before_value is null then
    if entity='task' then patch:=jsonb_build_object('archived_at',now(),'label_ids','[]'::jsonb);
    else
     if exists(select 1 from public.torre_task_labels where user_id=p_user and label_id=target) then raise exception 'A label já tem vínculos. Remova-os antes de desfazer sua criação.'; end if;
     patch:=jsonb_build_object('archived',true);
    end if;
   else
    -- Only restore fields changed by this action; generated and integration fields stay server-owned.
    patch:='{}';
    for entity in select jsonb_object_keys(op->'patch') loop patch:=patch||jsonb_build_object(entity,before_value->entity); end loop;
    entity:=op->>'entity';
    if entity='task' and patch ? 'duration_minutes' then patch:=patch||jsonb_build_object('duration_estimated',coalesce((before_value->>'duration_estimated')::boolean,true)); end if;
   end if;
   perform public.torre_agent_write(p_user,entity,target,patch,false);
  end loop;
  update public.torre_agent_runs set state='undone' where id=p_run returning * into r;
 else
  if r.mode<>'execute' or r.state<>'ready' or r.expires_at<now() then raise exception 'Proposta expirada ou indisponível. Envie um novo pedido.'; end if;
  if jsonb_typeof(r.operations)<>'array' or jsonb_array_length(r.operations) not between 1 and 50 then raise exception 'Operações inválidas'; end if;
  for op in select value from jsonb_array_elements(r.operations) loop
   entity:=op->>'entity';target:=(op->>'id')::uuid;patch:=op->'patch';
   before_value:=public.torre_agent_snapshot(p_user,entity,target);
   if before_value is distinct from nullif(op->'before','null'::jsonb) then raise exception 'O registro mudou. Envie novamente para reavaliar.'; end if;
   perform public.torre_agent_write(p_user,entity,target,patch,before_value is null);
   after_value:=public.torre_agent_snapshot(p_user,entity,target);
   changes:=changes||jsonb_build_array(jsonb_build_object('entity',entity,'id',target,'before',before_value,'after',after_value,'patch',patch));
  end loop;
  update public.torre_agent_runs set state='applied',audit=changes where id=p_run returning * into r;
 end if;
 return to_jsonb(r);
end $$;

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
    insert into public.torre_tasks(user_id,title,description,area,duration_minutes,duration_estimated,due_date,status,waiting_for,follow_up_date)
    values(u,btrim(a->>'title'),coalesce(a->>'sourceText',''),'professional',n,coalesce((a->>'minutesEstimated')::boolean,false),nullif(a->>'due','')::date,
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

commit;
