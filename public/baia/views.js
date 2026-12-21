import { address, meanings } from './model.js'
import { alignFacade } from './streets.js'
import { arrange } from './volume.js'

const symbols = {
  house: '<path d="M2 11l10-8 10 8M5 10v11h14V10M10 21v-7h4v7"/>',
  cross: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  market: '<path d="M4 10h16l-2 10H6zM8 10l3-6m5 6-3-6M10 14v2m4-2v2"/>',
  port: '<circle cx="12" cy="5" r="2"/><path d="M12 7v14M7 10h10M3 14q1 6 9 7 8-1 9-7M3 14l4 2m14-2-4 2"/>',
  office: '<path d="M5 21V4h10v17M15 10h5v11H3m5-13h4m-4 4h4m-4 4h4"/>',
  plot: '<path d="m2 14 9-5 11 5-9 6zM12 13V4m0 1q-6-3-7-1 1 5 7 5m0-2q4-6 8-4-1 5-8 6"/>',
  envelope: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 6 9 7 9-7M3 18l6-7m12 7-6-7"/>',
  speaker: '<path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
  silent: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m17 7-3 7-7 3 3-7zM10 10l4 4"/>',
  late: '<path d="M12 5v9m0 4v.3" stroke-width="3"/>',
  soon: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  waiting: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
  stale: '<path d="M8 3h8M8 21h8M9 3v4l3 4 3-4V3m-6 18v-4l3-4 3 4v4"/>',
  review: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="m12 12 8-8"/>',
  open: '<circle cx="12" cy="12" r="5" fill="currentColor"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9 7 7m10 10 2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/>',
  list: '<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  moon: '<path d="M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z"/>',
  auto: '<circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 1 0 18z"/>',
  arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
  back: '<path d="M20 12H4m7 7-7-7 7-7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m4 12 5 5 11-11"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
}
export function icon(name) {
  const span = document.createElement('span')
  span.className = 'icon'
  span.ariaHidden = 'true'
  span.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    symbols[name] +
    '</svg>'
  return span
}
export function element(parent, tag, cls = '', text = '') {
  const node = document.createElement(tag)
  node.className = cls
  node.textContent = text
  parent.append(node)
  return node
}
export function button(parent, label, action, cls = '', symbol) {
  const el = element(parent, 'button', cls, label)
  el.type = 'button'
  el.onclick = action
  if (symbol) el.prepend(icon(symbol))
  return el
}
export function signal(parent, item) {
  if (!item) return
  const mark = element(parent, 'span', 'sign ' + item.kind)
  mark.append(icon(item.kind))
  if (item.severity) mark.dataset.severity = item.severity
  mark.title = meanings[item.kind] + ' · ' + item.reason
  return mark
}
export const count = (items) => (items.length === 1 ? '1 pendência' : items.length + ' pendências')
export const describe = (item) => (item ? item.title + ' · ' + item.reason : 'Tudo em dia')

export function territory(root, area, items, explore, locate) {
  const item = items[0]
  const el = element(root, 'section', 'territory paper')
  el.classList.add(area === 'Pessoal' ? 'personal' : 'professional')
  const go = button(el, '', explore, 'region')
  go.dataset.area = area
  const heading = element(go, 'strong', '', area)
  if (item) heading.prepend(signal(go, item))
  element(go, 'small', '', items.length ? count(items) : 'Tudo em dia')
  go.ariaLabel = [area, count(items), describe(item)].join(' · ')
  if (!item || item.kind === 'open') return
  const find = button(el, '', () => locate(address(item.address)), 'find ' + item.kind)
  element(find, 'span', '', item.title)
  element(find, 'small', '', item.reason).append(icon('arrow'))
  find.ariaLabel = 'Localizar ' + describe(item) + ' em ' + address(item.address).name
}

const profiles = new Map([
    ['Saúde', ['cross', '#216a63']],
    ['Família', ['house', '#93462c']],
    ['Compras', ['market', '#875823']],
    ['Salvados', ['port', '#285273']],
    ['Radar', ['review', '#70466c']],
    ['Correspondências', ['envelope', '#366478']],
  ])

export function addressStyle(place) {
  if (place.free) return ['plot', '#476339']
  return profiles.get(place.name) ?? (place.area === 'Pessoal'
    ? ['house', '#8c5237'] : ['office', '#28565c'])
}

function sign(label, place) {
  const [symbol, ink] = addressStyle(place)
  label.style.setProperty('--address-ink', ink)
  const seal = element(label, 'span', 'address-seal')
  seal.append(icon(symbol))
  label.prepend(seal)
}

export function dressRoom(scene, table, place) {
  const [, ink] = addressStyle(place)
  table.style.setProperty('--address-ink', ink)
  table.dataset.items = String(table.querySelectorAll('.object').length)
  scene.dataset.bank = place.area
  const plaque = element(scene.parentElement, 'div', 'room-plaque')
  element(plaque, 'span', 'plaque-name', place.name)
  plaque.ariaHidden = 'true'
  sign(plaque, place)
  if (place.free) {
    const vacant = table.querySelector('.clear')
    if (vacant) vacant.replaceChildren(icon('plot'), 'Terreno disponível')
  }
}

export function building(root, place, items, enter, spot, painted) {
  const { x, y, size, h } = spot
  const el = button(root, '', () => enter(place), 'building' + (place.free ? ' free' : ''))
  el.dataset.place = place.id
  el.classList.toggle('painted', painted)
  el.ariaLabel = [place.name, place.district, count(items), describe(items[0])]
    .filter(Boolean)
    .join(' · ')
  Object.assign(el.style, { left: x + '%', top: y + '%', width: size + '%', height: h + '%' })
  if (place.art) {
    // Arte própria do genérico ou do terreno: o desenho é um filho para não tingir a etiqueta.
    const { sheet, cols, rows, variant, mirrored, heightScale } = place.art
    el.classList.add('generic')
    const art = element(el, 'span', 'art')
    Object.assign(art.style, {
      backgroundImage: 'url(' + sheet + '.png)',
      backgroundSize: cols * 100 + '% ' + rows * 100 + '%',
      backgroundPosition:
        (cols > 1 ? ((variant % cols) * 100) / (cols - 1) : 0) + '% ' + (rows > 1 ? (Math.floor(variant / cols) * 100) / (rows - 1) : 0) + '%',
    })
    if (heightScale !== undefined) {
      art.style.transformOrigin = 'center bottom'
      art.style.transform = `scale(${mirrored ? -1 : 1}, ${heightScale})`
    }
  } else {
    const sheet = place.sprite < 9 ? 'url(houses.png)' : 'url(porto.png)'
    const position = (place.sprite % 3) * 50 + '% ' + Math.floor((place.sprite % 9) / 3) * 50 + '%'
    Object.assign(el.style, { backgroundImage: sheet, backgroundPosition: position })
  }
  const label = element(el, 'span', 'tag paper', place.name)
  if (place.free) {
    label.prepend(icon('plot'))
    element(el, 'span', 'plot-sign').append(icon('plot'))
  }
  if (!place.free) sign(label, place)
  const roofOffset = 1 - (place.art?.heightScale ?? 1)
  if (roofOffset) label.style.top = roofOffset * 100 + '%'
  if (items[0] && items[0].kind !== 'open') label.prepend(signal(el, items[0]))
  const detail = element(el, 'span', 'hint paper')
  element(detail, 'small', '', [place.district, count(items)].filter(Boolean).join(' · '))
  element(detail, 'span', '', describe(items[0]))
  return el
}

export function facade(root, place, items, enter, openTask) {
  const group = element(root, 'div', 'facade')
  alignFacade(group, place)
  const door = button(group, '', () => enter(place), 'door')
  door.dataset.place = place.id
  door.ariaLabel = 'Entrar em ' + place.name + ' · ' + count(items)
  sign(element(door, 'span', 'tag paper', place.name), place)
  if (!items.length) return
  const item = items[0]
  const post = element(group, 'div', 'post')
  const flag = button(
    post,
    '',
    () => {
      post.classList.add('pinned')
      flag.focus({ preventScroll: true })
    },
    'flag ' + item.kind,
  )
  flag.dataset.flag = place.id
  flag.ariaLabel = place.name + ' · ' + describe(item)
  flag.append(icon(item.kind))
  const card = button(post, '', () => openTask(place, item), 'reason paper')
  element(card, 'strong', '', item.title)
  element(card, 'small', item.kind, item.reason)
  element(card, 'span', 'link', 'Abrir na mesa').append(icon('arrow'))
  post.onfocusout = (e) => {
    if (!post.contains(e.relatedTarget)) post.classList.remove('pinned')
  }
}

// Recortes e posições são independentes do estado, do título e da ordem de urgência.
const sprites = [
  [20, 285, '▤'],
  [326, 200, '☏'],
  [530, 325, '▦'],
  [856, 395, '▰'],
]
const slots = {
  invoice: 0,
  cancel: 1,
  renew: 2,
  plans: 3,
  budget: 0,
  architect: 1,
  statement: 0,
  advisor: 1,
  fund: 3,
  book: 0,
  librarian: 1,
  condo: 0,
  exams: 0,
  clinic: 1,
  appointment: 2,
  priorities: 0,
  order: 0,
  store: 1,
  proposal: 0,
  call: 1,
  meeting: 2,
  compare: 3,
  'program-review': 0,
  report: 0,
  pilot: 3,
  agenda: 2,
  feedback: 1,
  process: 0,
  lot: 0,
}
const slotOf = (item) => item.slot ?? slots[item.id]

function folderObject(root, folder, column, openFolder) {
  const obj = button(root, '', () => openFolder(folder.name), 'object folder')
  obj.style.setProperty('--column', column)
  obj.dataset.folder = folder.name
  obj.ariaLabel = ['Pasta ' + folder.name, count(folder.items), describe(folder.top)].join(' · ')
  const binder = element(obj, 'span', 'binder')
  element(binder, 'span', 'sheet')
  const motif = folder.name === 'Aguardando' ? 'waiting' : folder.name === 'Sem tema' ? 'envelope'
    : folder.name === 'Com prazo' ? 'soon' : folder.name === 'Radar' ? 'review' : 'compass'
  binder.dataset.motif = motif
  element(binder, 'span', 'folder-cover').append(icon(motif))
  element(binder, 'span', 'badge', String(folder.items.length))
  const tag = element(obj, 'span', 'tag paper', folder.name)
  if (folder.top.kind !== 'open') tag.prepend(signal(obj, folder.top))
  if (folder.top.kind !== 'open') element(obj, 'span', 'due', folder.top.reason)
  return obj
}

function sprite(obj, slot) {
  const [sx, sw, fallback] = sprites[slot]
  const holder = element(obj, 'span', 'sprite', fallback)
  holder.style.setProperty('--ratio', String(sw / 420))
  const img = element(holder, 'img')
  img.alt = ''
  img.draggable = false
  img.style.width = (1254 / sw) * 100 + '%'
  img.style.left = (-sx / sw) * 100 + '%'
  img.onload = () => holder.classList.add('ready')
  img.src = 'objects.png'
}

function paper(root, item, slot, column, edit, lead) {
  const obj = button(root, '', () => edit(item), 'object slot' + slot)
  if (column) obj.style.setProperty('--column', column)
  obj.dataset.task = item.id
  obj.ariaLabel = describe(item)
  obj.title = item.title
  sprite(obj, slot)
  const seal = element(obj, 'span', 'document-seal')
  seal.append(icon(item.waiting ? 'waiting' : item.review ? 'review' : item.due ? 'soon' : 'envelope'))
  const tag = element(obj, 'span', 'tag paper', item.title)
  if (lead && item.kind !== 'open') tag.prepend(signal(obj, item))
  if (item.kind !== 'open') element(obj, 'span', 'due', item.reason)
}

// Com pastas, os soltos e as pastas dividem a mesa em colunas iguais.
function volumeDesk(root, items, edit, openFolder) {
  const { free, folders } = arrange(items)
  root.classList.add('volume')
  root.style.setProperty('--places', free.length + folders.length)
  let column = 1
  for (const item of free) paper(root, item, 0, column++, edit, item === items[0])
  for (const folder of folders) folderObject(root, folder, column++, openFolder)
}

export function desk(root, items, edit, openFolder = () => {}) {
  root.classList.remove('volume')
  if (!items.length) {
    root.style.setProperty('--places', '1')
    element(root, 'strong', 'clear paper', 'Tudo em dia').prepend(icon('check'))
    return
  }
  if (items.some((item) => item.folder)) return volumeDesk(root, items, edit, openFolder)
  const positions = (items[0].layout || address(items[0].address).legacyIds.map((id) => slots[id]))
    .slice()
    .sort((a, b) => a - b)
  root.style.setProperty('--places', positions.length)
  for (const item of [...items].sort((a, b) => slotOf(a) - slotOf(b))) {
    const slot = slotOf(item)
    paper(root, item, slot, positions.indexOf(slot) + 1, edit, item === items[0])
  }
}
