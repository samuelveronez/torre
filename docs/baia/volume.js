// Cenários temporários para testar a mesa com volume. Nada daqui é gravado.
import { shift } from './model.js'

export const volumeSizes = [0, 1, 4, 15, 80]
export const volumeAddress = 'subscriptions'
export const isDemo = (id) => String(id).startsWith('demo-')

const folderPlans = {
  15: [
    ['Contratos', 5],
    ['Renovações', 6],
    ['Planos', 3],
  ],
  80: [
    ['Contratos', 28],
    ['Renovações', 31],
    ['Planos', 12],
    ['Seguros', 8],
  ],
}
const subjects = {
  Contratos: [
    'Contrato de internet',
    'Contrato de streaming',
    'Contrato do celular',
    'Contrato da academia',
    'Contrato de energia',
    'Contrato do condomínio',
    'Contrato do seguro',
  ],
  Renovações: [
    'Renovar seguro do carro',
    'Renovar domínio do site',
    'Renovar plano de saúde',
    'Renovar licença de software',
    'Renovar assinatura anual',
    'Renovar seguro residencial',
  ],
  Planos: [
    'Comparar planos de celular',
    'Comparar planos de internet',
    'Comparar planos de streaming',
    'Revisar plano de dados',
  ],
  Seguros: ['Cotar seguro de vida', 'Cotar seguro viagem', 'Cotar seguro de bicicleta', 'Cotar seguro do celular'],
}
const loose = [
  { title: 'Revisar cobrança', offset: -1, priority: 'Alta' },
  { title: 'Cancelar assinatura', person: 'Atendimento' },
  { title: 'Ver renovação', offset: 1 },
  { title: 'Comparar planos' },
]

function folderTitle(folder, index) {
  const names = subjects[folder]
  const round = Math.floor(index / names.length)
  return names[index % names.length] + (round ? ' ' + (round + 1) : '')
}

// Atributos distribuídos de forma fixa: o primeiro item de cada pasta guarda um sinal diferente.
function folderAttributes(folder, index) {
  if (folder === 'Renovações' && index === 0) return { offset: 1 }
  if (folder === 'Renovações' && index % 7 === 3) return { offset: 4 }
  if (folder === 'Contratos' && index === 0) return { waiting: true, person: 'Operadora' }
  if (folder === 'Planos' && index === 0) return { review: true }
  return {}
}

function build(base, day, extra) {
  const { offset, priority, person, waiting, review } = base
  return {
    address: volumeAddress,
    done: false,
    due: offset == null ? null : shift(day, offset),
    priority: priority || 'Normal',
    person: person || null,
    waiting: !!waiting,
    review: !!review,
    ...extra,
  }
}

export function volumeTasks(size, day, edits = {}) {
  if (!volumeSizes.includes(size)) throw new Error('Volume desconhecido')
  const tasks = []
  const slots = size > 4 ? null : loose.slice(0, size).map((_, i) => i)
  const first = loose[0]
  if (size <= 4) {
    loose.slice(0, size).forEach((base, i) => {
      tasks.push(build(base, day, { id: 'demo-' + i, n: i, title: base.title, slot: i, layout: slots }))
    })
  } else {
    tasks.push(build(first, day, { id: 'demo-0', n: 0, title: first.title, slot: 0 }))
    let n = 1
    for (const [folder, total] of folderPlans[size]) {
      for (let i = 0; i < total; i++, n++) {
        const base = folderAttributes(folder, i)
        tasks.push(build(base, day, { id: 'demo-' + n, n, title: folderTitle(folder, i), folder }))
      }
    }
  }
  return tasks.map((task) => ({ ...task, ...(edits[task.id] || {}) }))
}

export function withVolume(tasks, size, day, edits) {
  if (size == null) return tasks
  return [...tasks.filter((t) => t.address !== volumeAddress), ...volumeTasks(size, day, edits)]
}

const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR')
// Recebe os abertos de um lugar, já em ordem de urgência. Cada tarefa cai em um só lugar da mesa.
export function arrange(items) {
  const free = items.filter((t) => !t.folder).sort((a, b) => a.n - b.n)
  const names = new Map()
  for (const item of items) {
    if (!item.folder) continue
    if (!names.has(item.folder)) names.set(item.folder, [])
    names.get(item.folder).push(item)
  }
  const folders = [...names].map(([name, list]) => ({ name, items: list, top: list[0] })).sort(byName)
  return { free, folders }
}

// A ordem das tarefas dentro de cada grupo vem da lista já ordenada por urgência.
export function waitingGroups(items) {
  const groups = new Map()
  for (const item of items) {
    const person = item.person?.trim() || null
    if (!groups.has(person)) groups.set(person, [])
    groups.get(person).push(item)
  }
  const named = [...groups]
    .filter(([person]) => person !== null)
    .map(([name, list]) => ({ name, items: list }))
    .sort(byName)
  if (groups.has(null)) named.push({ name: 'Sem responsável', items: groups.get(null) })
  return named
}

export function inFilter(item, filter, day) {
  switch (filter) {
    case 'attention': return item.kind !== 'open'
    case 'today': return item.due === day
    case 'waiting': return !!item.waiting
    case 'people': return !!item.person
    case 'radar': return !!item.review || !!item.temperature
    default: return true
  }
}

export const normalize = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
export const matches = (item, query, context = '') => {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  const text = normalize([item.title, item.folder, item.reason, context].join(' '))
  return words.every((word) => text.includes(word))
}

export const applyEdits = (tasks, edits) => tasks.map((t) => ({ ...t, ...(edits[t.id] || {}) }))
