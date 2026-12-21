// Geografia dinâmica da Baía. Função pura: dado quem precisa de endereço, devolve a posição
// de cada lote e quanto o mapa cresce. Os dois bairros podem ganhar quadras ao norte.
// As medidas são pixels da aquarela original (1774 × 887).
export const points = [
  [14, 34.6, 8.25],
  [25, 35, 7.7],
  [34, 37, 9],
  [5, 37, 8],
  [7, 68, 8],
  [36, 68, 5.4],
  [15, 68, 7.2],
  [23.5, 68, 6],
  [30, 68, 6.7],
  [64, 39, 12],
  [78, 39, 11],
  [92, 39, 11],
  [64, 68, 11],
  [78, 68, 11],
  [92, 68, 11],
]

export const WIDTH = 1774
export const HEIGHT = 887
// Moldura ilustrada. Lotes e trajetos continuam em coordenadas da pintura original.
export const NORTH = 148
export const NORTH_ROW = 360
export const NORTH_ART_SCALE = 120
export const SOUTH = 295
export const BRIDGE = 887
// A avenida profissional se repete de rua em rua. Cada faixa acrescentada copia o trecho entre
// duas ruas e entra antes do último quarteirão.
const EAST_CUT = 1503
export const EAST_TILE = 235
export const EAST_SLICE = 1268
// O lado Pessoal cresce espelhando a borda oeste, em faixas alternadas, sem incluir a fonte da praça:
// as emendas caem na calçada da borda e no meio do quarteirão, onde a pintura é contínua.
export const WEST_TILE = 240
const SPRITE_ASPECT = 1.77
const BASE_PERSONAL = 9
const BASE_COLUMNS = 3

export const emptyWorld = { west: 0, east: 0, north: NORTH, south: SOUTH }
let current = emptyWorld
export const setWorld = (world) => {
  current = {
    west: world.west | 0,
    east: world.east | 0,
    north: Math.max(NORTH, world.north ?? NORTH),
    south: Math.max(SOUTH, world.south ?? SOUTH),
  }
}
export const getWorld = () => current

export const worldWidth = (w = current) => WIDTH + w.west * WEST_TILE + w.east * EAST_TILE
export const worldHeight = (w = current) => (w.north ?? NORTH) + HEIGHT + (w.south ?? SOUTH)
export const worldRatio = (w = current) => worldWidth(w) / worldHeight(w)
export const fromBaseY = (fraction, w = current) => ((w.north ?? NORTH) + fraction * HEIGHT) / worldHeight(w)
export const toBaseY = (fraction, w = current) => (fraction * worldHeight(w) - (w.north ?? NORTH)) / HEIGHT
const shiftX = (x, w) => x + w.west * WEST_TILE + (x > EAST_CUT ? w.east * EAST_TILE : 0)
// Posição horizontal (0 a 1) no mundo para um ponto da aquarela original.
export const fromBase = (x, w = current) => shiftX(x, w) / worldWidth(w)
// Ponto da aquarela original para uma posição do mundo; dentro das faixas novas, a borda da rua.
export function toBase(fraction, w = current) {
  let x = fraction * worldWidth(w) - w.west * WEST_TILE
  if (x > EAST_CUT + w.east * EAST_TILE) return x - w.east * EAST_TILE
  return Math.min(x, EAST_CUT)
}

const spotAt = (px, y, size, w) => ({
  x: (px / worldWidth(w)) * 100,
  y,
  size: ((size * WIDTH) / 100 / worldWidth(w)) * 100,
  h: size * SPRITE_ASPECT,
})
export function baseSpot(building, w = emptyWorld) {
  const [x, y, size] = points[building]
  return spotAt(shiftX((x * WIDTH) / 100, w), y, size, w)
}

// Lotes do lado Pessoal: a praça da fonte é o centro do bairro. Os quatro primeiros ficam nos quarteirões
// em volta dela; os seguintes se afastam, e depois vêm faixas novas a oeste.
const FOUNTAIN = 19.1
const aroundFountain = [...points.keys()]
  .slice(0, BASE_PERSONAL)
  .sort((a, b) => Math.abs(points[a][0] - FOUNTAIN) - Math.abs(points[b][0] - FOUNTAIN) || points[a][1] - points[b][1])
function personalSlot(i, w) {
  if (i < BASE_PERSONAL) {
    const b = aroundFountain[i]
    return { px: shiftX((points[b][0] * WIDTH) / 100, w), y: points[b][1], key: 'p' + b }
  }
  const n = i - BASE_PERSONAL
  const tile = Math.floor(n / 2)
  const row = n % 2
  return { px: (w.west - 1 - tile) * WEST_TILE + WEST_TILE / 2, y: row ? 68 : 35, key: 'pw' + tile + row }
}

// Lotes do lado Profissional: coluna a coluna, de cima para baixo, da ponte para o leste.
function professionalSlot(i, w) {
  const column = Math.floor(i / 2)
  const row = i % 2
  const b = 9 + row * BASE_COLUMNS + Math.min(column, BASE_COLUMNS - 1)
  const extra = Math.max(0, column - BASE_COLUMNS + 1)
  // A última coluna da pintura se desloca na emenda. Os lotes ficam ancorados à ponte.
  const px = (points[b][0] * WIDTH) / 100 + w.west * WEST_TILE + extra * EAST_TILE
  const key = extra ? `we${extra}${row}` : 'w' + b
  return { px, y: points[b][1], key }
}

// Centros medidos na arte das quadras. A altura usa a pintura original como referência.
const northernCenters = { Pessoal: [0.092, 0.235, 0.375], Profissional: [0.622, 0.768, 0.91] }
const northCapacity = 3
function northSlot(index, world, area) {
  const row = Math.floor(index / northCapacity)
  const column = index % northCapacity
  return {
    px: world.west * WEST_TILE + northernCenters[area][column] * WIDTH,
    y: ((-NORTH - (row + 0.25) * NORTH_ROW) / HEIGHT) * 100,
    key: `norte:${area}:${index}`,
  }
}

// Cada rua pintada tem três portas com um prédio próprio. Esta tabela diz onde cada desenho mora.
const homes = {
  6: [0, 0], 7: [0, 1], 8: [0, 2],
  0: [1, 0], 1: [1, 1], 2: [1, 2],
  3: [2, 0], 4: [2, 1], 5: [2, 2],
  9: [3, 0], 10: [3, 1], 11: [3, 2],
  12: [4, 0], 13: [4, 1], 14: [4, 2],
}
// Nomes dos 15 desenhos, usados no arquivo de configurações.
export const spriteNames = {
  biblioteca: 0,
  residencias: 1,
  saude: 2,
  farol: 3,
  comercio: 4,
  escritorios: 5,
  'casa-da-orla': 6,
  investimentos: 7,
  assinaturas: 8,
  onda: 9,
  'art-deco': 10,
  inovacao: 11,
  patio: 12,
  vidro: 13,
  galpao: 14,
}
// Desenhos guardados pelo dono para uso futuro: Inovação (11) e Investimentos (7).
export const reserved = [7, 11]
// Desenhos genéricos: do lado Profissional, o escritório de vidro (Workflow) e o prédio branco (Escritórios).
// Do lado Pessoal, os que sobram depois das reservas e do prédio de Escritórios.
export const generic = { Pessoal: [6, 8, 0, 1, 2, 3, 4], Profissional: [13, 5] }
const fallbackLook = { Pessoal: 6, Profissional: 5 }
const streetBase = { Pessoal: 100, Profissional: 200 }
const tones = 6
const hash = (text) => [...text].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 7)
// O prédio branco é pequeno na folha; do lado Profissional ele precisa de mais largura.
const sizeFor = (sprite, area) => (sprite === 5 && area === 'Profissional' ? 9 : points[sprite][2])
// Folhas de arte dos genéricos (3 × 3 e 3 × 1). Nos escritórios a linha é a altura e a coluna é o estilo:
// o skyline cresce onde a demanda cresce. As casas e os terrenos variam pelo id, sem repetir vizinho.
const rowFor = (weight = 0) => (weight > 14 ? 2 : weight > 7 ? 1 : 0)
const tallOfficeScales = [1, 0.94, 0.88]
function officeArt(id, weight) {
  const row = rowFor(weight)
  const style = hash(id)
  const art = { sheet: 'escritorios', cols: 3, rows: 3, variant: row * 3 + (style % 3) }
  if (row === 2) {
    // Use dígitos diferentes do hash para variar prédios que compartilham o mesmo desenho.
    art.mirrored = Math.floor(style / 3) % 2 === 1
    art.heightScale = tallOfficeScales[Math.floor(style / 6) % tallOfficeScales.length]
  }
  return art
}
const houseArt = (id) => ({ sheet: 'casas', cols: 3, rows: 3, variant: hash(id) % 9 })
const lotArt = (n) => ({ sheet: 'terrenos', cols: 3, rows: 1, variant: n % 3 })
const ART_SIZE = { escritorios: 11, casas: 8.5, terrenos: 9 }

// Sempre sobra pelo menos um lote livre por lado, completando a rua de três portas.
export const reserveFor = (used) => (3 - (used % 3)) % 3 || 1

function restoreSlots(previous, pending) {
  const slots = previous.map((saved) => {
    const entry = saved && pending.get(saved.id)
    if (entry) pending.delete(entry.id)
    return entry || null
  })
  while (slots.length && !slots.at(-1)) slots.pop()
  return slots
}

function assignSlots(entries, previous, previousNorth, baseCapacity) {
  const pending = new Map(entries.map((entry) => [entry.id, entry]))
  const lateral = restoreSlots(previous ?? [], pending)
  const north = restoreSlots(previousNorth ?? [], pending)
  let nextLateral = 0
  let nextNorth = 0
  for (const entry of pending.values()) {
    while (lateral[nextLateral]) nextLateral += 1
    while (north[nextNorth]) nextNorth += 1
    const lateralCapacity = baseCapacity + Math.floor(nextNorth / northCapacity) * 2
    // Após preencher a base, abre uma quadra ao norte e depois mais dois lotes laterais.
    // Sem um mapa salvo, o primeiro retrato mantém a distribuição lateral de origem.
    if (!previous || nextLateral < lateral.length || nextLateral < lateralCapacity) {
      lateral[nextLateral] = entry
    } else {
      north[nextNorth] = entry
    }
  }
  return { lateral, north }
}

export function plan(entries, options = {}) {
  const pools = options.generic || generic
  const sides = { Pessoal: [], Profissional: [] }
  const northern = { Pessoal: [], Profissional: [] }
  const positions = {}
  const northernPositions = {}
  const saveSlots = (slots) => slots.map((entry) => entry && { id: entry.id, theme: entry.theme ?? null })
  for (const entry of entries) sides[entry.area].push(entry)
  for (const area of Object.keys(sides)) {
    const baseCapacity = area === 'Pessoal' ? BASE_PERSONAL : BASE_COLUMNS * 2
    const { lateral, north } = assignSlots(sides[area], options.positions?.[area], options.positions?.Norte?.[area], baseCapacity)
    positions[area] = saveSlots(lateral)
    northernPositions[area] = saveSlots(north)
    const used = lateral.filter(Boolean).length
    const size = Math.max(lateral.length, used + reserveFor(used))
    sides[area] = Array.from({ length: size }, (_, index) =>
      lateral[index] || { id: 'livre:' + area + ':' + (index + 1), area, free: true },
    )
    northern[area] = north
  }
  const world = {
    west: Math.max(0, Math.ceil((sides.Pessoal.length - BASE_PERSONAL) / 2)),
    east: Math.max(0, Math.ceil(sides.Profissional.length / 2) - BASE_COLUMNS),
  }
  const northRows = Math.ceil(Math.max(northern.Pessoal.length, northern.Profissional.length) / northCapacity)
  if (northRows) {
    world.north = NORTH + northRows * NORTH_ROW
    positions.Norte = northernPositions
  }
  const places = []
  for (const area of ['Pessoal', 'Profissional']) {
    const slotOf = area === 'Pessoal' ? personalSlot : professionalSlot
    const taken = new Set(sides[area].filter((e) => e.sprite != null).map((e) => e.sprite))
    // Desenhos de marca não entram no rodízio dos genéricos do mesmo lado.
    const free = pools[area].filter((sprite) => !taken.has(sprite))
    const pool = free.length ? free : pools[area]
    let next = 0
    let overflow = 0
    let lots = 0
    function addPlace(entry, slot, northIndex = null) {
      const landmark = entry.sprite != null
      const sprite = landmark ? entry.sprite : pool[next++ % pool.length]
      // O primeiro uso de um desenho fica na sua rua pintada; repetições e genéricos formam ruas próprias.
      const native = landmark || (northIndex === null && area === 'Pessoal' && !taken.has(sprite))
      taken.add(sprite)
      let look, door, street
      if (northIndex !== null) {
        look = fallbackLook[area]
        door = northIndex % northCapacity
        street = `norte:${area}:${Math.floor(northIndex / northCapacity)}`
      } else if (native) {
        ;[look, door] = homes[sprite]
        street = look
      } else {
        look = fallbackLook[area]
        door = overflow % 3
        street = streetBase[area] + Math.floor(overflow / 3)
        overflow += 1
      }
      const isGeneric = area === 'Profissional' && !landmark
      let art = null
      if (entry.free) art = lotArt(lots++)
      else if (isGeneric) art = officeArt(entry.id, entry.weight)
      else if (!native) art = houseArt(entry.id)
      const spot = spotAt(slot.px, slot.y, art ? ART_SIZE[art.sheet] : sizeFor(sprite, area), world)
      places.push({
        ...entry,
        sprite,
        building: sprite,
        room: sprite % 16,
        spot,
        slot: slot.key,
        door,
        street,
        look,
        landmark,
        art,
        ...(isGeneric ? { tone: hash(entry.id) % tones } : {}),
      })
    }
    sides[area].forEach((entry, i) => addPlace(entry, slotOf(i, world)))
    for (let i = 0; i < northRows * northCapacity; i += 1) {
      const entry = northern[area][i] || { id: `livre:norte:${area}:${i}`, area, free: true }
      addPlace(entry, northSlot(i, world, area), i)
    }
  }
  return { world, places, positions }
}


// A moldura ilustrada não participa da persistência nem da escala da câmera.
export function cityMargins(visibleWidth, world = current) {
  const gap = Math.max(0, (visibleWidth - worldWidth(world)) / 2)
  return {
    west: Math.ceil(gap / WEST_TILE),
    east: Math.ceil(gap / EAST_TILE),
  }
}

export function vacantPlots(world, margins, places) {
  const plots = []
  const width = worldWidth(world)
  const occupied = new Set(places.map((p) => p.slot))
  function reserve(slot, size) {
    if (occupied.has(slot.key)) return
    const spot = spotAt(slot.px, slot.y, size, world)
    // A demonstração original tem coordenadas, mas não tem chaves de lote.
    if (places.some((p) => !p.slot && Math.abs(p.spot.x - spot.x) * width < 100 && Math.abs(p.spot.y - spot.y) < 6)) return
    plots.push({ key: slot.key, spot, variant: hash(slot.key) % 3 })
  }
  const rows = Math.round((world.north - NORTH) / NORTH_ROW)
  for (const area of ['Pessoal', 'Profissional']) {
    const west = area === 'Pessoal'
    const columns = west ? world.west + margins.west : world.east + margins.east
    const base = west ? BASE_PERSONAL : BASE_COLUMNS * 2
    const slotAt = west ? personalSlot : professionalSlot
    for (let i = 0; i < base + columns * 2; i += 1) {
      const size = west && i < base ? Math.min(7, points[aroundFountain[i]][2]) : ART_SIZE.terrenos
      reserve(slotAt(i, world), size)
    }
    for (let row = 0; row < rows; row += 1) {
      const { y } = northSlot(row * northCapacity, world, area)
      const origin = world.west * WEST_TILE
      for (let col = 0; col < columns; col += 1) {
        const px = origin + (west ? -(col + 0.5) * WEST_TILE : WIDTH + (col + 0.5) * EAST_TILE)
        reserve({ px, y, key: `reserva:${area}:${row}:${col}` }, ART_SIZE.terrenos)
      }
    }
  }
  return plots
}
