// A simulação e a sessão da Torre usam o mesmo modelo de endereços.
// O arquivo dados-reais.json é local, ignorado pelo Git e nunca é publicado.
import { shift } from './model.js'
import { plan, spriteNames, generic as defaultGeneric } from './layout.js'

// Configurações que o dono pode mudar em configuracoes.json (ver o arquivo). Estes são os padrões.
export const defaults = {
  limiteLoteProprio: 4,
  lotesAtribuidos: { Família: 'pessoal', Saúde: 'pessoal', Compras: 'pessoal', Salvados: 'profissional' },
  prediosDeMarca: { GSA: 'onda', Herzog: 'art-deco', Radar: 'patio', Salvados: 'galpao', Saúde: 'saude', Família: 'casa-da-orla' },
  reservados: ['inovacao', 'investimentos'],
  genericos: {
    pessoal: ['casa-da-orla', 'assinaturas', 'biblioteca', 'residencias', 'saude', 'farol', 'comercio'],
    profissional: ['vidro', 'escritorios'],
  },
}
const sides = { pessoal: 'p', profissional: 'w' }
const nameOf = Object.fromEntries(Object.entries(spriteNames).map(([name, n]) => [n, name]))

// Junta o arquivo do dono com os padrões e valida: o que estiver errado é ignorado e listado em problems.
export function resolveSettings(raw = {}) {
  const problems = []
  const known = (name, where) => {
    if (spriteNames[name] != null) return spriteNames[name]
    problems.push(where + ': desenho "' + name + '" não existe (use ' + Object.keys(spriteNames).join(', ') + ')')
    return null
  }
  const pick = (key, fallback) => (raw[key] === undefined ? fallback : raw[key])
  let ownLot = pick('limiteLoteProprio', defaults.limiteLoteProprio)
  if (!Number.isInteger(ownLot) || ownLot < 1) {
    problems.push('limiteLoteProprio: use um número inteiro a partir de 1')
    ownLot = defaults.limiteLoteProprio
  }
  const reservedNames = pick('reservados', defaults.reservados)
  const reserved = new Set(reservedNames.map((name) => known(name, 'reservados')).filter((n) => n != null))
  const assigned = {}
  for (const [theme, side] of Object.entries(pick('lotesAtribuidos', defaults.lotesAtribuidos))) {
    if (sides[side]) assigned[theme] = sides[side]
    else problems.push('lotesAtribuidos: "' + theme + '" precisa de "pessoal" ou "profissional"')
  }
  const landmarks = {}
  for (const [theme, name] of Object.entries(pick('prediosDeMarca', defaults.prediosDeMarca))) {
    const n = known(name, 'prediosDeMarca')
    if (n == null) continue
    if (reserved.has(n)) problems.push('prediosDeMarca: "' + name + '" está em reservados e foi ignorado')
    else landmarks[theme] = n
  }
  const wanted = pick('genericos', defaults.genericos)
  const generic = {}
  for (const [area, key] of [['Pessoal', 'pessoal'], ['Profissional', 'profissional']]) {
    const list = (wanted[key] || [])
      .map((name) => known(name, 'genericos.' + key))
      .filter((n) => n != null && !reserved.has(n))
    if (list.length) generic[area] = list
    else {
      problems.push('genericos.' + key + ': lista vazia; usando o padrão')
      generic[area] = defaultGeneric[area]
    }
  }
  return { ownLot, assigned, landmarks, generic, reserved: [...reserved], problems }
}
export const describeSprite = (n) => nameOf[n]

const priorities = { n: 'Normal', l: 'Baixa', m: 'Média', h: 'Alta' }
const temperatures = { critico: 'Crítico', atencao: 'Atenção', observar: 'Observar' }
export const capacity = 4
export const waitingFolder = 'Aguardando'

const slug = (text) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
const areaName = { p: 'Pessoal', w: 'Profissional' }
export const catchall = { p: { id: 'correspondencias', name: 'Correspondências' }, w: { id: 'outros', name: 'Outros temas' } }

const isCorrespondence = (row) => row?.area === 'p' && row.themes.length === 0

export function correspondenceTargets(sim, id) {
  const task = sim.tasks.find((item) => item.id === id)
  const row = sim.rows[task?.sourceIndex]
  if (row?.themes.length > 1) {
    return sim.addresses.filter((place) => place.id !== task.address && place.area === areaName[row.area]
      && !place.free && row.themes.includes(place.theme))
  }
  if (task?.address !== catchall.p.id) return []
  if (!task || !isCorrespondence(sim.rows[task.sourceIndex])) return []
  return sim.addresses
    .filter((place) => place.area === areaName.p && place.theme && !place.free)
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
}

function folderOf(address, row) {
  if (row.status === 'w') return waitingFolder
  if (address.theme === 'Radar') return temperatures[row.radar?.[0]] || 'Revisar'
  if (address.id === catchall.p.id && isCorrespondence(row)) return 'Sem tema'
  if (address.id === catchall.w.id) return row.theme || 'Sem tema'
  if (row.radar) return 'Radar'
  return row.due ? 'Com prazo' : 'Sem prazo'
}

// O limite vale para ganhar um lote. Um tema estabelecido mantém seu lado, salvo atribuição explícita.
export function addressesFor(rows, assignments, ownLot, existing = new Map()) {
  const stats = new Map()
  for (const row of rows) {
    for (const theme of row.themes) {
      const stat = stats.get(theme) || { theme, total: 0, w: 0, p: 0 }
      stat.total += 1
      stat[row.area] += 1
      stats.set(theme, stat)
    }
  }
  const owners = []
  for (const theme of new Set([...Object.keys(assignments), ...existing.keys()])) {
    if (!stats.has(theme)) stats.set(theme, { theme, total: 0, w: 0, p: 0 })
  }
  for (const stat of stats.values()) {
    const assigned = Object.hasOwn(assignments, stat.theme) ? assignments[stat.theme] : null
    const side = assigned || existing.get(stat.theme)
    if (!side && stat.total < ownLot) continue
    owners.push({ ...stat, area: side || (stat.w >= stat.p ? 'w' : 'p') })
  }
  return owners
}

export function buildReal(data, day, config = resolveSettings(), positions = {}, correspondenceEdits = new Map()) {
  const rows = data.tarefas.map(([title, area, status, due, followUp, priority, themes, people, radar, createdAt], i) => ({
    index: i,
    title,
    area,
    status,
    due: Number.isInteger(due) ? shift(day, due) : due,
    createdAt: Number.isInteger(createdAt) ? shift(day, createdAt) : createdAt,
    followUp,
    priority,
    themes: [...new Set(themes)],
    people,
    radar,
  }))
  const existing = new Map()
  const savedSlots = (area) => [...(positions[area] ?? []), ...(positions.Norte?.[area] ?? [])]
  for (const [side, area] of Object.entries(areaName)) {
    for (const saved of savedSlots(area)) {
      if (saved?.theme) existing.set(saved.theme, side)
    }
  }
  const owners = addressesFor(rows, config.assigned, config.ownLot, existing)
  const ownerOf = new Map(owners.map((o) => [o.theme, o]))
  const places = new Map()
  const lots = new Map()
  const lotFor = (id, name, area, theme) => {
    if (!lots.has(id)) lots.set(id, { id, name, area, theme, total: 0 })
    return lots.get(id)
  }
  // No modo integrado a área da tarefa prevalece, inclusive para etiquetas compartilhadas.
  function themeLot(theme, side) {
    const suffix = data.strictArea ? side + '-' + encodeURIComponent(theme) : slug(theme)
    return lotFor('tema-' + suffix, theme, side, theme)
  }
  if (data.strictArea) {
    for (const side of ['p', 'w']) {
      for (const saved of savedSlots(areaName[side])) {
        if (saved?.theme) themeLot(saved.theme, side)
      }
    }
  } else {
    for (const owner of owners) themeLot(owner.theme, owner.area)
  }
  for (const [side, { id, name }] of Object.entries(catchall)) {
    if (savedSlots(areaName[side]).some((saved) => saved?.id === id)) lotFor(id, name, side, null)
  }
  for (const row of rows) {
    // Com vários temas, vale o mais específico: o que tem menos tarefas no total.
    const mine = row.themes
      .filter((t) => ownerOf.has(t))
      .sort((a, b) => ownerOf.get(a).total - ownerOf.get(b).total || a.localeCompare(b))
    let lot
    const destination = lots.get(correspondenceEdits.get('demo-r' + row.index))
    const eligible = isCorrespondence(row) || (row.themes.length > 1 && mine.includes(destination?.theme))
    if (eligible && destination?.area === row.area && destination.theme) {
      lot = destination
      row.theme = destination.theme
    } else if (mine.length) {
      const owner = ownerOf.get(mine[0])
      lot = themeLot(owner.theme, data.strictArea ? row.area : owner.area)
      row.theme = owner.theme
    } else {
      const fallback = catchall[row.area]
      lot = lotFor(fallback.id, fallback.name, row.area, null)
      row.theme = row.themes[0] || null
    }
    lot.total += 1
    row.address = lot.id
    if (!places.has(lot.id)) places.set(lot.id, [])
    places.get(lot.id).push(row)
  }
  const entries = [...lots.values()]
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'pt'))
    .map((lot) => ({
      id: lot.id,
      name: lot.name,
      area: areaName[lot.area],
      theme: lot.theme,
      weight: lot.total,
      ...(config.landmarks[lot.theme] != null ? { sprite: config.landmarks[lot.theme] } : {}),
    }))
  const laid = plan(entries, { generic: config.generic, positions })
  let free = 0
  const addresses = laid.places.map((place) => {
    const { free: isFree, ...rest } = place
    if (!isFree) return { ...rest, legacyIds: [], district: null }
    free += 1
    return { ...rest, name: 'Endereço livre ' + free, legacyIds: [], district: null, free: true }
  })
  const lotOf = new Map(addresses.map((a) => [a.id, a]))
  const tasks = []
  for (const [id, list] of places) {
    const grouped = list.length > capacity
    list.forEach((row, n) => {
      const waiting = row.status === 'w'
      const assigned = row.people.find(([name, role]) => role === 'w' && name?.trim())
      const folder = grouped || waiting ? folderOf(lotOf.get(id), row) : null
      const radarDate = Array.isArray(row.radar) ? row.radar[1] : null
      tasks.push({
        id: 'demo-r' + row.index,
        sourceIndex: row.index,
        followUp: row.followUp || null,
        themes: row.themes,
        primaryAddress: id,
        address: id,
        title: row.title,
        done: false,
        due: row.due || null,
        createdAt: row.createdAt || null,
        priority: priorities[row.priority],
        priorityCode: row.priority,
        person: assigned ? assigned[0].trim() : null,
        waiting,
        temperature: temperatures[row.radar?.[0]] || null,
        reviewDate: radarDate,
        review: !!radarDate && radarDate <= day,
        n,
        ...(folder
          ? { folder }
          : { slot: n, layout: list.map((_, i) => i) }),
      })
    })
  }
  return { addresses, tasks, rows, world: laid.world, positions: laid.positions, problems: config.problems }
}

// Leitura do que a simulação revela, sem expor títulos.
export function inspect(data, day) {
  const { addresses, tasks, rows, world } = buildReal(data, day)
  const per = {}
  for (const t of tasks) {
    per[t.address] ??= { total: 0, late: 0, folders: {} }
    per[t.address].total += 1
    if (t.due && t.due < day) per[t.address].late += 1
    if (t.folder) per[t.address].folders[t.folder] = (per[t.address].folders[t.folder] || 0) + 1
  }
  const side = new Map(addresses.map((a) => [a.id, a.area]))
  const mismatched = rows.filter((r) => side.get(r.address) !== areaName[r.area]).length
  return { total: tasks.length, per, mismatched, world, tomorrow: shift(day, 1) }
}
