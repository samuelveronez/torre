import type { Task } from './task'
import type { Label } from './features'
import { labelMatchesArea } from './labelArea'
import { isRadarTheme, radarLabelId } from './radar/radarModel'
import { bayData, type BayReview } from './bayData'

export type BayChange = {
  before: Task
  after: Task
  labelsOnly: boolean
}
export type BayRequest = {
  action: 'edit' | 'complete' | 'reopen' | 'move' | 'undo' | 'received' | 'follow'
  index: number
  title?: string
  due?: string
  priority?: Task['priority']
  destination?: string
  followUp?: string
}

export function baySnapshot(tasks: Task[], labels: Label[], reviews: BayReview[]) {
  const { tarefas, ids } = bayData(tasks, labels, reviews)
  const radar = radarLabelId(labels)
  const closed = tasks.filter(task => task.done && !isRadarTheme(task, radar))
  const destinations = labels.filter(label => !label.archived && label.id !== radar)
    .map(label => ({ name: label.name, area: label.area ?? 'both' }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
  const history = closed.map((task, index) => ({
    title: task.title, area: task.area, index: ids.length + index,
  }))
  const summary = {
    personal: tasks.filter(t => !t.done && t.area === 'Pessoal').length,
    work: tasks.filter(t => !t.done && t.area === 'Profissional').length,
    waiting: tasks.filter(t => !t.done && t.situation === 'waiting').length,
    radar: tasks.filter(t => !t.done && isRadarTheme(t, radar)).length,
  }
  return {
    ids: [...ids, ...closed.map(task => task.id)],
    data: { tarefas, history, destinations, summary, strictArea: true },
  }
}

export function planBayChange(task: Task, labels: Label[], request: BayRequest): BayChange {
  const { action, title, due, priority, destination } = request
  if (isRadarTheme(task, radarLabelId(labels)) || task.done !== (action === 'reopen')) {
    throw new Error('A tarefa mudou. Abra novamente a Baía.')
  }
  if (task.labelIds?.some(id => !labels.some(label => label.id === id))) {
    throw new Error('As etiquetas ainda não foram carregadas. Atualize a Torre antes de salvar.')
  }
  const after = { ...task }
  if (action === 'follow' || action === 'received') {
    if (task.situation !== 'waiting') throw new Error('A tarefa já saiu de Aguardando.')
    if (action === 'received') {
      after.situation = 'todo'
      after.waitingFor = ''
      after.followUp = ''
      after.at = undefined
      after.reservationKind = 'execution'
    } else {
      const date = request.followUp ?? ''
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date))
        || new Date(date).toISOString().slice(0, 10) !== date) throw new Error('Escolha uma data válida.')
      after.followUp = date
    }
  } else if (action === 'move') {
    const candidates = labels.filter(l => !l.archived && labelMatchesArea(l, task.area)
      && l.id !== radarLabelId(labels) && l.name === destination)
    const active = labels.filter(l => !l.archived && task.labelIds?.includes(l.id))
    if (candidates.length !== 1 || active.length > 1 || active[0]?.id === candidates[0].id) {
      throw new Error('Escolha uma etiqueta válida da mesma área.')
    }
    const retained = (task.labelIds ?? []).filter(id => id !== active[0]?.id)
    after.labelIds = [...retained, candidates[0].id]
  } else if (action === 'reopen') {
    after.done = false
    if (task.waitingFor && task.followUp) after.situation = 'waiting'
  } else if (action === 'edit' || action === 'complete') {
    if (!title?.trim() || title.trim().length > 180 || typeof due !== 'string'
      || (due && (!/^\d{4}-\d\d-\d\d$/.test(due) || !Number.isFinite(Date.parse(due))
        || new Date(due).toISOString().slice(0, 10) !== due))
      || !priority || !['none', 'low', 'medium', 'high'].includes(priority)) {
      throw new Error('Confira o título, o prazo e a prioridade.')
    }
    after.title = title.trim()
    after.due = due
    after.priority = priority
    if (action === 'complete') {
      after.done = true
      after.at = undefined
    }
  } else throw new Error('Operação inválida.')
  return { before: task, after, labelsOnly: action === 'move' }
}

export function sameLabels(a: string[] = [], b: string[] = []) {
  return a.length === b.length && a.every(id => b.includes(id))
}

export function matchesChange(task: Task, expected: Task) {
  return (task.followUp || '') === (expected.followUp || '')
    && (task.waitingFor || '') === (expected.waitingFor || '')
    && (task.done || (task.situation ?? 'todo') === (expected.situation ?? 'todo'))
    && task.id === expected.id && task.done === expected.done && task.title === expected.title
    && task.due === expected.due && task.priority === expected.priority && sameLabels(task.labelIds, expected.labelIds)
    && (task.at ? Date.parse(task.at) : null) === (expected.at ? Date.parse(expected.at) : null)
}

export function reverseBayChange(task: Task, change: BayChange): BayChange {
  if (!matchesChange(task, change.after)) throw new Error('A tarefa mudou. Confira na Torre antes de desfazer.')
  const { before, labelsOnly } = change
  const after = labelsOnly ? { ...task, labelIds: before.labelIds } : {
    ...task, title: before.title, due: before.due, priority: before.priority,
    done: before.done, at: before.at, situation: before.situation, reservationKind: before.reservationKind,
    waitingFor: before.waitingFor, followUp: before.followUp,
  }
  return { before: task, after, labelsOnly }
}
