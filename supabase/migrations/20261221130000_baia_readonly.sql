-- Somente leitura. O formato segue a ordem dos campos de buildReal.
begin;
create function public.torre_baia_snapshot()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object('tarefas', coalesce(jsonb_agg(jsonb_build_array(
    t.title,
    case t.area when 'personal' then 'p' else 'w' end,
    case t.status when 'waiting' then 'w' else 't' end,
    t.due_date, t.follow_up_date, left(t.priority, 1),
    coalesce((
      select jsonb_agg(l.name order by l.name)
      from public.torre_task_labels tl
      join public.torre_labels l on l.user_id = tl.user_id and l.id = tl.label_id
      where tl.user_id = t.user_id and tl.task_id = t.id and not l.archived
    ), '[]'::jsonb),
    coalesce((
      select jsonb_agg(jsonb_build_array(p.name, left(p.role, 1)) order by p.name, p.role)
      from public.torre_task_people p
      where p.user_id = t.user_id and p.task_id = t.id
    ), '[]'::jsonb),
    case when theme.task_id is not null then
      jsonb_build_array(coalesce(r.temperature, 'observar'), r.next_review_date) end,
    (t.created_at at time zone 'America/Sao_Paulo')::date
  ) order by t.created_at, t.id), '[]'::jsonb))
  from public.torre_tasks t
  left join public.torre_radar_themes theme on theme.user_id = t.user_id and theme.task_id = t.id
  left join public.torre_radar r on r.user_id = t.user_id and r.task_id = t.id
  where t.user_id = (select auth.uid()) and t.archived_at is null and t.status in ('todo','waiting')
$$;
revoke all on function public.torre_baia_snapshot() from public, anon;
grant execute on function public.torre_baia_snapshot() to authenticated;
commit;
