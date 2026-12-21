import type { Task } from './task'
import type { Label } from './features'
import { isRadarTheme, radarLabelId } from './radar/radarModel'

export type BayReview = { task_id: string; temperature: string; next_review_date: string | null }
const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' })

export function bayData(tasks: Task[], labels: Label[], reviews: BayReview[]) {
  const active = tasks.filter(task => !task.done)
  const names = new Map(labels.filter(label => !label.archived).map(label => [label.id, label.name]))
  const radar = radarLabelId(labels)
  const records = new Map(reviews.map(row => [row.task_id, row]))
  const tarefas = active.map(task => {
    const themes = (task.labelIds ?? []).map(id => names.get(id)).filter(Boolean)
    const people = (task.people ?? []).map(person => [person.name, person.role === 'waiting_for' ? 'w' : 'i'])
    if (task.waitingFor?.trim() && !people.some(person => person[1] === 'w')) {
      people.push([task.waitingFor.trim(), 'w'])
    }
    const record = records.get(task.id)
    const review = isRadarTheme(task, radar) ? [record?.temperature ?? 'observar', record?.next_review_date ?? null] : null
    const created = Date.parse(task.createdAt ?? '')
    return [
      task.title, task.area === 'Pessoal' ? 'p' : 'w', task.situation === 'waiting' ? 'w' : 't',
      task.due || null, task.followUp || null, task.priority?.[0] ?? 'n', themes, people, review,
      Number.isFinite(created) ? dateFormat.format(created) : null,
    ]
  })
  return { tarefas, ids: active.map(task => task.id) }
}
