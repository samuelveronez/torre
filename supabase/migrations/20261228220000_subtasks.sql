-- Subtarefas: etapas simples de uma tarefa ou de um tema do Radar (que também é uma tarefa).
-- Aditiva; não altera torre_tasks. Aplicar antes de publicar o site que lê a tabela.
begin;

create table public.torre_subtasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  task_id uuid not null,
  title text not null check (char_length(btrim(title)) between 1 and 180),
  done boolean not null default false,
  -- Fracionária: mover uma subtarefa grava só a linha dela.
  position double precision not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id,task_id) references public.torre_tasks(user_id,id) on delete cascade
);
create index torre_subtasks_task on public.torre_subtasks(user_id,task_id,position);

alter table public.torre_subtasks enable row level security;
revoke all on public.torre_subtasks from public,anon;
grant select,insert,update,delete on public.torre_subtasks to authenticated;
grant all on public.torre_subtasks to service_role;
create policy subtasks_owner on public.torre_subtasks for all to authenticated
  using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));

create trigger touch_updated_at before update on public.torre_subtasks
  for each row execute function public.torre_touch_updated_at();

commit;
