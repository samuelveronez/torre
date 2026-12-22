import { addresses, address, useAddresses, tasksFrom, summarize, today, loadState, persist, update } from './model.js'
import { clamp, reduce, geometry as interiorGeometry, coverFrame, animate, gestures } from './camera.js'
import { lotAnchor, lotSpot, placeLots, shapeLot, traceLot } from './map-lots.js'
import { dressRoom, button, element, icon, count, building, territory, facade, desk } from './views.js'
import { createSound } from './sound.js'
import { twilight } from './journey.js'
import { createPlanner } from './planner.js'
import { towerEditor, towerHistory, checkSnapshot } from './tower.js'
import { panel, editor, directory, volumes } from './panels.js'
import { folderView } from './folders.js'
import { volumeSizes, volumeAddress, withVolume, applyEdits, isDemo } from './volume.js'
import { buildReal, catchall, correspondenceTargets, resolveSettings, waitingFolder } from './real.js'
import { settingsPanel, loadPrefs, savePrefs, clearPrefs } from './settings.js'
import { loadPositions, savePositions } from './positions.js'
import { doorX, streetFor, streetView } from './streets.js'
import { frameRoom, roomFocus, roomImage } from './interiors.js'
import { promenade } from './figures.js'
import { traffic } from './traffic.js'
import { createWalker } from './walker.js'
import { doorNear, reachedDoor } from './walk-map.js'
import { streetStage, doorAt } from './walk-street.js'
const $ = (selector) => document.querySelector(selector)
const viewport = $('main')
const scene = $('#scene')
const table = $('#desk')
const nav = $('nav')
const route = $('#route')
const tools = $('#tools')
const foot = $('footer')
const notice = $('#notice')
const dialog = $('dialog')
const lotResponse = await fetch('./lotes.json')
if (!lotResponse.ok) throw new Error('Não foi possível carregar lotes.json')
const mapData = await lotResponse.json()
const { width: worldWidth, height: worldHeight, anchorRule, image } = mapData.map
const zoomFloor = 1
const maxZoom = () => Math.max(3, 2200 / geometry('map', overview()).height)
const overview = () => ({ ...mapData.zones.Ponte, zoom: zoomFloor })
let map = overview()
let mapLots
let DEBUG_LOTS = new URLSearchParams(location.search).get('debug') === '1'
const atOverview = () => map.zoom === zoomFloor

function geometry(mode, view) {
  if (mode !== 'map') return interiorGeometry(mode, view)
  return coverFrame(viewport.clientWidth, viewport.clientHeight, worldWidth, worldHeight, view)
}

function constrainMap() {
  const zoom = clamp(map.zoom, zoomFloor, maxZoom())
  const { x, y } = geometry('map', { ...map, zoom })
  map = { x, y, zoom }
}

function roof(place) {
  const lot = mapLots.get(place.id)
  const anchor = lotAnchor(lot, anchorRule)
  return { x: anchor.x, y: anchor.y - lot.h / 2 }
}

let street
let room = { x: 0.5, y: 0.5, zoom: 1 }
let mode = 'map'
let place
let selected
let mapOrigin
let streetOrigin
let streetAnchor
let restoring = false
let flightStart
let flight
let arrival
let lighting = 0
let trafficApp
let trafficRequested = false
let undo
let day
let tasks
let groups
let volume = null
let volumeEdits = {}
let openFolder = null
let folderState = { query: '' }
const integrated = new URLSearchParams(location.search).get('dados') === 'torre'
let session = {}
const memory = new Map()
const storage = integrated ? {
  getItem: key => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
  removeItem: key => memory.delete(key),
} : {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
}
const sound = createSound(storage)
const fixtureMode = new URLSearchParams(location.search).get('dados')
const sampleMode = fixtureMode === 'exemplo'
const simStorage = sampleMode ? {
  getItem: (key) => storage.getItem('exemplo.' + key),
  setItem: (key, value) => storage.setItem('exemplo.' + key, value),
  removeItem: (key) => storage.removeItem('exemplo.' + key),
} : storage
let state = loadState(storage)
let gesture

// Os modos exemplo e reais carregam retratos estáticos distintos. Mudanças nas tarefas ficam em memória.
// As configurações vêm, em ordem de prioridade, das escolhas deste navegador (menu Configurar),
// do arquivo configuracoes.json (opcional) e dos padrões.
let rawData = null
let fileConfig = {}
let fileNotice = []
let positions = {}
let temporaryPositions = false
let simulationConfig
const correspondenceEdits = new Map()

const buildSim = (config, reorganize = false) => {
  const stored = temporaryPositions ? positions : loadPositions(simStorage)
  const previous = reorganize ? {} : stored ?? positions
  simulationConfig = resolveSettings(config)
  const built = buildReal(rawData, today(), simulationConfig, previous, correspondenceEdits)
  positions = built.positions
  built.problems = [...fileNotice, ...built.problems]
  temporaryPositions = !savePositions(simStorage, positions)
  if (temporaryPositions) {
    built.problems.push('As posições dos lotes valem apenas até recarregar')
  }
  return built
}
async function loadSimulation() {
  if (integrated) {
    const host = window.frameElement
    if (!host) {
      const link = element(document.body, 'a', 'paper', 'Entrar na Torre para abrir a Baía')
      link.href = '../'
      link.style.cssText = 'position:fixed;top:40%;left:50%;transform:translateX(-50%);padding:18px;z-index:99'
      return null
    }
    rawData = await new Promise(resolve => {
      host.addEventListener('bay-session', event => { session = event.detail }, { once: true })
      host.addEventListener('bay-data', event => resolve(event.detail), { once: true })
      host.dispatchEvent(new Event('bay-ready'))
    })
    const built = buildSim({ limiteLoteProprio: 1 })
    checkSnapshot(rawData, built)
    return built
  }
  if (!sampleMode && fixtureMode !== 'reais') return null
  try {
    const file = sampleMode ? './dados-exemplo.json' : './dados-reais.json'
    rawData = await fetch(file).then((r) => (r.ok ? r.json() : Promise.reject()))
    if (sampleMode) return buildSim(loadPrefs(simStorage) ?? {})
    try {
      fileConfig = await fetch('./configuracoes.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {}))
    } catch {
      fileConfig = {}
      fileNotice = ['configuracoes.json não pôde ser lido (JSON inválido?); usando os padrões']
    }
    return buildSim(loadPrefs(simStorage) ?? fileConfig)
  } catch {
    return null
  }
}
let sim = await loadSimulation()
if (integrated && !sim) {
  // A rota isolada oferece somente o acesso à Torre, sem carregar a demonstração.
  await new Promise(() => {})
}
if (sim) {
  useAddresses(sim.addresses)
}

function readTasks() {
  day = today()
  tasks = sim
    ? applyEdits(sim.tasks, volumeEdits)
    : withVolume(tasksFrom(state.records, day), volume, day, volumeEdits)
  groups = summarize(tasks, day)
  $('#warning').hidden = integrated || (!state.temporary && !sim)
  $('#warning').classList.toggle('sim', !!sim)
  if (sim) {
    const base = sampleMode
      ? 'Simulação com tarefas fictícias · as alterações duram até recarregar.'
      : 'Simulação com um retrato dos seus dados reais · as tarefas não são gravadas.'
    $('#warning').textContent = sim.problems.length ? base + ' Configurações: ' + sim.problems.join('; ') + '.' : base
  }
}

function focus(selector) {
  const el = selector && $(selector)
  if (!el) return
  restoring = true
  el.focus({ preventScroll: true })
  restoring = false
}
const target = (id) => '[data-place="' + id + '"]'
const object = (id) => '[data-task="' + id + '"]'
const current = () => (mode === 'map' ? map : mode === 'street' ? street : room)

function remember() {
  if (!integrated) return
  session.location = {
    mode, map: { ...map }, street: street && { ...street }, room: { ...room },
    id: place?.id, name: place?.name, area: place?.area, openFolder, lighting, selected,
  }
}

function restoreLocation() {
  const saved = session.location
  if (!saved) return
  map = saved.map
  lighting = saved.lighting
  selected = saved.selected
  if (saved.mode === 'map') return
  const candidate = address(saved.id)
  if (!candidate || candidate.name !== saved.name || candidate.area !== saved.area) return
  place = candidate
  mode = saved.mode
  room = saved.room
  street = saved.street || streetView(place)
  streetAnchor = geometry('street', street).x
  mapOrigin = streetOrigin = target(place.id)
  openFolder = saved.openFolder
}

function draw() {
  remember()
  const frame = geometry(mode, current())
  Object.assign(scene.style, {
    width: frame.width + 'px',
    height: frame.height + 'px',
    transform: 'translate3d(' + frame.left + 'px,' + frame.top + 'px,0)',
  })
  if (mode === 'street') {
    const tram = scene.querySelector('.tram')
    if (tram) tram.style.setProperty('--end', frame.width + 10 + 'px')
    for (const door of scene.querySelectorAll('.door')) {
      door.setAttribute('aria-current', String(door.dataset.place === place.id))
    }
  }
  if (mode === 'street') stroller.paint()
  if (mode !== 'map') return
  walker.paint()
  sound.environment(frame.y, map.zoom, document.body.classList.contains('night'), frame.x)
  const wide = map.zoom < 1.12
  document.body.classList.toggle('overview', wide)
  scene.classList.toggle('compact', frame.width < 2450)
  const districtName = $('#district')
  const finance = addresses.find((place) => place.district === 'Finanças')
  const financeX = finance ? roof(finance).x : mapData.zones.Pessoal.x
  const inFinance = !wide && Math.abs(frame.x - financeX) < 0.07 && frame.y > 0.48 && frame.y < 0.76
  districtName.hidden = !inFinance
  for (const node of scene.querySelectorAll('.building')) {
    const tab = wide ? -1 : 0
    if (node.tabIndex !== tab) node.tabIndex = tab
    node.classList.toggle('selected', node.dataset.place === selected)
  }
  const bridge = mapData.zones.Ponte.x
  for (const el of route.children) {
    const index = wide ? 0 : frame.y < 0.33 && route.children.length > 4
      ? 4 : frame.x < bridge - 0.07 ? 1 : frame.x > bridge + 0.07 ? 3 : 2
    el.ariaPressed = String(el === route.children[index])
  }
  $('#zoomOut').disabled = atOverview()
  $('#zoomIn').disabled = map.zoom >= maxZoom()
}

// Em tela de toque os botões não citam teclas.
const touch = matchMedia('(pointer: coarse)')
const keyed = (label, key) => (touch.matches ? label : label + ' (' + key + ')')

// Caminhada: a câmera segue o personagem com um amortecimento curto.
// Pixels de tela por pixel da pintura: menos em telas estreitas, para caber mais rua.
const walkZoom = () => {
  const scale = viewport.clientWidth < 700 ? 1.2 : 1.8
  return clamp(scale / (geometry('map', overview()).width / worldWidth), zoomFloor, maxZoom())
}
const walkView = (zoom) => ({ x: walker.person.x / worldWidth, y: walker.person.y / worldHeight, zoom })
const walker = createWalker({
  scene,
  blocked: () => dialog.open || !!flight,
  follow(person, dt) {
    const to = walkView(map.zoom)
    const t = reduce.matches ? 1 : 1 - Math.exp(-dt * 6)
    map = { ...map, x: map.x + (to.x - map.x) * t, y: map.y + (to.y - map.y) * t }
    constrainMap()
    draw()
    updateDoor()
  },
})

// Na rua o mesmo personagem anda na calçada da pintura.
const stroller = createWalker({
  scene,
  blocked: () => dialog.open,
  follow(person) {
    street.x = person.x / (street.ratio * 1000)
    const nearest = addresses
      .filter((p) => p.street === place.street)
      .sort((a, b) => Math.abs(doorX(a) - street.x) - Math.abs(doorX(b) - street.x))[0]
    if (nearest !== place) {
      place = nearest
      streetAnchor = geometry('street', street).x
      controls()
    }
    draw()
    updateDoor()
  },
})
// Rua em que o personagem está, para voltar da sala ao mesmo ponto.
let strolledStreet = null

function startStroll() {
  const stage = streetStage(place.look, street.ratio)
  const door = doorAt(streetFor(place).entrances, stage.width, stroller.person.x)
  const stayed = strolledStreet === place.street && (door < 0 || door === place.door)
  const spot = stayed ? null : { x: doorX(place) * stage.width, y: stage.middle, facing: 'down' }
  stroller.place(stage, spot)
  strolledStreet = place.street
  street.x = stroller.person.x / stage.width
  stroller.start()
}

function toggleStroll() {
  strollOnReturn = !stroller.active
  if (strollOnReturn) startStroll()
  else stroller.leave()
  controls()
  draw()
  updateDoor()
}

// Portas: o ponto da calçada em frente a cada lote. Refeitas quando o mapa é montado.
let doors = []
let nearDoor = null
// Quem entrou num prédio andando volta à calçada andando.
let strollOnReturn = false
const doorPrompt = button(document.body, '', () => enterNearDoor(), 'door-prompt paper')
doorPrompt.id = 'doorPrompt'
doorPrompt.hidden = true

function findDoors() {
  doors = addresses.flatMap((place) => {
    const anchor = lotAnchor(mapLots.get(place.id), anchorRule)
    const spot = doorNear(anchor.x * worldWidth, anchor.y * worldHeight)
    return spot ? [{ ...spot, place }] : []
  })
}

function streetDoor() {
  const { entrances } = streetFor(place)
  const column = doorAt(entrances, street.ratio * 1000, stroller.person.x)
  const found = addresses.find((p) => p.street === place.street && p.door === column)
  return found ? { place: found } : null
}

function updateDoor() {
  nearDoor = walker.active ? reachedDoor(doors, walker.person) : stroller.active ? streetDoor() : null
  doorPrompt.hidden = !nearDoor
  if (!nearDoor) return
  const label = (touch.matches ? '' : 'E · ') + 'Entrar em ' + nearDoor.place.name
  if (doorPrompt.textContent !== label) doorPrompt.textContent = label
}

function enterNearDoor() {
  if (!nearDoor) return
  if (mode === 'map') approach(nearDoor.place)
  else enter(nearDoor.place)
}

function walk() {
  if (mode !== 'map') return
  if (walker.active) return leaveWalk()
  selected = null
  travel(walkView(walkZoom()), () => {
    walker.start()
    controls()
    updateDoor()
    focus('#walk')
  }, 500)
}

function leaveWalk() {
  walker.leave()
  updateDoor()
  controls()
  travel(overview())
}

let routeArrival
function stop() {
  clearTimeout(routeArrival)
  gesture?.cancel()
  flight?.()
  flight = null
  arrival?.cancel()
  arrival = null
  scene.classList.remove('approaching')
}

function travel(to, finish = () => {}, duration = 750) {
  stop()
  strollOnReturn = false
  if (walker.active) {
    walker.leave()
    updateDoor()
    controls()
  }
  const start = { ...map }
  flightStart = start
  flight = animate(
    start,
    to,
    (value) => {
      map = value
      draw()
    },
    () => {
      map = to
      flight = null
      draw()
      finish()
    },
    duration,
  )
}

function zoom(factor, clientX, clientY) {
  if (mode !== 'map') return false
  stop()
  const before = geometry(mode, map)
  const bounds = viewport.getBoundingClientRect()
  const cx = bounds.width / 2
  const cy = bounds.height / 2
  const x = clientX === undefined ? cx : clientX - bounds.left
  const y = clientY === undefined ? cy : clientY - bounds.top
  const requested = clamp(map.zoom * factor, zoomFloor, maxZoom())
  const next = requested - zoomFloor < 1e-9 ? zoomFloor : requested
  if (next === map.zoom) return false
  const scale = next / map.zoom
  const width = before.width * scale
  const height = before.height * scale
  const frame = geometry(mode, {
    x: (x - before.left) / before.width + (cx - x) / width,
    y: (y - before.top) / before.height + (cy - y) / height,
    zoom: next,
  })
  map = { x: frame.x, y: frame.y, zoom: next }
  draw()
  return true
}

function pan(dx, dy) {
  // Nos ambientes internos o fundo fica fixo.
  if (mode === 'room') return
  const view = current()
  const before = geometry(mode, view)
  const next = geometry(mode, {
    ...view,
    x: before.x - dx / before.width,
    y: before.y - dy / before.height,
  })
  view.x = next.x
  view.y = next.y
  if (mode === 'street' && dx && Math.abs(next.x - streetAnchor) * next.width > 32) {
    const nearby = addresses.filter((p) => p.street === place.street)
    const distance = (p) => Math.abs(geometry('street', { ...street, x: doorX(p) }).x - next.x)
    const nearest = nearby.sort((a, b) => distance(a) - distance(b))[0]
    if (nearest !== place && distance(nearest) + 0.025 < distance(place)) {
      place = nearest
      streetAnchor = next.x
      controls()
    }
  }
  draw()
}

// Centro de um bairro: média dos lotes em uso; a ponte fica fixa no meio.
function districtX(area) {
  if (!area) return mapData.zones.Ponte.x
  const lots = addresses.filter((p) => p.area === area && !p.free)
  const list = lots.length ? lots : addresses.filter((p) => p.area === area)
  if (!list.length) return mapData.zones[area].x
  return list.reduce((sum, p) => sum + roof(p).x, 0) / list.length
}

function district(area) {
  selected = null
  const zoom = Math.min(1.65, maxZoom())
  travel(
    { x: districtX(area), y: mapData.zones[area ?? 'Ponte'].y, zoom },
    () => {
      if (!area && planner && !dialog.open) planner.bridge()
      if (area) {
        const main = groups(area)[0]?.address || addresses.find((p) => p.area === area).id
        const targetNode = $(target(main))
        const box = targetNode.getBoundingClientRect()
        if (box.left >= 0 && box.right <= innerWidth) focus(target(main))
      }
    },
    1000,
  )
}

function northernDistrict() {
  selected = null
  const firstLot = addresses.find((place) => !place.free && place.slot?.startsWith('norte:'))
  if (!firstLot) return
  const zoom = Math.min(maxZoom(), 1.6)
  const center = roof(firstLot)
  travel({ ...center, zoom })
}

function locate(p) {
  selected = p.id
  travel(
    {
      ...roof(p),
      zoom: Math.min(maxZoom(), Math.max(1.58, 1080 / geometry('map', overview()).height)),
    },
    () => focus(target(p.id)),
  )
}

function switchScene(next, origin) {
  stop()
  walker.leave()
  stroller.leave()
  updateDoor()
  openFolder = null
  mode = next
  if (mode === 'street') streetAnchor = geometry(mode, street).x
  render()
  if (mode === 'street' && (!origin || !$(origin))) origin = target(place.id)
  focus(origin)
  if (!reduce.matches) {
    const frames = next === 'map'
      ? [{ opacity: 0.82 }, { opacity: 1 }]
      : [{ opacity: 0.76, transform: 'translateY(4px) scale(1.014)' }, { opacity: 1, transform: 'none' }]
    arrival = viewport.animate(frames, {
      duration: next === 'map' ? 220 : 310,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    })
  }
}

function approach(p, onStreet) {
  if (mode !== 'map') return
  const saved = { ...map }
  const walking = walker.active
  selected = p.id
  const end = { ...roof(p), zoom: Math.min(maxZoom(), Math.max(map.zoom * 1.42, 2.65)) }
  preload(p)
  travel(
    end,
    () => {
      map = saved
      mapOrigin = walking ? '#walk' : target(p.id)
      place = p
      street = streetView(p)
      switchScene('street', target(p.id))
      onStreet?.()
    },
    680,
  )
  strollOnReturn = walking
  if (mode === 'map') scene.classList.add('approaching')
}

function enter(p, origin = target(p.id)) {
  if (mode === 'map') mapOrigin = '#list'
  if (
    mode === 'map' ||
    p.street !== place.street ||
    (mode === 'room' && place !== p) ||
    (mode === 'street' && document.activeElement === $('#list') && p !== place)
  ) {
    street = streetView(p)
  }
  streetOrigin = origin
  place = p
  // Altura do ponto de interesse em cada ilustração quadrada.
  const eyeLevel = [
    0.59, 0.54, 0.55, 0.51, 0.51, 0.623, 0.53, 0.52, 0.54, 0.5, 0.54, 0.55, 0.55, 0.51, 0.5, 0.57,
  ]
  room = { x: roomFocus(p), y: roomImage(p) === 'room.png' ? eyeLevel[p.room] : 0.5, zoom: 1 }
  switchScene('room', '#desk button, #backRoom')
}

function openTask(p, item) {
  if (mode !== 'room' || p !== place) {
    const fromFlag = mode === 'street' && document.activeElement?.closest('.post')
    enter(p, fromFlag ? '[data-flag="' + p.id + '"]' : target(p.id))
  }
  focus(object(item.id))
  editTask(item)
}

function back() {
  if (openFolder) return closeFolder()
  if (flight) {
    const resume = strollOnReturn
    stop()
    map = flightStart
    draw()
    if (resume) walk()
    return
  }
  if (mode === 'room') switchScene('street', streetOrigin)
  else if (mode === 'street') switchScene('map', mapOrigin)
}

function step(by) {
  const next = addresses[(addresses.indexOf(place) + by + addresses.length) % addresses.length]
  if (mode === 'room') return enter(next)
  place = next
  street = streetView(next)
  switchScene('street', target(next.id))
}

function celebrate() {
  if (reduce.matches || session.motion === 0) return
  const seal = element(document.body, 'span', 'completion-seal')
  seal.ariaHidden = 'true'
  seal.append(icon('check'))
  const animation = seal.animate([
    { opacity: 0, transform: 'translate(-50%, 12px) scale(.65) rotate(-14deg)' },
    { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.24 },
    { opacity: 1, transform: 'translate(-50%, -5px)', offset: 0.68 },
    { opacity: 0, transform: 'translate(-50%, -22px)' },
  ], { duration: 1100, easing: 'ease-out' })
  animation.onfinish = () => seal.remove()
}

function commit(id, done, title) {
  if (integrated) return
  const demo = isDemo(id)
  const wasDone = demo ? !!tasks.find((t) => t.id === id)?.done : state.records[id].done
  if (demo) volumeEdits = { ...volumeEdits, [id]: { ...volumeEdits[id], done, ...(title ? { title } : {}) } }
  else state = persist(update(state, id, done, title), storage)
  readTasks()
  if (done !== wasDone) sound.cue(done)
  if (done) undo = id
  else if (id === undo) undo = null
  render()
  notice.replaceChildren()
  if (done && !wasDone) celebrate()
  notice.append(
    icon('check'),
    done ? 'Tarefa concluída' : wasDone ? 'Tarefa reaberta' : 'Alterações salvas',
  )
  if (undo) button(notice, 'Desfazer', () => commit(undo, false))
  else
    setTimeout(() => {
      if (!undo) notice.replaceChildren()
    }, 3500)
  if (mode === 'room' && !done && $(object(id))) focus(object(id))
  else focus(done ? '#notice button' : '#list')
}

function editTask(item) {
  if (integrated) {
    towerEditor(item, rawData, saveInTower, () => {
      window.frameElement?.dispatchEvent(new CustomEvent('bay-open', { detail: item.sourceIndex }))
    })
    planner.routeOptions(item)
    return
  }
  const destinations = sim && !item.done ? correspondenceTargets(sim, item.id) : []
  editor(item, commit, destinations, moveCorrespondence)
}

const planner = integrated ? createPlanner({
  session,
  changeMotion(value) {
    session.motion = value
    syncTraffic()
  },
  items: () => groups('all'),
  open: item => openTask(address(item.address), item),
  locate(destination) {
    if (mode !== 'map') switchScene('map', '#list')
    locate(destination)
  },
  visit(item) {
    notice.replaceChildren()
    if (mode !== 'map') switchScene('map', '#list')
    const destination = address(item.address)
    approach(destination, () => {
      routeArrival = setTimeout(() => {
        if (mode !== 'street' || place !== destination || dialog.open) return
        enter(destination)
        if (item.folder && table.querySelector('[data-folder]')) chooseFolder(item.folder)
        const sheet = $(object(item.id))
        sheet?.classList.add('route-target')
        dialog.addEventListener('close', () => sheet?.classList.remove('route-target'), { once: true })
        editTask(item)
      }, reduce.matches ? 0 : 550)
    })
  },
}) : null

let saving = false
function saveInTower(request) {
  if (!integrated || saving) return
  saving = true
  const host = window.frameElement
  dialog.close()
  stop()
  viewport.inert = true
  $('header').inert = true
  $('footer').inert = true
  notice.replaceChildren('Salvando na Torre…')
  host.addEventListener('bay-result', event => {
    saving = false
    viewport.inert = false
    $('header').inert = false
    $('footer').inert = false
    const { data, error, canUndo } = event.detail
    const previous = place?.id
    rawData = data
    try {
      const built = buildSim({ limiteLoteProprio: 1 })
      checkSnapshot(rawData, built)
      sim = built
    } catch {
      host.dispatchEvent(new Event('bay-close'))
      return
    }
    useAddresses(sim.addresses)
    readTasks()
    place = address(previous)
    if (!place && mode !== 'map') mode = 'map'
    if (mode === 'street') street = streetView(place)
    if (openFolder && !groups(place?.id).some(item => item.folder === openFolder)) openFolder = null
    render()
    const messages = {
      received: 'Retorno registrado · A fazer',
      follow: 'Cobrança reagendada',
      edit: 'Alterações salvas na Torre',
      complete: 'Tarefa concluída',
      reopen: 'Tarefa reaberta',
      move: 'Tarefa movida para ' + request.destination,
      undo: 'Alteração desfeita',
    }
    notice.replaceChildren(error || messages[request.action])
    if (error && request.title) {
      button(notice, 'Ver rascunho', () => {
        panel('Edição não confirmada', 'Confira a tarefa antes de tentar novamente')
        const draft = element(dialog, 'textarea')
        draft.readOnly = true
        draft.rows = 5
        draft.style.width = '100%'
        draft.value = [request.title, request.due, { none: 'Sem prioridade', low: 'Baixa', medium: 'Média', high: 'Alta' }[request.priority]].filter(Boolean).join('\n')
        draft.select()
      })
    }
    if (!error && request.action === 'complete') celebrate()
    if (!error && request.action !== 'edit') sound.cue(request.action === 'complete' || request.action === 'move')
    if (!error && canUndo) button(notice, 'Desfazer', () => saveInTower({ action: 'undo' }))
    if (!error) planner.afterSave(notice, request)
    button(notice, 'Fechar', () => notice.replaceChildren())
    focus('#notice button')
  }, { once: true })
  host.dispatchEvent(new CustomEvent('bay-save', { detail: request }))
}

function refreshCorrespondences() {
  const activePlace = place?.id
  const problems = sim.problems
  sim = buildReal(rawData, today(), simulationConfig, positions, correspondenceEdits)
  sim.problems = problems
  useAddresses(sim.addresses)
  if (activePlace) place = address(activePlace)
  readTasks()
  render()
}

function moveCorrespondence(id, destination, title) {
  const target = correspondenceTargets(sim, id).find((place) => place.id === destination)
  const item = tasks.find((task) => task.id === id)
  if (!target || !item || item.done) return
  const previous = correspondenceEdits.get(id)
  const origin = address(item.address).name
  correspondenceEdits.set(id, target.id)
  if (title !== item.title) volumeEdits[id] = { ...volumeEdits[id], title }
  refreshCorrespondences()
  notice.replaceChildren(icon('check'), 'Tarefa movida para ' + target.name)
  const restore = button(notice, 'Desfazer', () => {
    if (correspondenceEdits.get(id) !== target.id) return
    if (previous) correspondenceEdits.set(id, previous)
    else correspondenceEdits.delete(id)
    refreshCorrespondences()
    const message = 'Tarefa devolvida a ' + origin
    notice.replaceChildren(icon('check'), message)
    focus('.folder-view .search')
    if (document.activeElement === document.body || document.activeElement === restore) focus('#list')
    setTimeout(() => {
      if (notice.textContent === message) notice.replaceChildren()
    }, 3500)
  })
  focus('#notice button')
}

function light() {
  const now = new Date()
  const hour = now.getHours() + now.getMinutes() / 60
  document.body.style.setProperty('--dusk', lighting ? 0 : twilight(hour) * 0.26)
  const night = lighting === 2 || (!lighting && (hour < 6 || hour >= 18))
  document.body.classList.toggle('night', night)
  trafficApp?.setNight(night)
  sound.environment(map.y, map.zoom, night, map.x)
  const toggle = $('#light')
  const label = ['Auto', 'Dia', 'Noite'][lighting]
  toggle.replaceChildren(icon(['auto', 'sun', 'moon'][lighting]), label)
  toggle.ariaLabel = 'Iluminação: ' + label
  toggle.title = 'Alternar iluminação · ' + label
}

function themeCounts() {
  const counts = new Map()
  for (const row of rawData.tarefas) for (const theme of row[6]) counts.set(theme, (counts.get(theme) || 0) + 1)
  return [...counts.entries()]
}

// Aplica as escolhas e refaz o mapa sem recarregar. null volta ao arquivo e aos padrões.
function applyConfig(raw, reorganize = false) {
  if (raw) savePrefs(simStorage, raw)
  else clearPrefs(simStorage)
  sim = buildSim(raw ?? fileConfig, reorganize)
  useAddresses(sim.addresses)
  if (reorganize) map = overview()
  openFolder = null
  selected = null
  readTasks()
  render()
  const message = raw ? 'Configurações aplicadas' : 'Voltou ao padrão'
  notice.replaceChildren(icon('check'), reorganize ? 'Lotes reorganizados' : message)
  setTimeout(() => notice.replaceChildren(), 3500)
}

function settingsButton() {
  const config = button(
    tools,
    'Configurar',
    () => {
      stop()
      const mine = loadPrefs(simStorage)
      settingsPanel({ raw: mine ?? fileConfig, themes: themeCounts(), custom: !!mine, apply: applyConfig })
    },
    'config',
    'gear',
  )
  config.id = 'settings'
  config.ariaLabel = 'Configurar'
  config.title = 'Escolher prédios, limite de lote e desenhos'
}

function volumeButton() {
  const mesa = button(
    tools,
    '',
    () => {
      stop()
      volumes(volume, volumeSizes, chooseVolume)
    },
    'mesa',
    'list',
  )
  element(mesa, 'span', 'label', volume === null ? 'Volume' : 'Volume · ' + volume)
  mesa.id = 'volume'
  mesa.ariaLabel = volume === null ? 'Volume da mesa' : 'Volume da mesa: ' + volume + ' itens'
  mesa.title = 'Testar a mesa de Assinaturas com mais itens (dados temporários)'
}

const visibility = button(document.body, 'Ocultar controles', toggleControls, 'map-visibility paper')
function toggleControls() {
  const hidden = document.body.classList.toggle('map-clear')
  visibility.textContent = hidden ? 'Mostrar controles' : 'Ocultar controles'
  visibility.setAttribute('aria-expanded', String(!hidden))
  visibility.title = 'Alternar controles (H)'
  draw()
}

function controls() {
  for (const el of [nav, route, tools, foot]) el.replaceChildren()
  const exit = integrated && mode === 'map'
  const home = button(
    nav,
    exit ? 'Torre' : 'Baía',
    () => {
      if (exit) return window.frameElement.dispatchEvent(new Event('bay-close'))
      if (mode === 'map') travel(overview())
      else switchScene('map', mapOrigin)
    },
    'brand',
    exit ? 'back' : 'compass',
  )
  home.title = exit ? 'Voltar à Torre' : mode === 'map' ? 'Visão geral' : 'Voltar ao mapa'
  if (exit) home.ariaLabel = home.title
  if (mode === 'map') {
    element(nav, 'span', 'crumb', 'Finanças').id = 'district'
    button(route, 'Visão geral', () => travel(overview()))
    button(route, 'Pessoal', () => district('Pessoal'))
    button(route, 'Ponte', () => district(null)).title = planner ? 'Central da ponte' : 'Ponte'
    button(route, 'Profissional', () => district('Profissional'))
    if (addresses.some((place) => !place.free && place.slot?.startsWith('norte:'))) button(route, 'Norte', northernDistrict).id = 'northRoute'
    const scale = element(foot, 'div', 'paper scale')
    const stroll = button(scale, walker.active ? keyed('Parar', 'M') : keyed('Caminhar', 'C'), walk, 'walk-toggle')
    stroll.id = 'walk'
    stroll.ariaPressed = String(walker.active)
    const out = button(scale, '', () => zoom(0.8), '', 'minus')
    out.id = 'zoomOut'
    out.ariaLabel = 'Diminuir zoom'
    const plus = button(scale, '', () => zoom(1.25), '', 'plus')
    plus.id = 'zoomIn'
    plus.ariaLabel = 'Aumentar zoom'
    if (planner) {
      const shortcuts = element(foot, 'div', 'paper bay-shortcuts')
      button(shortcuts, 'Meu dia', () => {
        stop()
        planner.today()
      }, 'primary', 'sun')
      button(shortcuts, 'Pessoas', () => {
        stop()
        planner.people()
      }, '', 'list')
    } else {
      const walkGuide = touch.matches
        ? 'Toque na rua para andar'
        : 'WASD ou setas para andar  ·  Shift corre  ·  E entra  ·  M volta'
      const guide = walker.active ? walkGuide : 'Arraste para explorar  ·  Use a roda para aproximar'
      element(foot, 'span', 'guide', guide)
    }
  } else {
    button(nav, place.area, () => switchScene('map', mapOrigin), 'crumb area')
    if (place.district) element(nav, 'span', 'crumb district', place.district)
    element(nav, 'strong', 'crumb', place.name)
    if (planner) {
      const shortcuts = element(foot, 'div', 'paper day-return')
      button(shortcuts, 'Meu dia', planner.today, '', 'sun')
      button(shortcuts, 'Torre', () => window.frameElement.dispatchEvent(new Event('bay-close')), '', 'back').ariaLabel = 'Voltar à Torre'
    }
    const bar = element(foot, 'div', 'paper travel')
    button(bar, '', () => step(-1), '', 'back').ariaLabel = 'Anterior'
    if (mode === 'street') {
      button(bar, 'Voltar ao mapa', back, 'return')
      const label = stroller.active ? keyed('Parar', 'C') : keyed('Caminhar', 'C')
      button(bar, label, toggleStroll, 'walk-toggle').id = 'stroll'
      button(bar, 'Entrar em ' + place.name, () => enter(place, '#enter'), 'primary').id = 'enter'
    } else {
      button(bar, 'Voltar à rua', back, 'primary').id = 'backRoom'
      element(bar, 'span', 'counter', count(groups(place.id)))
    }
    button(bar, '', () => step(1), '', 'arrow').ariaLabel = 'Próximo'
  }
  button(
    tools,
    '',
    () => {
      lighting = (lighting + 1) % 3
      remember()
      light()
    },
    'light',
  ).id = 'light'
  sound.mount(tools, mode)
  if (!sim) volumeButton()
  else if (!integrated && mode === 'map') settingsButton()
  button(
    tools,
    'Pendências',
    () => {
      stop()
      const correspondence = sim && address(catchall.p.id)
      directory(
        groups, tasks, openTask, integrated ? null : commit, mode === 'map' ? null : place.id,
        correspondence ? () => enter(correspondence, '#list') : null,
        (p) => {
          if (mode !== 'map') switchScene('map', '#list')
          locate(p)
        },
        day,
        integrated ? () => towerHistory(rawData.history, saveInTower) : null,
        integrated ? rawData.summary : null,
      )
    },
    'primary',
    'list',
  ).id = 'list'
  light()
}

function mapScene() {
  scene.style.backgroundImage = 'url(' + image + ')'
  mapLots = placeLots(addresses, mapData)
  for (const place of addresses) {
    const lot = mapLots.get(place.id)
    const spot = lotSpot(lot, anchorRule)
    const node = building(scene, place, groups(place.id), approach, spot, lot.painted)
    const pending = groups(place.id)
    if (place.id === catchall.p.id && planner) planner.mail(node, pending)
    if (pending.length) {
      const urgent = pending.some(task => task.kind === 'late' || task.temperature === 'Crítico')
      element(node, 'span', urgent ? 'bay-beacon urgent' : 'bay-beacon').ariaHidden = 'true'
    }
    if (lot.outline) {
      node.style.transform = 'translate(-' + spot.anchorX + '%, -' + spot.anchorY + '%)'
      node.classList.add('diagonal')
      shapeLot(element(node, 'span', 'lot-hit'), lot.outline)
    }
  }

  if (planner) {
    const bridge = button(scene, '', () => district(null), 'bridge-pin', 'compass')
    bridge.ariaLabel = bridge.title = 'Abrir central da ponte'
    bridge.style.left = mapData.zones.Ponte.x * 100 + '%'
    bridge.style.top = mapData.zones.Ponte.y * 100 + '%'
  }
  if (DEBUG_LOTS) drawLots()
  const labels = element(document.body, 'div', 'territories')
  for (const area of ['Pessoal', 'Profissional']) {
    territory(labels, area, groups(area), () => district(area), locate)
  }
}

function drawLots() {
  const markers = element(scene, 'div', 'lot-debug')
  markers.hidden = !DEBUG_LOTS
  markers.setAttribute('aria-hidden', 'true')
  const lots = new Map(mapData.lots.map((lot) => [lot.id, lot]))
  for (const lot of mapLots.values()) lots.set(lot.id, lot)
  for (const lot of lots.values()) {
    const spot = lotSpot(lot, anchorRule)
    const marker = element(markers, 'div', 'lot-marker')
    marker.dataset.lot = lot.id
    Object.assign(marker.style, {
      left: spot.x + '%',
      top: spot.y + '%',
      width: spot.size + '%',
      height: spot.h + '%',
    })
    marker.style.setProperty('--lot-anchor-x', spot.anchorX + '%')
    marker.style.setProperty('--lot-anchor-y', spot.anchorY + '%')
    if (lot.outline) traceLot(marker, lot.outline)
    element(marker, 'span', '', lot.id)
  }
}

function streetScene() {
  const group = place.street
  const plan = streetFor(place)
  scene.style.backgroundImage = 'url(' + plan.image + ')'
  if (plan.half) {
    scene.style.backgroundSize = '100% 200%'
    scene.style.backgroundPosition = plan.half
  }
  if (plan.signs) scene.classList.add('business')
  for (const p of addresses.filter((p) => p.street === group))
    facade(scene, p, groups(p.id), enter, openTask)
  if (place.look === 4) promenade(scene)
  if (place.look < 3) element(scene, 'div', 'tram').style.bottom = place.look ? '4%' : '17%'
}

function showFolder() {
  $('.folder-view')?.remove()
  const items = openFolder ? groups(place.id).filter((t) => t.folder === openFolder) : []
  if (!items.length) openFolder = null
  remember()
  table.classList.toggle('pile-open', !!openFolder)
  if (!openFolder) return
  const actions = { close: closeFolder, open: openDocument, groupByPerson: !!sim && openFolder === waitingFolder }
  folderView(table, openFolder, items, folderState, actions)
}

function chooseFolder(name) {
  openFolder = name
  folderState = { query: '' }
  showFolder()
  $('.folder-view .search')?.focus()
}

function closeFolder() {
  const name = openFolder
  openFolder = null
  remember()
  $('.folder-view')?.remove()
  table.classList.remove('pile-open')
  focus('[data-folder="' + name + '"]')
}

function openDocument(item) {
  editTask(item)
  dialog.addEventListener(
    'close',
    () => {
      const idle = !document.activeElement || document.activeElement === document.body
      if (idle) (document.querySelector('.folder-view [data-task="' + item.id + '"]') || $('.folder-view .search'))?.focus()
    },
    { once: true },
  )
}

function chooseVolume(size) {
  volume = size
  volumeEdits = {}
  undo = null
  openFolder = null
  notice.replaceChildren()
  readTasks()
  const home = address(volumeAddress)
  if (size !== null && !(mode === 'room' && place === home)) enter(home, '#volume')
  else render()
}

function render() {
  $('.room-plaque')?.remove()
  $('.territories')?.remove()
  $('.folder-view')?.remove()
  if (mode !== 'map') walker.leave()
  else strolledStreet = null
  if (mode !== 'street') stroller.leave()
  scene.replaceChildren()
  scene.removeAttribute('style')
  scene.className = mode
  document.body.dataset.mode = mode
  document.body.classList.remove('overview')
  if (mode === 'map' && strollOnReturn) {
    strollOnReturn = false
    map = walkView(walkZoom())
    walker.start()
  }
  if (mode === 'street' && strollOnReturn) startStroll()
  table.replaceChildren()
  table.hidden = mode !== 'room'
  controls()
  if (mode === 'map') {
    constrainMap()
    mapScene()
    findDoors()
    updateDoor()
  } else if (mode === 'street') {
    streetScene()
    updateDoor()
  } else {
    frameRoom(scene, place)
    desk(table, groups(place.id), editTask, chooseFolder)
    dressRoom(scene, table, place)
    showFolder()
  }
  draw()
  syncTraffic()
}

const images = new Map()
function preload(p) {
  for (const src of [
    streetFor(p).image,
    roomImage(p),
    innerWidth / innerHeight >= 1.5 ? 'table-wide.png' : 'tabletop.png',
    'objects.png',
  ]) {
    if (images.has(src)) continue
    const img = new Image()
    img.src = src
    images.set(src, img)
  }
}

gesture = gestures(viewport, { stop, pan, zoom, canPan: () => mode !== 'room' })
// Clique no chão: o personagem vai até lá. Prédios continuam abrindo como antes.
scene.addEventListener('click', (event) => {
  const actor = walker.active ? walker : stroller.active ? stroller : null
  if (!actor || event.target.closest('button, .post')) return
  const box = scene.getBoundingClientRect()
  const width = actor === walker ? worldWidth : street.ratio * 1000
  const height = actor === walker ? worldHeight : 1000
  actor.goTo({
    x: ((event.clientX - box.left) / box.width) * width,
    y: ((event.clientY - box.top) / box.height) * height,
  })
})
scene.addEventListener('focusin', (event) => {
  const el = event.target.closest('[data-place],.facade')
  if (!el || restoring || flight || !event.target.matches(':focus-visible')) return
  const box = event.target.getBoundingClientRect()
  const bounds = viewport.getBoundingClientRect()
  if (box.left >= bounds.left && box.right <= bounds.right && box.top >= bounds.top && box.bottom <= bounds.bottom) return
  const p = addresses.find(
    (p) => p.id === (el.dataset.place || el.querySelector('.door')?.dataset.place),
  )
  if (!p) return
  if (mode === 'map') map = { ...map, ...roof(p) }
  if (mode === 'street') {
    street.x = doorX(p)
    streetAnchor = geometry(mode, street).x
    place = p
    controls()
  }
  draw()
})
window.addEventListener('keydown', (e) => {
  if (saving || dialog.open || e.ctrlKey || e.metaKey || e.altKey) return
  if (mode === 'map') {
    const key = e.key.toLowerCase()
    if (walker.press(e)) return
    if (key === 'c' && !e.repeat) return walk()
    if (key === 'e' && nearDoor && !e.repeat) return enterNearDoor()
    if (walker.active && (key === 'm' || key === 'escape')) return leaveWalk()
  }
  if (mode === 'street') {
    const key = e.key.toLowerCase()
    if (stroller.press(e)) return
    if (key === 'c' && !e.repeat) return toggleStroll()
    if (key === 'e' && nearDoor && !e.repeat) return enterNearDoor()
    if (stroller.active && key === 'm') return switchScene('map', mapOrigin)
  }
  if (mode === 'map' && e.key.toLowerCase() === 'd') {
    if (!e.repeat) {
      DEBUG_LOTS = !DEBUG_LOTS
      if (DEBUG_LOTS) drawLots()
      else $('.lot-debug')?.remove()
    }
    return
  }
  if (mode === 'map' && (e.key.toLowerCase() === 'h' ||
      (e.key === 'Escape' && document.body.classList.contains('map-clear')))) {
    if (!e.repeat) toggleControls()
    return
  }
  if (e.key === 'Escape') {
    document.activeElement?.closest('.post')?.classList.remove('pinned')
    back()
  }
  if (['+', '=', '-'].includes(e.key)) zoom(e.key === '-' ? 0.8 : 1.25)
  if (e.key.startsWith('Arrow')) {
    e.preventDefault()
    stop()
    pan(
      e.key === 'ArrowLeft' ? 70 : e.key === 'ArrowRight' ? -70 : 0,
      e.key === 'ArrowUp' ? 70 : e.key === 'ArrowDown' ? -70 : 0,
    )
  }
})
window.addEventListener('resize', () => {
  stop()
  if (mode === 'map') {
    if (walker.active) map = walkView(map.zoom)
    if (atOverview()) map = overview()
    else constrainMap()
  }
  if (mode === 'room') {
    frameRoom(scene, place)
    room.y = 0.5
  }
  draw()
})
const asked = new URLSearchParams(location.search).get('volume')
if (!sim && asked !== null && volumeSizes.includes(Number(asked))) volume = Number(asked)
readTasks()
mapLots = placeLots(addresses, mapData)
restoreLocation()
render()
if (integrated) window.frameElement.dispatchEvent(new Event('bay-loaded'))
if (volume !== null) enter(address(volumeAddress), '#volume')
setInterval(() => {
  light()
  if (today() !== day && !dialog.open) {
    readTasks()
    render()
  }
}, 60000)
function syncTraffic() {
  const intensity = session.motion ?? 1
  document.body.classList.toggle('gentle-city', intensity === 0.5)
  document.body.classList.toggle('quiet-city', !intensity || reduce.matches)
  const animated = mode === 'map' && intensity && !reduce.matches && !document.hidden
  if (!animated) {
    trafficApp?.stop()
    if (reduce.matches || !intensity) trafficApp?.canvas.remove()
    return
  }
  if (trafficApp) {
    if (trafficApp.canvas.parentNode !== scene) scene.prepend(trafficApp.canvas)
    const activity = addresses.filter(p => groups(p.id).length).map(p => {
      const anchor = lotAnchor(mapLots.get(p.id), anchorRule)
      return { x: anchor.x * worldWidth, y: anchor.y * worldHeight, count: groups(p.id).length }
    })
    trafficApp.setActivity(activity, intensity)
    trafficApp.start()
    return
  }
  if (!window.PIXI || trafficRequested) return
  trafficRequested = true
  traffic(worldWidth, worldHeight)
    .then((app) => {
      trafficApp = app
      app.setNight(document.body.classList.contains('night'))
      syncTraffic()
    })
    .catch(() => {
      // O fundo ilustrado e os alvos continuam funcionando sem WebGL.
      scene.classList.add('static-map')
    })
}

reduce.addEventListener('change', syncTraffic)
document.addEventListener('visibilitychange', syncTraffic)
window.addEventListener('load', () =>
  preload(addresses.find((p) => p.id === 'subscriptions') || addresses[0]),
)
