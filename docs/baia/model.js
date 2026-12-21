import { baseSpot } from './layout.js'

// A ordem antiga só serve para importar baia25 e baiaClosed.
const demoAddresses = [
  ['orla', 'Casa da Orla', 6, 4, ['budget', 'architect']],
  ['investments', 'Investimentos', 7, 6, ['statement', 'advisor', 'fund']],
  ['subscriptions', 'Assinaturas', 8, 5, ['invoice', 'cancel', 'renew', 'plans']],
  ['library', 'Biblioteca', 0, 1, ['book', 'librarian']],
  ['homes', 'Residências', 1, 0, ['condo']],
  ['health', 'Saúde', 2, 2, ['exams', 'clinic', 'appointment']],
  ['light', 'Farol', 3, 3, ['priorities']],
  ['shops', 'Comércio', 4, 7, ['order', 'store']],
  ['offices', 'Escritórios', 5, 10, ['proposal', 'call', 'meeting', 'compare']],
  ['program', 'Programa GSA', 9, 9, ['program-review']],
  ['executive', 'Gestão executiva', 10, 10, ['report']],
  ['innovation', 'Inovação', 11, 11, ['pilot']],
  ['people', 'Gestão de pessoas', 12, 12, ['agenda', 'feedback']],
  ['workflow', 'Workflow', 13, 13, ['process']],
  ['salvage', 'Salvados', 14, 15, ['lot']],
].map(([id, name, building, room, legacyIds], index) => ({
  id,
  name,
  building,
  room,
  legacyIds,
  street: Math.floor(index / 3),
  look: Math.floor(index / 3),
  sprite: building,
  door: building % 3,
  spot: baseSpot(building),
  area: building < 9 ? 'Pessoal' : 'Profissional',
  district: ['investments', 'subscriptions'].includes(id) ? 'Finanças' : null,
}))

// A Baía pode trocar o conjunto de endereços (simulação com dados reais).
export let addresses = demoAddresses
export function useAddresses(list) {
  addresses = list
}
export const address = (id) => addresses.find((place) => place.id === id)
const examples = {
  budget: 'Revisar orçamento',
  architect: 'Ligar para o arquiteto',
  statement: 'Conferir extrato',
  advisor: 'Consultar gerente',
  fund: 'Rever aplicação',
  invoice: 'Revisar cobrança',
  cancel: 'Cancelar assinatura',
  renew: 'Ver renovação',
  plans: 'Comparar planos',
  book: 'Devolver livro',
  librarian: 'Falar com a biblioteca',
  condo: 'Revisar condomínio',
  exams: 'Conferir exames',
  clinic: 'Ligar para a clínica',
  appointment: 'Agendar consulta',
  priorities: 'Revisar prioridades',
  order: 'Conferir pedido',
  store: 'Falar com a loja',
  proposal: 'Ler proposta',
  call: 'Retornar ligação',
  meeting: 'Marcar reunião',
  compare: 'Comparar propostas',
  'program-review': 'Revisar programa',
  report: 'Preparar relatório',
  pilot: 'Avaliar piloto',
  agenda: 'Conferir pauta',
  feedback: 'Dar retorno',
  process: 'Revisar processo',
  lot: 'Conferir lote',
}
const attributes = {
  invoice: { offset: -1, priority: 'Alta' },
  renew: { offset: 1 },
  cancel: { person: 'Atendimento' },
  advisor: { waiting: true, person: 'Gerência' },
  pilot: { review: true },
}
const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' })
export const today = (now = new Date()) => dateFormat.format(now)
export function shift(day, by) {
  const date = new Date(day + 'T12:00:00Z')
  date.setUTCDate(date.getUTCDate() + by)
  return date.toISOString().slice(0, 10)
}

export function tasksFrom(records, day) {
  return addresses.flatMap((place) =>
    place.legacyIds.map((id) => {
      const meta = attributes[id] || {}
      return {
        id,
        address: place.id,
        title: records[id].title,
        done: records[id].done,
        due: meta.offset == null ? null : shift(day, meta.offset),
        priority: meta.priority || 'Normal',
        person: meta.person || null,
        waiting: !!meta.waiting,
        review: !!meta.review,
      }
    }),
  )
}

export const meanings = {
  late: 'Prazo vencido',
  soon: 'Prazo próximo',
  waiting: 'Retorno a cobrar',
  review: 'Revisão do Radar',
  stale: 'Sem prazo há vários dias',
  open: 'Em aberto',
}
const order = Object.keys(meanings)
const salience = ['recente', 'acentuado', 'critico']
const staleAfter = 14

function daysSince(date, day) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NaN
  return (Date.parse(day + 'T00:00:00Z') - Date.parse(date + 'T00:00:00Z')) / 86400000
}

function alertFor(task, day, tomorrow) {
  const dueIn = daysSince(task.due, day)
  if (dueIn > 0) {
    const level = dueIn >= 8 ? 2 : dueIn >= 3 ? 1 : 0
    return {
      kind: 'late',
      reason: dueIn === 1 ? 'Venceu ontem' : 'Venceu há ' + dueIn + ' dias',
      severity: salience[level],
      urgency: dueIn,
    }
  }
  if (task.due && task.due <= tomorrow && Number.isFinite(dueIn)) {
    return { kind: 'soon', reason: task.due === day ? 'Vence hoje' : 'Vence amanhã', urgency: dueIn }
  }
  if (task.waiting) return { kind: 'waiting', reason: meanings.waiting }
  if (task.temperature === 'Crítico') return { kind: 'review', reason: 'Radar crítico' }
  if (task.review) return { kind: 'review', reason: meanings.review }
  const age = daysSince(task.createdAt, day)
  if (!task.due && age >= staleAfter) {
    return { kind: 'stale', reason: 'Parada há ' + age + ' dias', urgency: age }
  }
  return { kind: 'open', reason: meanings.open }
}
export function summarize(tasks, day) {
  const groups = new Map()
  const tomorrow = shift(day, 1)
  for (const task of tasks) {
    if (task.done) continue
    const place = address(task.address)
    const item = { ...task, ...alertFor(task, day, tomorrow) }
    for (const key of [place.id, place.area, place.district, 'all'].filter(Boolean)) {
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(item)
    }
  }
  for (const items of groups.values()) {
    items.sort((a, b) =>
      order.indexOf(a.kind) - order.indexOf(b.kind) || (b.urgency ?? 0) - (a.urgency ?? 0),
    )
  }
  return (key) => groups.get(key) || []
}

export const storageKey = 'baia.ilustrada.v2'
const validTitle = (value) => typeof value === 'string' && !!value.trim()
const isObject = (value) => value && typeof value === 'object' && !Array.isArray(value)
function check(condition) {
  if (!condition) throw new Error('Dados da Baía incompatíveis')
}

export function migrate(groups, archive = {}) {
  check(Array.isArray(groups) && groups.length <= addresses.length && isObject(archive))
  const records = {}
  for (const [j, place] of addresses.entries()) {
    const row = groups[j]
    if (j < groups.length) check(Array.isArray(row) && row.length === place.legacyIds.length)
    place.legacyIds.forEach((id, i) => {
      const key = j + ':' + i
      const done = row ? row[i] === null : Object.hasOwn(archive, key)
      const title = done ? (archive[key] ?? examples[id]) : row ? row[i] : examples[id]
      check(validTitle(title))
      records[id] = { title, done }
    })
  }
  for (const key of Object.keys(archive)) {
    const [j, i] = key.split(':')
    check(key === j + ':' + i && addresses[j]?.legacyIds?.[i] && validTitle(archive[key]))
  }
  return records
}

export function loadState(storage) {
  try {
    const raw = storage.getItem(storageKey)
    if (raw !== null) {
      const saved = JSON.parse(raw)
      check(saved?.version === 2 && isObject(saved.records))
      check(Object.keys(saved.records).length === Object.keys(examples).length)
      for (const id of Object.keys(examples)) {
        const item = saved.records[id]
        check(validTitle(item?.title) && typeof item.done === 'boolean')
      }
      return { records: saved.records, raw }
    }
    const groups = JSON.parse(storage.getItem('baia25') ?? '[]')
    const archive = JSON.parse(storage.getItem('baiaClosed') ?? '{}')
    return { records: migrate(groups, archive), raw }
  } catch {
    return { records: migrate([]), temporary: true }
  }
}

export function update(state, id, done, title = state.records[id].title) {
  check(Object.hasOwn(examples, id) && validTitle(title) && typeof done === 'boolean')
  return { ...state, records: { ...state.records, [id]: { done, title } } }
}

export function persist(state, storage) {
  if (state.temporary) return state
  try {
    check(storage.getItem(storageKey) === state.raw)
    const raw = JSON.stringify({ version: 2, records: state.records })
    storage.setItem(storageKey, raw)
    return { ...state, raw }
  } catch {
    return { ...state, temporary: true }
  }
}
