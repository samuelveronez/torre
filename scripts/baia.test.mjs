import { bridgeGroups, remainingStops, twilight } from '../public/baia/journey.js'
import { boatPose, lanes, routeOpacity, stroll } from '../public/baia/routes.js'
import { volumeSizes, volumeTasks, withVolume, arrange, matches, waitingGroups } from '../public/baia/volume.js'
import { buildReal, capacity, correspondenceTargets, resolveSettings } from '../public/baia/real.js'
import { cityMargins, vacantPlots, EAST_TILE, plan, reserveFor, reserved, worldWidth, fromBase, toBase, BRIDGE, WEST_TILE } from '../public/baia/layout.js'
import { loadPositions, positionsKey, savePositions } from '../public/baia/positions.js'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { lotAnchor, placeLots } from '../public/baia/map-lots.js'
import assert from 'node:assert/strict'
import {
  migrate,
  loadState,
  update,
  persist,
  storageKey,
  summarize,
  tasksFrom,
  today,
  shift,
  addresses,
  useAddresses,
} from '../public/baia/model.js'

const day = '2026-12-20'
const sample = () => tasksFrom(migrate([]), day)
function memory(seed = {}) {
  const values = new Map(Object.entries(seed))
  return { getItem: (key) => values.get(key) ?? null, setItem: (k, v) => values.set(k, v) }
}

const ultrawide = JSON.parse(readFileSync(new URL('../public/baia/lotes.json', import.meta.url), 'utf8'))

test('Zoom mínimo cobre a viewport e o pan mantém a pintura nas bordas', async () => {
  const matchMedia = globalThis.matchMedia
  globalThis.matchMedia = () => ({ matches: false })
  let camera
  try {
    camera = await import('../public/baia/camera.js')
  } finally {
    globalThis.matchMedia = matchMedia
  }
  const { width, height } = ultrawide.map
  const bridge = ultrawide.zones.Ponte
  for (const [vw, vh] of [[390, 724], [1440, 834], [2480, 1060], [2560, 720]]) {
    const initial = camera.coverFrame(vw, vh, width, height, { ...bridge, zoom: 1 })
    assert.equal(initial.width, width * Math.max(vw / width, vh / height))
    assert.equal(initial.height, height * Math.max(vw / width, vh / height))
    for (const view of [{ x: -2, y: -2, zoom: 1 }, { x: 3, y: 3, zoom: 3 }]) {
      const frame = camera.coverFrame(vw, vh, width, height, view)
      assert.ok(frame.left <= 0 && frame.left + frame.width >= vw - 1e-9)
      assert.ok(frame.top <= 0 && frame.top + frame.height >= vh - 1e-9)
    }
  }
  const frame = camera.coverFrame(1440, 834, width, height, { ...bridge, zoom: 1 })
  assert.ok(Math.abs(frame.left + bridge.x * frame.width - 720) < 1e-9)
})

test('Lotes normalizados têm âncoras na base central e preservam todos os endereços', () => {
  const placements = placeLots(addresses, ultrawide)
  assert.equal(placements.size, addresses.length)
  assert.equal(new Set([...placements.values()].map((lot) => lot.id)).size, addresses.length)
  for (const lot of ultrawide.lots) {
    const anchor = lotAnchor(lot, ultrawide.map.anchorRule)
    if (lot.outline) {
      const [, , right, left] = lot.outline
      assert.ok(lot.outline.flat().every((coordinate) => coordinate >= 0 && coordinate <= 1))
      assert.ok(Math.abs(anchor.x - (lot.x + lot.w * (left[0] + right[0]) / 2)) < 1e-9)
      assert.ok(Math.abs(anchor.y - (lot.y + lot.h * (left[1] + right[1]) / 2)) < 1e-9)
    } else {
      assert.equal(anchor.x, lot.x + lot.w / 2)
      assert.equal(anchor.y, lot.y + lot.h)
    }
    assert.ok(lot.x >= 0 && lot.x + lot.w <= 1)
    assert.ok(lot.y >= 0 && anchor.y <= 1)
  }
})

test('Alertas separam as três faixas de atraso e priorizam o prazo mais antigo', () => {
  const template = { address: 'subscriptions', title: 'Tarefa exemplo', done: false, waiting: false, review: false }
  const tasks = [-2, -3, -7, -8, -10].map((offset) => ({
    ...template, id: 'prazo' + offset, due: shift(day, offset),
  }))
  const result = summarize(tasks, day)('subscriptions')
  assert.deepEqual(result.map((task) => task.id), ['prazo-10', 'prazo-8', 'prazo-7', 'prazo-3', 'prazo-2'])
  assert.deepEqual(result.map((task) => task.severity), ['critico', 'critico', 'acentuado', 'acentuado', 'recente'])
  assert.equal(result[0].reason, 'Venceu há 10 dias')
  const open = summarize(tasks.map((task) => task.id === 'prazo-10' ? { ...task, done: true } : task), day)
  assert.equal(open('subscriptions')[0].id, 'prazo-8')
})

test('O aviso de tarefa parada exige idade conhecida e cede a retorno, revisão e prazos', () => {
  const base = { address: 'subscriptions', title: 'Exemplo', createdAt: shift(day, -14) }
  const tasks = [
    { ...base, id: 'parada' },
    { ...base, id: 'sem-criacao', createdAt: undefined },
    { ...base, id: 'recente', createdAt: shift(day, -13) },
    { ...base, id: 'prazo-futuro', due: shift(day, 3) },
    { ...base, id: 'retorno', waiting: true },
    { ...base, id: 'radar', review: true },
  ]
  const items = summarize(tasks, day)('subscriptions')
  const byId = new Map(items.map((task) => [task.id, task]))
  assert.deepEqual(items.map((task) => task.kind), ['waiting', 'review', 'stale', 'open', 'open', 'open'])
  assert.equal(byId.get('parada').reason, 'Parada há 14 dias')
  assert.equal(byId.get('sem-criacao').kind, 'open')
  assert.equal(byId.get('prazo-futuro').kind, 'open')
})

test('Barcos percorrem a rota nos dois sentidos e reiniciam com opacidade zero', () => {
  const route = { from: 400, to: 2500, y: 1160, duration: 80 }
  const first = boatPose(0, route)
  const center = boatPose(40, route)
  assert.equal(first.x, route.from)
  assert.equal(first.alpha, 0)
  assert.equal(center.x, 1450)
  assert.equal(center.alpha, 1)
  assert.ok(Math.abs(center.y - route.y) < 2.01)
  assert.ok(boatPose(79.5, route).alpha < 0.1)
  assert.equal(boatPose(80, route).alpha, 0)
  assert.equal(boatPose(40, { ...route, from: route.to, to: route.from }).direction, -1)
  assert.equal(routeOpacity(12, 12, 1), 0)
})

test('Correspondências move uma tarefa sem tema para outro endereço pessoal, com retorno e recontagem', () => {
  const origin = 'correspondencias'
  const destination = 'tema-saude'
  const row = (title, area = 'p', themes = []) => [title, area, 't', null, null, 'n', themes, [], null]
  const data = { tarefas: [
    ...Array.from({ length: 4 }, (_, i) => row('Correspondência ' + i)),
    row('Tema sem lote', 'p', ['Tema pequeno']),
    ...Array.from({ length: 4 }, (_, i) => row('Saúde ' + i, 'p', ['Saúde'])),
    row('Profissional sem tema', 'w'),
  ] }
  const id = 'demo-r0'
  const config = resolveSettings()
  const original = buildReal(data, day, config)
  assert.equal(original.tasks.find((task) => task.id === id).folder, 'Sem tema')
  assert.ok(correspondenceTargets(original, id).some((place) => place.id === destination))
  assert.deepEqual(correspondenceTargets(original, 'demo-r4'), [])
  assert.deepEqual(correspondenceTargets(original, 'demo-r9'), [])

  const move = (task, target) => buildReal(data, day, config, original.positions, new Map([[task, target]]))
  const updated = move(id, destination)
  const demo = addresses
  useAddresses(updated.addresses)
  try {
    const groups = summarize(updated.tasks, day)
    assert.equal(groups('all').length, data.tarefas.length)
    assert.equal(groups(origin).length, 4)
    assert.equal(groups(destination).length, 5)
    assert.equal(groups(destination).filter((task) => task.id === id).length, 1)
    assert.ok(groups(destination).every((task) => task.folder === 'Sem prazo'))
  } finally {
    useAddresses(demo)
  }
  assert.deepEqual(updated.positions, original.positions)
  assert.deepEqual(correspondenceTargets(updated, id), [])

  const sameAddress = (sim, task, expected) => assert.equal(sim.tasks.find((item) => item.id === task).address, expected)
  sameAddress(move(id, 'tema-salvados'), id, origin)
  sameAddress(move(id, 'livre:Pessoal:2'), id, origin)
  sameAddress(move('demo-r4', destination), 'demo-r4', origin)
  sameAddress(buildReal(data, day, config, updated.positions), id, origin)
})

test('São Paulo muda o dia às 03h UTC na data da demonstração', () => {
  assert.equal(today(new Date('2026-12-20T02:59:00Z')), '2026-12-19')
  assert.equal(today(new Date('2026-12-20T03:00:00Z')), day)
})

test('O sinal acompanha a mesma tarefa em todas as escalas sem duplicar contagens', () => {
  const data = sample()
  const groups = summarize(data, day)
  assert.equal(groups('all').length, 29)
  assert.equal(groups('Finanças').length, 7)
  assert.equal(groups('subscriptions').length, 4)
  assert.equal(groups('Pessoal').length + groups('Profissional').length, 29)
  for (const key of ['Pessoal', 'Finanças', 'subscriptions']) {
    assert.equal(groups(key)[0].id, 'invoice')
    assert.equal(groups(key)[0].reason, 'Venceu ontem')
  }
  const closed = update({ records: migrate([]) }, 'invoice', true, 'Cobrança editada')
  const after = summarize(tasksFrom(closed.records, day), day)
  for (const key of ['Pessoal', 'Finanças', 'subscriptions']) {
    assert.equal(after(key)[0].id, 'renew')
    assert.equal(after(key)[0].reason, 'Vence amanhã')
    assert.equal(after(key).length, groups(key).length - 1)
  }
  const reopened = update(update(closed, 'invoice', false), 'invoice', false)
  const restored = summarize(tasksFrom(reopened.records, day), day)
  assert.equal(restored('subscriptions').length, 4)
  assert.equal(restored('Pessoal')[0].title, 'Cobrança editada')
})

test('Duas vencidas, prazo de hoje, espera, Radar, aberta e endereço livre', () => {
  const item = sample().find((t) => t.id === 'plans')
  const data = [
    { ...item, priority: 'Alta' },
    { ...item, id: 'b', review: true },
    { ...item, id: 'c', waiting: true, review: true },
    { ...item, id: 'd', due: day, waiting: true },
    { ...item, id: 'e', due: '2026-12-18' },
    { ...item, id: 'f', due: '2026-12-19' },
  ]
  for (const kind of ['late', 'late', 'soon', 'waiting', 'review', 'open']) {
    const [first] = summarize(data, day)('Pessoal')
    assert.equal(first.kind, kind)
    data.find((t) => t.id === first.id).done = true
  }
  assert.deepEqual(summarize(data, day)('subscriptions'), [])
  assert.equal(addresses.length, 15)
})

test('Importação antiga mantém lacunas, edições, títulos repetidos e chaves originais', () => {
  const old = {
    baia25: JSON.stringify([
      ['Igual', 'Igual'],
      ['Extrato', 'Contato', 'Aplicação'],
      [null, 'Plano', 'Renovação', 'Comparar'],
    ]),
    baiaClosed: JSON.stringify({ '2:0': 'Fatura antiga', '2:1': 'Título antes da reabertura' }),
  }
  const store = memory(old)
  const state = loadState(store)
  assert.deepEqual(state.records.invoice, { done: true, title: 'Fatura antiga' })
  assert.deepEqual(state.records.cancel, { done: false, title: 'Plano' })
  assert.equal(state.records.budget.title, state.records.architect.title)
  assert.equal(store.getItem(storageKey), null)
  persist(update(state, 'invoice', false), store)
  assert.equal(loadState(store).records.invoice.title, 'Fatura antiga')
  assert.equal(loadState(store).records.invoice.done, false)
  for (const [key, value] of Object.entries(old)) assert.equal(store.getItem(key), value)
})

test('Ausência, falhas, dados incompatíveis e gravação concorrente preservam o original', () => {
  const store = memory()
  const first = loadState(store)
  assert.equal(sample().length, Object.keys(first.records).length)
  persist(update(first, 'invoice', true), store)
  assert.equal(persist(first, store).temporary, true)
  assert.equal(loadState(store).records.invoice.done, true)
  for (const invalid of [
    { baia25: '{' },
    { baia25: '[null]' },
    { baia25: '[[123,"ok"]]' },
    { baiaClosed: '[]' },
    { baiaClosed: '{"2:0":3}' },
    { [storageKey]: '{"version":3}' },
    { [storageKey]: '{"version":2,"records":{}}' },
  ]) {
    const storage = memory(invalid)
    const state = persist(loadState(storage), storage)
    assert.equal(state.temporary, true)
    assert.equal(storage.getItem(storageKey), invalid[storageKey] ?? null)
  }
  const unavailable = {
    getItem() {
      throw new Error()
    },
  }
  assert.equal(loadState(unavailable).temporary, true)
  assert.equal(
    persist(first, {
      getItem: () => null,
      setItem() {
        throw new Error()
      },
    }).temporary,
    true,
  )
})


test('Trânsito mantém faixa, contorna os canteiros e desacelera na praça', () => {
  for (const [i, lane] of lanes.entries()) {
    const direction = i === 0 ? 1 : -1
    let previous = lane.pose(0)
    for (let step = 1; step < Math.floor(lane.duration * 60); step++) {
      const pose = lane.pose(step / 60)
      const dx = pose.x - previous.x
      const dy = pose.y - previous.y
      const speed = 60 * Math.hypot(dx, dy)
      assert.ok(dx * direction > 0)
      assert.ok(speed > 22 && speed < 54)
      assert.ok(Math.cos(pose.angle - Math.atan2(dy, dx)) > 0.99)
      if (Math.abs(pose.x - 339) < 95) {
        assert.ok(Math.hypot((pose.x - 339) / 89, (pose.y - 400) / 80) > 0.99)
        assert.ok((pose.y - 400) * direction > 0)
        assert.ok(speed < 25)
      }
      if (pose.x >= 767 && pose.x <= 969) assert.ok(Math.abs(pose.y - (i === 0 ? 403 : 393)) < 0.001)
      previous = pose
    }
  }
})

test('O pedestre para, muda de direção e retorna sem pular de posição', () => {
  const at = (t) => stroll(t, 100, 10, 3)
  assert.equal(at(0).offset, 0)
  assert.equal(at(12).offset, 100)
  assert.equal(at(13).pace, 0)
  assert.equal(at(14).direction, -1)
  assert.equal(at(28).offset, 0)
  for (let n = 1; n <= 2800; n++) {
    const before = at((n - 1) / 100)
    const now = at(n / 100)
    assert.ok(now.offset >= 0 && now.offset <= 100)
    assert.ok(Math.abs(now.offset - before.offset) < 0.101)
  }
})

const placeTasks = (size, edits) => {
  const data = withVolume(sample(), size, day, edits)
  return { data, open: summarize(data, day)('subscriptions') }
}

test('Volume: 0, 1, 4, 15 e 80 itens, cada um contado uma vez', () => {
  for (const size of volumeSizes) {
    const { data, open } = placeTasks(size)
    assert.equal(open.length, size)
    assert.equal(new Set(volumeTasks(size, day).map((t) => t.id)).size, size)
    assert.equal(summarize(data, day)('all').length, 25 + size)
    const { free, folders } = arrange(open)
    const total = free.length + folders.reduce((sum, f) => sum + f.items.length, 0)
    assert.equal(total, size)
  }
})

test('Volume 15: uma fatura solta e 14 em Contratos (5), Renovações (6) e Planos (3)', () => {
  const { free, folders } = arrange(placeTasks(15).open)
  assert.deepEqual(free.map((t) => t.title), ['Revisar cobrança'])
  const sizes = Object.fromEntries(folders.map((f) => [f.name, f.items.length]))
  assert.deepEqual(sizes, { Contratos: 5, Planos: 3, Renovações: 6 })
  assert.deepEqual(folders.map((f) => f.name), ['Contratos', 'Planos', 'Renovações'])
})

test('Concluir a fatura faz a pasta de Renovações prevalecer em todas as escalas, e desfazer devolve', () => {
  const done = placeTasks(15, { 'demo-0': { done: true } })
  for (const key of ['subscriptions', 'Finanças', 'Pessoal']) {
    assert.equal(summarize(done.data, day)(key)[0].reason, 'Vence amanhã')
  }
  assert.equal(done.open.length, 14)
  const back = placeTasks(15, { 'demo-0': { done: false } })
  assert.equal(back.open.length, 15)
  assert.equal(back.open[0].title, 'Revisar cobrança')
  assert.equal(back.open.filter((t) => t.title === 'Revisar cobrança').length, 1)
})

test('Concluir o último documento de uma pasta a remove; as demais mantêm contagem', () => {
  const ids = volumeTasks(15, day).filter((t) => t.folder === 'Planos').map((t) => t.id)
  const edits = Object.fromEntries(ids.map((id) => [id, { done: true }]))
  const { folders } = arrange(placeTasks(15, edits).open)
  assert.deepEqual(folders.map((f) => f.name), ['Contratos', 'Renovações'])
})

test('Volume 80: nenhum item perdido, posições das pastas estáveis e busca alcança o excedente', () => {
  const { open } = placeTasks(80)
  const names = arrange(open).folders.map((f) => f.name)
  const edits = { 'demo-1': { done: true } }
  assert.deepEqual(arrange(placeTasks(80, edits).open).folders.map((f) => f.name), names)
  const last = open.filter((t) => t.folder === 'Renovações').at(-1)
  assert.ok(matches(last, last.title))
  assert.ok(matches({ title: 'Renovar seguro', reason: 'Em aberto', folder: 'Renovações' }, 'renovacoes seguro'))
  assert.equal(matches({ title: 'Cobrança', reason: '' }, 'xyz'), false)
})

test('Volume desconhecido é recusado e dados reais não mudam', () => {
  assert.throws(() => volumeTasks(7, day))
  assert.equal(withVolume(sample(), null, day).length, 29)
  assert.equal(withVolume(sample(), 0, day).length, 25)
})

// Retrato sintético: a regra de endereços não depende dos dados reais, que ficam fora do Git.
const row = (title, area, status, due, priority, themes = [], people = [], radar = null) => [
  title, area, status, due, null, priority, themes, people, radar,
]
const sample15 = {
  tarefas: [
    row('A', 'w', 't', '2026-12-01', 'n', ['Radar', 'GSA']),
    row('B', 'w', 't', null, 'n', ['Siasi', 'GSA']),
    row('C', 'p', 't', null, 'n', []),
    row('D', 'w', 'w', null, 'n', ['GSA'], [['Cardia', 'w']]),
    row('E', 'w', 't', null, 'n', ['Herzog']),
    row('F', 'w', 't', null, 'n', []),
    row('G', 'p', 't', null, 'n', ['Gestão']),
    row('H', 'w', 't', null, 'n', ['Radar'], [], ['critico', '2026-12-18']),
  ],
}

test('Real: tema com 4 tarefas ganha lote, tema atribuído ganha lote vazio e o resto vai para Outros ou Correspondências', () => {
  const tarefas = [
    ...Array.from({ length: 4 }, (_, i) => row('G' + i, 'w', 't', null, 'n', ['GSA'])),
    row('S', 'w', 't', null, 'n', ['Siasi', 'GSA']),
    row('H', 'w', 't', null, 'n', ['Herzog']),
    row('F', 'w', 't', null, 'n', []),
    row('C', 'p', 't', null, 'n', []),
    row('P', 'p', 't', null, 'n', ['Gestão']),
  ]
  const sim = buildReal({ tarefas }, day)
  const byTitle = Object.fromEntries(sim.tasks.map((t) => [t.title, t.address]))
  assert.equal(byTitle.G0, 'tema-gsa')
  assert.equal(byTitle.S, 'tema-gsa')
  assert.equal(byTitle.H, 'outros')
  assert.equal(byTitle.F, 'outros')
  assert.equal(byTitle.C, 'correspondencias')
  assert.equal(byTitle.P, 'correspondencias')
  const ids = sim.addresses.filter((a) => !a.free).map((a) => a.id)
  assert.ok(ids.includes('tema-familia') && ids.includes('tema-saude') && ids.includes('tema-compras'))
  assert.equal(sim.tasks.length, tarefas.length)
  assert.equal(new Set(sim.tasks.map((t) => t.id)).size, sim.tasks.length)
})

test('Real: com vários temas com lote vale o mais específico, o de menos tarefas', () => {
  const tarefas = [
    ...Array.from({ length: 6 }, (_, i) => row('G' + i, 'w', 't', null, 'n', ['GSA'])),
    ...Array.from({ length: 4 }, (_, i) => row('V' + i, 'w', 't', null, 'n', ['Vulcano'])),
    row('X', 'w', 't', null, 'n', ['GSA', 'Vulcano']),
  ]
  const sim = buildReal({ tarefas }, day)
  assert.equal(sim.tasks.find((t) => t.title === 'X').address, 'tema-vulcano')
})

test('Real: até 4 itens comuns ficam soltos; acima disso viram pastas estáveis', () => {
  const few = buildReal({ tarefas: sample15.tarefas.slice(0, 4).map((r) => [r[0], r[1], 't', ...r.slice(3, 6), ['GSA'], ...r.slice(7)]) }, day)
  assert.ok(few.tasks.every((t) => !t.folder && t.layout.length === 4))
  const many = buildReal(
    { tarefas: Array.from({ length: capacity + 3 }, (_, i) => row('T' + i, 'w', i < 2 ? 'w' : 't', i < 4 ? '2026-12-30' : null, 'n', ['GSA'])) },
    day,
  )
  const folders = [...new Set(many.tasks.map((t) => t.folder))].sort()
  assert.deepEqual(folders, ['Aguardando', 'Com prazo', 'Sem prazo'])
  assert.ok(many.tasks.every((t) => t.address === 'tema-gsa'))
})

test('Simulação: espera tem pasta mesmo numa mesa pequena e agrupa por responsável sem duplicar', () => {
  const data = { tarefas: [
    row('Ação vencida', 'w', 'w', '2026-12-12', 'h', ['Salvados'], [['  Lia  ', 'w']]),
    row('Ação com outro papel', 'w', 'w', null, 'n', ['Salvados'], [['Pessoa envolvida', 'a']]),
    row('Ação de Rui', 'w', 'w', null, 'n', ['Salvados'], [['Rui', 'w']]),
    row('Ação aberta', 'w', 't', null, 'n', ['Salvados'], [['Lia', 'w']]),
    row('Ação sem lote próprio', 'w', 'w', null, 'n'),
    row('Ação sem tema de Pessoal', 'p', 'w', null, 'n'),
    row('Outra ação de Lia', 'w', 'w', null, 'n', ['Outros']),
  ] }
  const sim = buildReal(data, day)
  const saved = addresses
  useAddresses(sim.addresses)
  try {
    const all = summarize(sim.tasks, day)
    const { free, folders } = arrange(all('tema-salvados'))
    assert.deepEqual(free.map((task) => task.title), ['Ação aberta'])
    assert.deepEqual(folders.map((folder) => folder.name), ['Aguardando'])
    const groups = waitingGroups(folders[0].items)
    assert.deepEqual(groups.map((group) => group.name), ['Lia', 'Rui', 'Sem responsável'])
    assert.deepEqual(groups.map((group) => group.items.length), [1, 1, 1])
    assert.equal(groups[0].items[0].kind, 'late')
    assert.equal(all('outros')[0].folder, 'Aguardando')
    assert.equal(all('correspondencias')[0].folder, 'Aguardando')
    assert.equal(all('all').length, data.tarefas.length)
    const lia = groups[0].items[0]
    assert.equal(matches(lia, 'lia vencida', groups[0].name), true)
    assert.equal(matches(groups[2].items[0], 'sem responsavel', groups[2].name), true)
    assert.deepEqual(waitingGroups([lia, { ...lia, id: 'outra' }])[0].items.map((item) => item.id), [lia.id, 'outra'])
  } finally {
    useAddresses(saved)
  }
})


const entries = (p, w) => [
  ...Array.from({ length: p }, (_, i) => ({ id: 'p' + i, area: 'Pessoal' })),
  ...Array.from({ length: w }, (_, i) => ({ id: 'w' + i, area: 'Profissional' })),
]

test('Posições salvas preservam ruas e lotes com contagens invertidas e expansão dos dois lados', () => {
  const before = plan(entries(8, 5))
  const browser = memory()
  assert.ok(savePositions(browser, before.positions))
  const after = plan(entries(12, 12).reverse(), { positions: loadPositions(browser) })
  assert.ok(after.world.west > 0 && after.world.east > 0)
  const relativeX = (lot, world) => (lot.spot.x / 100) * worldWidth(world) - world.west * WEST_TILE

  for (const lot of before.places.filter((place) => !place.free)) {
    const next = after.places.find((place) => place.id === lot.id)
    assert.equal(next.slot, lot.slot)
    assert.equal(next.street, lot.street)
    assert.equal(next.door, lot.door)
    assert.ok(Math.abs(relativeX(next, after.world) - relativeX(lot, before.world)) < 1e-9)
  }
  assert.equal(after.places.find((place) => place.id === 'w11').slot, before.places.find((place) => place.free && place.area === 'Profissional').slot)
})

test('Novos lotes abrem quadras ao norte e crescem nas laterais sem mover endereços salvos', () => {
  const before = plan(entries(9, 6))
  const expanded = plan(entries(15, 12), { positions: before.positions })
  assert.ok(expanded.world.north > 148)
  assert.ok(expanded.world.west > before.world.west && expanded.world.east > before.world.east)
  assert.equal(expanded.places.filter((place) => !place.free && place.slot.startsWith('norte:')).length, 8)
  const relativeX = (place, world) => (place.spot.x / 100) * worldWidth(world) - world.west * WEST_TILE
  for (const old of before.places.filter((place) => !place.free)) {
    const current = expanded.places.find((place) => place.id === old.id)
    assert.equal(current.slot, old.slot)
    assert.equal(current.street, old.street)
    assert.equal(current.door, old.door)
    assert.equal(current.spot.y, old.spot.y)
    assert.ok(Math.abs(relativeX(current, expanded.world) - relativeX(old, before.world)) < 1e-9)
  }

  const browser = memory()
  assert.ok(savePositions(browser, expanded.positions))
  const reloaded = plan(entries(15, 12).reverse(), { positions: loadPositions(browser) })
  assert.deepEqual(reloaded, expanded)
})

test('O lote permanece abaixo do limite e vazio; atribuição explícita muda o lado e reorganizar libera lotes', () => {
  const tasks = (theme, area, count) => Array.from({ length: count }, (_, i) => row(`${theme} ${i}`, area, 't', null, 'n', [theme]))
  const config = resolveSettings({ lotesAtribuidos: {} })
  const before = buildReal({ tarefas: [...tasks('Alfa', 'w', 6), ...tasks('Beta', 'w', 4)] }, day, config)
  const find = (snapshot, id) => snapshot.addresses.find((place) => place.id === 'tema-' + id)
  const updated = { tarefas: [...tasks('Alfa', 'p', 1), ...tasks('Beta', 'w', 8)] }
  const after = buildReal(updated, day, config, before.positions)
  assert.equal(find(after, 'alfa').area, 'Profissional')
  assert.equal(find(after, 'alfa').slot, find(before, 'alfa').slot)
  assert.equal(find(after, 'beta').slot, find(before, 'beta').slot)
  assert.equal(after.tasks.find((task) => task.title === 'Alfa 0').address, 'tema-alfa')

  const empty = buildReal({ tarefas: tasks('Beta', 'w', 8) }, day, config, after.positions)
  assert.equal(find(empty, 'alfa').slot, find(before, 'alfa').slot)
  const assigned = resolveSettings({ lotesAtribuidos: { Alfa: 'pessoal' } })
  const moved = buildReal(updated, day, assigned, after.positions)
  assert.equal(find(moved, 'alfa').area, 'Pessoal')
  assert.equal(find(moved, 'beta').slot, find(before, 'beta').slot)
  assert.ok(moved.addresses.some((place) => place.free && place.slot === find(before, 'alfa').slot))

  const reused = buildReal({ tarefas: [...updated.tarefas, ...tasks('Gama', 'w', 4)] }, day, assigned, moved.positions)
  assert.equal(find(reused, 'gama').slot, find(before, 'alfa').slot)
  assert.equal(find(reused, 'beta').slot, find(before, 'beta').slot)
  const reorganized = buildReal(updated, day, config)
  assert.equal(find(reorganized, 'alfa'), undefined)
  assert.equal(find(reorganized, 'beta').slot, find(before, 'alfa').slot)
})

test('Preferências de lotes toleram armazenamento indisponível, inválido e duplicado', () => {
  assert.equal(loadPositions(memory()), null)
  assert.equal(loadPositions(memory({ [positionsKey]: '{' })), null)
  const saved = { Pessoal: [{ id: 'tema-alfa', theme: 'Alfa' }], Profissional: [{ id: 'tema-alfa', theme: 'Alfa' }, 5] }
  const browser = memory({ [positionsKey]: JSON.stringify(saved), [storageKey]: 'tarefas preservadas' })
  assert.deepEqual(loadPositions(browser), { Pessoal: saved.Pessoal, Profissional: [null, null] })
  assert.ok(savePositions(browser, { Pessoal: [], Profissional: [] }))
  assert.equal(browser.getItem(storageKey), 'tarefas preservadas')
  const blocked = { getItem: () => { throw new Error('indisponível') } }
  assert.equal(loadPositions(blocked), null)
  assert.equal(savePositions(blocked, saved), false)
})

test('Layout: sempre sobra um lote livre por lado e a rua se completa de três em três', () => {
  for (const [p, w, free] of [[0, 0, 1], [1, 1, 2], [2, 3, 1], [3, 5, 1], [4, 6, 2]]) {
    const { places } = plan(entries(p, w))
    const livres = (area) => places.filter((x) => x.free && x.area === area).length
    assert.equal(livres('Pessoal'), reserveFor(p))
    assert.equal(livres('Profissional'), reserveFor(w))
    assert.ok((p + reserveFor(p)) % 3 === 0 || reserveFor(p) === 1)
    assert.ok(free > 0)
  }
})

test('Layout: o mapa só cresce quando falta lote e cresce para o lado certo', () => {
  assert.deepEqual(plan(entries(3, 5)).world, { west: 0, east: 0 })
  assert.deepEqual(plan(entries(3, 6)).world, { west: 0, east: 1 })
  assert.deepEqual(plan(entries(3, 7)).world, { west: 0, east: 2 })
  assert.deepEqual(plan(entries(3, 12)).world, { west: 0, east: 4 })
  assert.deepEqual(plan(entries(8, 1)).world, { west: 0, east: 0 })
  assert.deepEqual(plan(entries(9, 1)).world, { west: 1, east: 0 })
  assert.deepEqual(plan(entries(3, 3)).world, { west: 0, east: 0 })
})

test('Layout: acrescentar endereço nunca muda o lote dos que já existem', () => {
  const before = plan(entries(4, 7)).places.filter((x) => !x.free)
  for (const [p, w] of [[5, 7], [4, 8], [4, 12], [11, 7]]) {
    const after = Object.fromEntries(plan(entries(p, w)).places.map((x) => [x.id, x]))
    for (const x of before) {
      assert.equal(after[x.id].slot, x.slot)
      assert.equal(after[x.id].sprite, x.sprite)
      assert.equal(after[x.id].door, x.door)
      assert.equal(after[x.id].street, x.street)
    }
  }
})

test('Layout: lotes não se sobrepõem e ficam dentro do mapa, em cada tamanho', () => {
  for (const [p, w] of [[1, 1], [4, 7], [9, 20], [14, 3]]) {
    const { places, world } = plan(entries(p, w))
    const keys = places.map((x) => x.slot)
    assert.equal(new Set(keys).size, keys.length)
    const total = worldWidth(world)
    for (const x of places) {
      const left = (x.spot.x / 100) * total - ((x.spot.size / 100) * total) / 2
      const right = (x.spot.x / 100) * total + ((x.spot.size / 100) * total) / 2
      assert.ok(left >= 0 && right <= total, x.id + ' fora do mapa')
    }
    const pessoal = places.filter((x) => x.area === 'Pessoal').map((x) => x.spot.x)
    const profissional = places.filter((x) => x.area === 'Profissional').map((x) => x.spot.x)
    assert.ok(Math.max(...pessoal) < fromBase(BRIDGE, world) * 100)
    assert.ok(Math.min(...profissional) > fromBase(BRIDGE, world) * 100)
  }
})

test('Layout: conversão entre a pintura e o mundo é reversível fora das faixas novas', () => {
  const world = { west: 1, east: 2 }
  for (const x of [100, 887, 1400, 1600, 1750]) {
    assert.ok(Math.abs(toBase(fromBase(x, world), world) - x) < 0.01)
  }
})

test('Layout: marcas mantêm a rua pintada e genéricos formam ruas próprias de três portas', () => {
  const list = [
    { id: 'a', area: 'Profissional', sprite: 9 },
    { id: 'b', area: 'Profissional', sprite: 12 },
    ...Array.from({ length: 6 }, (_, i) => ({ id: 'g' + i, area: 'Profissional', weight: i * 4 })),
  ]
  const places = plan(list).places.filter((x) => x.area === 'Profissional' && !x.free)
  const byId = Object.fromEntries(places.map((x) => [x.id, x]))
  assert.deepEqual([byId.a.look, byId.a.door, byId.a.street], [3, 0, 3])
  assert.deepEqual([byId.b.look, byId.b.door, byId.b.street], [4, 0, 4])
  const gen = places.filter((x) => x.id.startsWith('g'))
  assert.ok(gen.every((x) => x.look === 5 && !x.landmark && x.tone >= 0 && x.tone < 6))
  assert.deepEqual(gen.map((x) => x.door), [0, 1, 2, 0, 1, 2])
  assert.deepEqual(gen.map((x) => x.street), [200, 200, 200, 201, 201, 201])
  assert.deepEqual(gen.map((x) => x.sprite), [13, 5, 13, 5, 13, 5])
})

test('Real: Saúde mantém o desenho de Saúde e nenhum genérico o repete', () => {
  const sim = buildReal({ tarefas: [row('S', 'p', 't', null, 'n', ['Saúde']), row('C', 'p', 't', null, 'n', [])] }, day)
  const health = sim.addresses.find((a) => a.id === 'tema-saude')
  assert.equal(health.sprite, 2)
  assert.deepEqual([health.look, health.door], [1, 2])
  const pessoal = sim.addresses.filter((a) => a.area === 'Pessoal' && a.id !== 'tema-saude')
  assert.ok(pessoal.every((a) => a.sprite !== 2))
})

test('Configurações: o dono troca limite, prédio de marca e atribuição; erros são ignorados e listados', () => {
  const tarefas = [...Array.from({ length: 2 }, (_, i) => row('T' + i, 'w', 't', null, 'n', ['Vulcano']))]
  assert.equal(buildReal({ tarefas }, day).addresses.some((a) => a.id === 'tema-vulcano'), false)
  const custom = resolveSettings({
    limiteLoteProprio: 2,
    prediosDeMarca: { Vulcano: 'farol', Radar: 'inovacao', GSA: 'xyz' },
    lotesAtribuidos: { Teste: 'profissional', Ruim: 'lua' },
  })
  const sim = buildReal({ tarefas }, day, custom)
  assert.equal(sim.addresses.find((a) => a.id === 'tema-vulcano').sprite, 3)
  assert.ok(sim.addresses.some((a) => a.id === 'tema-teste'))
  assert.equal(custom.problems.length, 3)
  assert.deepEqual(resolveSettings({}).problems, [])
  assert.equal(resolveSettings({ limiteLoteProprio: 0 }).ownLot, 4)
})

test('Layout: os desenhos de Inovação e Investimentos nunca são usados e a altura segue o volume', () => {
  const list = [
    ...Array.from({ length: 14 }, (_, i) => ({ id: 'p' + i, area: 'Pessoal' })),
    { id: 'baixo', area: 'Profissional', weight: 3 },
    { id: 'x1', area: 'Profissional', weight: 3 },
    { id: 'medio', area: 'Profissional', weight: 10 },
    { id: 'x2', area: 'Profissional', weight: 3 },
    { id: 'alto', area: 'Profissional', weight: 30 },
  ]
  const { places } = plan(list)
  for (const x of places) assert.ok(!reserved.includes(x.sprite), x.id)
  const row = (id) => Math.floor(places.find((x) => x.id === id).art.variant / 3)
  assert.deepEqual([row('baixo'), row('medio'), row('alto')], [0, 1, 2])
})

test('Escritórios altos variam por tema sem mudar posição, fachada ou sala', () => {
  const offices = entries(0, 24).map((entry) => ({ ...entry, weight: 15 }))
  const base = plan(offices)
  const taller = base.places.filter((place) => !place.free)
  const byId = (layout) => new Map(layout.places.map((place) => [place.id, place]))
  const weekLater = byId(plan(offices.map((entry) => ({ ...entry, weight: 22 })).reverse(), { positions: base.positions }))
  const medium = byId(plan(offices.map((entry) => ({ ...entry, weight: 14 })), { positions: base.positions }))

  const styles = new Set(taller.map(({ art }) => `${art.variant}/${art.mirrored}/${art.heightScale}`))
  assert.ok(styles.size > 3)
  assert.deepEqual(new Set(taller.map(({ art }) => art.mirrored)), new Set([true, false]))
  assert.deepEqual(new Set(taller.map(({ art }) => art.heightScale)), new Set([0.88, 0.94, 1]))

  for (const tall of taller) {
    const other = medium.get(tall.id)
    assert.deepEqual(weekLater.get(tall.id).art, tall.art)
    assert.equal(other.slot, tall.slot)
    assert.equal(other.look, tall.look)
    assert.equal(other.door, tall.door)
    assert.equal(other.room, tall.room)
    assert.deepEqual(other.spot, tall.spot)
    assert.equal(other.art.variant, tall.art.variant - 3)
    assert.equal(other.art.heightScale, undefined)
    assert.equal(other.art.mirrored, undefined)
  }
})

test('Layout: terrenos livres, casas repetidas e escritórios usam folhas de arte próprias', () => {
  const list = [
    ...Array.from({ length: 12 }, (_, i) => ({ id: 'p' + i, area: 'Pessoal' })),
    { id: 'q', area: 'Profissional' },
  ]
  const { places } = plan(list)
  const free = places.filter((x) => x.free)
  assert.ok(free.length >= 2 && free.every((x) => x.art.sheet === 'terrenos' && x.art.variant < 3))
  assert.deepEqual(free.filter((x) => x.area === 'Pessoal').map((x) => x.art.variant), [0, 1, 2].slice(0, free.filter((x) => x.area === 'Pessoal').length))
  const pessoal = places.filter((x) => x.area === 'Pessoal' && !x.free)
  assert.ok(pessoal.filter((x) => x.art).every((x) => x.art.sheet === 'casas' && x.art.variant < 9))
  assert.ok(pessoal.some((x) => !x.art), 'primeiros usos ficam com o desenho nativo')
  assert.equal(places.find((x) => x.id === 'q').art.sheet, 'escritorios')
})

test('Real: Radar vence a data de revisão, filhos de tema não, e a simulação não toca no armazenamento', () => {
  const sim = buildReal(sample15, day)
  assert.equal(sim.tasks.find((t) => t.title === 'H').review, true)
  const original = addresses
  useAddresses(sim.addresses)
  try {
    const groups = summarize(sim.tasks, day)
    assert.equal(groups('all').length, 8)
    assert.equal(groups('Pessoal').length + groups('Profissional').length, 8)
  } finally {
    useAddresses(original)
  }
  const store = memory()
  assert.equal(store.getItem(storageKey), null)
})

test('Layout: com oeste e leste crescidos, Pessoal fica antes da ponte e Profissional depois, sem lote no rio', () => {
  const list = [
    ...Array.from({ length: 15 }, (_, i) => ({ id: 'p' + i, area: 'Pessoal' })),
    ...Array.from({ length: 12 }, (_, i) => ({ id: 'q' + i, area: 'Profissional' })),
  ]
  const { world, places } = plan(list)
  assert.ok(world.west > 0 && world.east > 0)
  const bridge = fromBase(BRIDGE, world) * 100
  for (const p of places) {
    const centro = p.spot.x + p.spot.size / 2
    if (p.area === 'Pessoal') assert.ok(centro < bridge - 3, p.id + ' deveria estar a oeste da ponte')
    else assert.ok(p.spot.x > bridge + 3, p.id + ' deveria estar a leste da ponte')
  }
})

test('As reservas cobrem as duas margens sem alterar os lotes salvos', () => {
  const entries = Array.from({ length: 10 }, (_, i) => ({ id: 'p' + i, area: 'Pessoal' }))
  const saved = plan(entries.slice(0, 9)).positions
  const { world, places } = plan(entries, { positions: saved })
  const before = structuredClone(places)
  const margins = cityMargins(4600, world)
  const plots = vacantPlots(world, margins, places)
  const gap = (4600 - worldWidth(world)) / 2
  assert.ok(margins.west * WEST_TILE >= gap)
  assert.ok(margins.east * EAST_TILE >= gap)
  assert.ok(plots.some((p) => p.spot.x < 0 && p.spot.y < 0))
  assert.ok(plots.some((p) => p.spot.x > 100 && p.spot.y < 0))
  assert.ok(plots.every((p) => !places.some((place) => place.slot === p.key)))
  assert.deepEqual(places, before)
  assert.deepEqual(cityMargins(390, world), { west: 0, east: 0 })
})

test('endereço principal respeita os temas, a área e uma única contagem', () => {
  const data = { tarefas: [
    ['Óculos', 'p', 't', null, null, 'n', ['Saúde', 'Compras', 'Salvados'], [], null],
    ['Consulta', 'p', 't', null, null, 'n', ['Saúde'], [], null],
  ] }
  const sim = buildReal(data, day)
  const task = sim.tasks.find((item) => item.id === 'demo-r0')
  const choices = correspondenceTargets(sim, task.id)
  assert.deepEqual(choices.map((p) => p.name), ['Saúde'])
  const assign = (id) => buildReal(data, day, resolveSettings(), {}, new Map([[task.id, id]]))
  const changed = assign(choices[0].id)
  assert.equal(changed.tasks.length, 2)
  assert.equal(changed.tasks.filter((item) => item.primaryAddress === choices[0].id).length, 2)
  for (const name of ['Família', 'Salvados']) {
    const invalid = assign(sim.addresses.find((p) => p.name === name).id)
    assert.equal(invalid.tasks.find((t) => t.id === task.id).address, task.address)
  }
})

test('filtros consideram também situação e pessoa quando o prazo domina o sinal', async () => {
  const { inFilter } = await import('../public/baia/volume.js')
  const item = { due: day, kind: 'soon', waiting: true, person: 'Lia', review: true }
  for (const filter of ['today', 'attention', 'waiting', 'people', 'radar']) {
    assert.equal(inFilter(item, filter, day), true)
    assert.equal(inFilter({ kind: 'open' }, filter, day), false)
  }
})

test('simulação com 800 tarefas mantém contagens e responsáveis', () => {
  const tarefas = Array.from({ length: 800 }, (_, i) =>
    ['Pedido ' + i, 'w', i % 2 ? 'w' : 't', null, null, 'n', ['Salvados'], [['Lia', 'w']], null])
  const { tasks } = buildReal({ tarefas }, day)
  assert.equal(new Set(tasks.map((t) => t.id)).size, 800)
  assert.equal(tasks.filter((t) => t.waiting && t.person === 'Lia').length, 400)
})

test('leitura isolada usa uma RPC, reconcilia etiquetas e acusa diferença de área', async () => {
  const { readSnapshot, compareSnapshot } = await import('../public/baia/snapshot.js')
  const calls = []
  const client = {
    async rpc(name) {
      calls.push(name)
      return { data: { tarefas: [
        ['Exemplo', 'p', 't', null, null, 'n', ['Família', 'Saúde'], [], null, day],
      ] } }
    },
  }
  const sim = await readSnapshot(client, day)
  assert.deepEqual(calls, ['torre_baia_snapshot'])
  const task = { area: 'personal', status: 'todo', labels: ['Saúde', 'Família'] }
  assert.deepEqual(compareSnapshot(sim, [task, { ...task, status: 'completed' }]), [])
  assert.equal(compareSnapshot(sim, [{ ...task, area: 'professional' }]).length, 2)
  await assert.rejects(readSnapshot({ rpc: async () => ({ error: true }) }, day), /indisponível/)
  await assert.rejects(readSnapshot({ rpc: async () => ({ data: { tarefas: [[]] } }) }, day), /incompatível/)
})

test('Radar crítico aparece antes da revisão, preservando os prazos', () => {
  const sampleTask = sample()[0]
  const item = { ...sampleTask, waiting: false, review: false, temperature: 'Crítico', due: null }
  assert.equal(summarize([item], day)('all')[0].reason, 'Radar crítico')
  assert.equal(summarize([{ ...item, due: shift(day, -1) }], day)('all')[0].kind, 'late')
})

test('gaivotas alternam planeio e batidas dentro da faixa de água', async () => {
  const { flightPose } = await import('../public/baia/routes.js')
  for (let i = 0; i < 3; i++) {
    const frames = new Set()
    for (let tick = 0; tick < 5600; tick++) {
      const { x, y, frame, alpha } = flightPose(tick / 100, i)
      assert.ok(x >= 482 && x <= 2462 && y >= 1030 && y <= 1190)
      assert.ok(alpha >= 0 && alpha <= 1)
      frames.add(frame)
    }
    assert.equal(frames.size, 12)
  }
})

test('a orla aproxima a água e a noite atenua a rua', async () => {
  const { harborMix } = await import('../public/baia/routes.js')
  const center = harborMix(0.58, 1, false)
  const water = harborMix(0.84, 2.5, false)
  assert.ok(water[0] > center[0] && water[1] < center[1])
  assert.ok(harborMix(0.84, 2.5, true)[1] < water[1])
})

test('Torre mantém margens separadas, inclusive com temas compartilhados e nomes parecidos', () => {
  const tarefas = [
    row('Exame', 'p', 't', null, 'n', ['Saúde']),
    row('Contrato', 'w', 'w', null, 'n', ['Saúde']),
    row('Ação', 'p', 't', null, 'n', ['Saude']),
    row('Sem assunto', 'p', 't', null, 'n', []),
  ]
  const sim = buildReal({ tarefas, strictArea: true }, day, resolveSettings({ limiteLoteProprio: 1 }))
  assert.equal(new Set(sim.tasks.map(t => t.address)).size, 4)
  const sides = new Map(sim.addresses.map(a => [a.id, a.area]))
  for (const task of sim.tasks) {
    assert.equal(sides.get(task.address), task.sourceIndex === 1 ? 'Profissional' : 'Pessoal')
  }
})

test('Retoma pelo token após reordenação e libera as adiadas no dia seguinte', () => {
  const plan = { day: '2026-12-21', queue: [0, 1, 2], tokens: [21, 22, 20] }
  const route = { day: plan.day, current: 20, skipped: [21] }
  assert.deepEqual(remainingStops(plan, route), { next: 2, remaining: 2, deferred: 1 })
  assert.equal(remainingStops({ ...plan, queue: [0, 1] }, route).next, 1)
  assert.equal(remainingStops({ ...plan, day: '2026-12-22' }, route).next, 0)
  assert.equal(remainingStops({ ...plan, queue: [0] }, route).next, undefined)
})

test('Central separa margens e deduplica cobranças e alertas de uma tarefa', () => {
  const tasks = [
    { sourceIndex: 1, waiting: true, kind: 'late', area: 'Pessoal' },
    { sourceIndex: 0, temperature: 'Crítico', area: 'Profissional' },
  ]
  const groups = bridgeGroups(tasks, { late: [1], follow: [1], review: [0] }, task => task.area)
  assert.equal(groups.critical.length, 2)
  assert.deepEqual(groups.personal, groups.waiting)
  assert.deepEqual(groups.work, groups.radar)
})

test('Luz de transição aparece apenas perto do amanhecer e entardecer', () => {
  assert.equal(twilight(12), 0)
  assert.equal(twilight(0), 0)
  assert.equal(twilight(6), 1)
  assert.equal(twilight(18.75), 0.5)
})
