// Onde dá para andar no mapa. Funções puras, em pixels da pintura baia-21x9.png (2986 × 1280).
export const WIDTH = 2986
export const HEIGHT = 1280
export const CELL = 8

// Cada rua é uma linha quebrada com meia largura.
const street = (half, ...points) => ({ half, points })

export const streets = [
  // Avenida central (calçadas e pista) e ponte.
  street(28, [712, 745], [1240, 745]),
  street(13, [1230, 743], [1445, 743]),
  street(28, [1440, 745], [2305, 745]),
  // Quarteirões do meio e orla central.
  street(10, [742, 581], [1265, 581]),
  street(10, [1450, 581], [2305, 581]),
  street(17, [742, 900], [1262, 900]),
  street(17, [1445, 903], [2305, 898]),
  // Transversais do meio.
  street(17, [775, 581], [775, 900]),
  street(17, [986, 581], [986, 900]),
  street(10, [1238, 581], [1252, 700], [1240, 745], [1238, 850], [1252, 900]),
  street(10, [1440, 581], [1445, 745], [1462, 903]),
  street(14, [1627, 581], [1627, 903]),
  street(14, [1789, 581], [1789, 903]),
  street(14, [1950, 581], [1950, 903]),
  street(14, [2112, 581], [2112, 903]),
  // Praça da fonte.
  street(14, [985, 678], [1038, 702], [1057, 744], [1038, 786], [985, 808], [932, 786], [913, 744], [932, 702], [985, 678]),
  // Avenida oeste e avenida leste.
  street(16, [712, 341], [712, 575], [712, 870], [742, 900]),
  street(20, [2343, 174], [2343, 880], [2308, 898]),
  // Quadras do norte, margem pessoal.
  street(10, [712, 174], [1275, 174]),
  street(18, [712, 341], [1262, 341]),
  street(10, [730, 174], [730, 341]),
  street(14, [952, 174], [952, 341]),
  street(14, [1124, 174], [1124, 341]),
  // Quadras do norte, margem profissional.
  street(10, [1428, 174], [2343, 174]),
  street(18, [1435, 341], [2343, 341]),
  street(14, [1605, 174], [1605, 341]),
  street(14, [1778, 174], [1778, 341]),
  street(14, [1975, 174], [1975, 341]),
  // Cidade antiga: liga a avenida oeste às quadras do norte.
  street(11, [712, 341], [590, 346], [470, 418], [398, 462]),
  street(11, [398, 462], [455, 520], [520, 547], [590, 570], [712, 575]),
  // Acessos a lotes fora da grade central.
  street(11, [712, 745], [555, 745], [470, 795], [320, 865], [170, 920]),
  street(11, [398, 462], [335, 495], [268, 535], [210, 562]),
  street(16, [2343, 341], [2720, 341]),
  // Orla das pontas.
  street(13, [742, 900], [603, 911], [522, 916], [383, 986], [232, 1050], [116, 1114], [14, 1172]),
  street(13, [2305, 898], [2413, 916], [2529, 963], [2668, 1032], [2807, 1102], [2972, 1188]),
]

export const blocks = [{ x: 985, y: 743, rx: 48, ry: 44 }]

function distance(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

export function isWalkable(x, y) {
  if (blocks.some((b) => Math.hypot((x - b.x) / b.rx, (y - b.y) / b.ry) < 1)) return false
  return streets.some(({ half, points }) =>
    points.some((point, i) => i && distance(x, y, points[i - 1], point) <= half),
  )
}

// Ao encostar numa borda, desliza tentando direções próximas da pedida.
const SLIDES = [0, 0.45, -0.45, 0.9, -0.9, 1.3, -1.3]

export function move(from, dx, dy) {
  const length = Math.hypot(dx, dy)
  if (!length) return from
  const heading = Math.atan2(dy, dx)
  for (const turn of SLIDES) {
    const reach = length * Math.cos(turn)
    const x = from.x + Math.cos(heading + turn) * reach
    const y = from.y + Math.sin(heading + turn) * reach
    if (isWalkable(x, y)) return { x, y }
  }
  return from
}

const columns = Math.ceil(WIDTH / CELL)
const rows = Math.ceil(HEIGHT / CELL)
const center = (index) => ({
  x: (index % columns) * CELL + CELL / 2,
  y: Math.floor(index / columns) * CELL + CELL / 2,
})
let grid

function cells() {
  if (grid) return grid
  grid = new Uint8Array(columns * rows)
  for (let i = 0; i < grid.length; i++) {
    const { x, y } = center(i)
    grid[i] = isWalkable(x, y) ? 1 : 0
  }
  return grid
}

// Célula livre mais próxima de um ponto, até o alcance dado.
export function nearestCell(x, y, reach = 60) {
  const open = cells()
  let best = -1
  let bestDistance = reach
  const span = Math.ceil(reach / CELL)
  const column = Math.floor(x / CELL)
  const row = Math.floor(y / CELL)
  for (let r = Math.max(0, row - span); r <= Math.min(rows - 1, row + span); r++) {
    for (let c = Math.max(0, column - span); c <= Math.min(columns - 1, column + span); c++) {
      const index = r * columns + c
      if (!open[index]) continue
      const spot = center(index)
      const gap = Math.hypot(spot.x - x, spot.y - y)
      if (gap <= bestDistance) {
        best = index
        bestDistance = gap
      }
    }
  }
  return best
}

// Ponto da calçada em frente a um lote, ou null se não houver rua por perto.
export function doorNear(x, y, reach = 90) {
  const index = nearestCell(x, y, reach)
  return index < 0 ? null : center(index)
}

// Entre as portas ao alcance, a mais próxima de quem anda.
export function reachedDoor(doors, at, range = 34) {
  let best = null
  let bestGap = range
  for (const door of doors) {
    const gap = Math.hypot(door.x - at.x, door.y - at.y)
    if (gap <= bestGap) {
      best = door
      bestGap = gap
    }
  }
  return best
}

function push(heap, item) {
  heap.push(item)
  let i = heap.length - 1
  while (i) {
    const parent = (i - 1) >> 1
    if (heap[parent][0] <= item[0]) break
    heap[i] = heap[parent]
    i = parent
  }
  heap[i] = item
}

function pop(heap) {
  const top = heap[0]
  const last = heap.pop()
  if (!heap.length) return top
  let i = 0
  while (2 * i + 1 < heap.length) {
    let child = 2 * i + 1
    if (child + 1 < heap.length && heap[child + 1][0] < heap[child][0]) child++
    if (heap[child][0] >= last[0]) break
    heap[i] = heap[child]
    i = child
  }
  heap[i] = last
  return top
}

function search(start, goal) {
  const open = cells()
  const cost = new Float64Array(open.length).fill(Infinity)
  const previous = new Int32Array(open.length).fill(-1)
  const target = center(goal)
  const heap = [[0, start]]
  cost[start] = 0
  while (heap.length) {
    const [, index] = pop(heap)
    if (index === goal) {
      const path = []
      for (let i = goal; i !== start; i = previous[i]) path.unshift(center(i))
      return path
    }
    const column = index % columns
    const row = Math.floor(index / columns)
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue
        const c = column + dc
        const r = row + dr
        if (c < 0 || r < 0 || c >= columns || r >= rows) continue
        const next = r * columns + c
        if (!open[next]) continue
        const total = cost[index] + (dr && dc ? Math.SQRT2 : 1)
        if (total >= cost[next]) continue
        cost[next] = total
        previous[next] = index
        const spot = center(next)
        push(heap, [total + Math.hypot(spot.x - target.x, spot.y - target.y) / CELL, next])
      }
    }
  }
  return null
}

function clear(a, b) {
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4)
  for (let i = 1; i <= steps; i++) {
    if (!isWalkable(a.x + ((b.x - a.x) * i) / steps, a.y + ((b.y - a.y) * i) / steps)) return false
  }
  return true
}

// Caminho até um clique: lista de pontos retos, ou null se não houver rua perto.
export function findPath(from, to) {
  const start = nearestCell(from.x, from.y, 24)
  const goal = nearestCell(to.x, to.y)
  if (start < 0 || goal < 0) return null
  const path = search(start, goal)
  if (!path) return null
  const points = [from, ...path]
  const short = []
  let anchor = 0
  while (anchor < points.length - 1) {
    let next = points.length - 1
    while (next > anchor + 1 && !clear(points[anchor], points[next])) next--
    short.push(points[next])
    anchor = next
  }
  return short
}
