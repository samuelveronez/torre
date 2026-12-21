import type { Task } from './task'
import type { Calendar, CalendarEvent } from './features'
import type { Hours } from './useCloudData'
import { dateKey, dayGroups } from './taskView'
import { hourToClock } from './hourClock'
import type { BayReview } from './bayData'

export type Contact = { id: string; name: string }
export type ConversationDate = { person_id: string; conversation_date: string }
export type BayContext = {
  people: Contact[]
  events: CalendarEvent[]
  calendars: Calendar[]
  hours: Hours[]
  stale: boolean
}
export type BayLink = {
  action: 'history' | 'conversation' | 'new' | 'week' | 'reserve'
  id?: string
  name?: string
  area?: Task['area']
}

const key = (name: string) => name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR')

export function contactsFor(tasks: Task[], people: Contact[], dates: ConversationDate[]) {
  const contacts = new Map<string, { name: string; id: string; items: number[]; waiting: number[]; dates: string[] }>()
  const names = new Map<string, string>()
  for (const person of people) {
    const normalized = key(person.name)
    names.set(normalized, names.has(normalized) ? '' : person.id)
  }
  function get(name: string, id?: string | null) {
    const personId = id || names.get(key(name)) || ''
    const identity = personId || 'name:' + key(name)
    if (!contacts.has(identity)) contacts.set(identity, { name: name.trim(), id: personId, items: [], waiting: [], dates: [] })
    return contacts.get(identity)!
  }
  for (const person of people) get(person.name, person.id)
  for (const row of dates) contacts.get(row.person_id)?.dates.push(row.conversation_date)
  tasks.forEach((task, index) => {
    const linked = [...(task.people ?? [])]
    if (task.waitingFor?.trim() && !linked.some(person => person.role === 'waiting_for')) {
      linked.push({ name: task.waitingFor, personId: null, role: 'waiting_for' })
    }
    for (const person of linked) {
      if (!person.name.trim()) continue
      const contact = get(person.name, person.personId)
      if (!contact.items.includes(index)) contact.items.push(index)
      if (task.situation === 'waiting' && person.role === 'waiting_for' && !contact.waiting.includes(index)) {
        contact.waiting.push(index)
      }
    }
  })
  return [...contacts.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
}

type Entry = { start: number; end: number; title: string; blocks: boolean; index?: number; allDay?: boolean }

export function freeMinutes(from: number, to: number, intervals: { start: number; end: number }[]) {
  let cursor = from
  let free = 0
  for (const { start, end } of [...intervals].sort((a, b) => a.start - b.start)) {
    if (end <= cursor || start >= to || end <= start) continue
    free += Math.max(0, start - cursor)
    cursor = Math.max(cursor, end)
  }
  return free + Math.max(0, to - cursor)
}

function agenda(date: Date, active: Task[], context: BayContext) {
  const from = new Date(date)
  from.setHours(0, 0, 0, 0)
  const to = new Date(from)
  to.setDate(to.getDate() + 1)
  const entries: Entry[] = []
  const minute = (timestamp: number) => Math.min(1440, Math.max(0, (timestamp - from.getTime()) / 60000))
  for (const event of context.events) {
    const calendar = context.calendars.find(c => c.id === event.calendar_id && c.selected)
    const start = Date.parse(event.start_at)
    const end = Date.parse(event.end_at)
    if (!calendar || event.response_status === 'declined' || start >= +to || end <= +from) continue
    entries.push({
      start: minute(start), end: minute(end), allDay: event.all_day,
      blocks: calendar.blocks_time && event.blocks_time,
      title: calendar.mode === 'busy' ? 'Ocupado' : event.title || 'Compromisso',
    })
  }
  active.forEach((task, index) => {
    if (!task.at) return
    const start = Date.parse(task.at)
    const end = start + task.minutes * 60000
    if (start >= +to || end <= +from) return
    const reminder = task.reservationKind === 'reminder'
    entries.push({ start: minute(start), end: minute(end), title: (reminder ? 'Lembrete · ' : '') + task.title, blocks: !reminder, index })
  })
  entries.sort((a, b) => a.start - b.start)
  const hours = context.hours[date.getDay()]
  const occupied = entries.filter(e => e.blocks).map(({ start, end }) => ({ start, end }))
  if (hours?.lunch?.enabled) occupied.push({ start: hours.lunch.start * 60, end: hours.lunch.end * 60 })
  const now = date.getHours() * 60 + date.getMinutes()
  const available = hours?.enabled ? Math.floor(freeMinutes(Math.max(hours.start * 60, now), hours.end * 60, occupied)) : null
  return {
    available,
    next: entries.findIndex(e => !e.allDay && e.start >= now),
    entries: entries.map(e => ({
      title: e.title, index: e.index,
      time: e.allDay ? 'Dia inteiro' : hourToClock(e.start / 60) + ' – ' + hourToClock(e.end / 60),
    })),
  }
}

export function dailyPlan(tasks: Task[], reviews: BayReview[], context: BayContext, now: Date, token: (id: string) => number) {
  const active = tasks.filter(task => !task.done)
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(0, 0, 0, 0)
  return {
    ...dailyRoute(tasks, reviews, now, token),
    stale: context.stale,
    agenda: agenda(now, active, context),
    tomorrow: agenda(tomorrow, active, context),
  }
}

export function dailyRoute(tasks: Task[], reviews: BayReview[], now: Date, token: (id: string) => number) {
  const day = dateKey(now)
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(0, 0, 0, 0)
  const weekStart = new Date(now)
  weekStart.setHours(0, 0, 0, 0)
  weekStart.setDate(now.getDate() - (now.getDay() + 6) % 7)
  const sunday = new Date(weekStart)
  sunday.setDate(sunday.getDate() + 6)
  const weekEnd = dateKey(sunday)
  const active = tasks.filter(t => !t.done)
  const radar = new Map(reviews.map(row => [row.task_id, row]))
  const group = dayGroups(active.filter(t => !radar.has(t.id)), now)
  const indexes = new Map(active.map((task, index) => [task.id, index]))
  const indexOf = (task: Task) => indexes.get(task.id)!
  const review = active.filter(task => {
    const row = radar.get(task.id)
    return row && (row.temperature === 'critico' || (row.next_review_date && row.next_review_date <= day))
  })
  const focus = active.filter(t => t.focusDate === day && !radar.has(t.id))
  const queue = [...new Set([...group.late, ...group.follow, ...group.reserved, ...group.due, ...focus, ...review].map(indexOf))]
  return {
    weekEnd,
    weekCompleted: tasks.filter(t => t.done && t.completedAt && Date.parse(t.completedAt) >= +weekStart && Date.parse(t.completedAt) <= +now).length,
    week: active.filter(task => {
      const deadline = radar.get(task.id)?.next_review_date || (task.situation === 'waiting' ? task.followUp : task.due)
      return deadline && deadline <= weekEnd
    }).map(indexOf),
    day, queue, tokens: active.map(task => token(task.id)),
    late: group.late.map(indexOf), due: group.due.map(indexOf), follow: group.follow.map(indexOf),
    review: review.map(indexOf), focus: focus.map(indexOf),
    completed: tasks.filter(t => t.done && t.completedAt && dateKey(new Date(t.completedAt)) === day).map(t => t.title),
    tomorrowDue: active.filter(t => t.due === dateKey(tomorrow) || t.followUp === dateKey(tomorrow)).map(indexOf),
  }
}
