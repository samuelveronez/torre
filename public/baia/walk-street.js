// Calçada de cada pintura de rua, na ordem de `look`. Frações da altura do desenho:
// top e bottom limitam os pés; person é a altura do personagem.
export const sidewalks = [
  { top: 0.718, bottom: 0.795, person: 0.11 },
  { top: 0.852, bottom: 0.9, person: 0.2 },
  { top: 0.8, bottom: 0.875, person: 0.19 },
  { top: 0.74, bottom: 0.828, person: 0.115 },
  { top: 0.755, bottom: 0.838, person: 0.12 },
  { top: 0.772, bottom: 0.845, person: 0.095 },
  { top: 0.765, bottom: 0.828, person: 0.11 },
]

// Na rua o mundo tem 1000 de altura e ratio × 1000 de largura.
export const UNIT = 1000
const MARGIN = 40
const DOOR_RANGE = 110
const clamp = (v, a, b) => Math.max(a, Math.min(v, b))

export function streetStage(look, ratio) {
  const walk = sidewalks[look]
  const width = ratio * UNIT
  const person = walk.person * UNIT
  const inside = (point) => ({
    x: clamp(point.x, MARGIN, width - MARGIN),
    y: clamp(point.y, walk.top * UNIT, walk.bottom * UNIT),
  })
  return {
    width,
    height: UNIT,
    person,
    box: person * 1.75,
    speed: person * 2.4,
    run: person * 4.6,
    far: width / 4,
    middle: ((walk.top + walk.bottom) / 2) * UNIT,
    move: (from, dx, dy) => inside({ x: from.x + dx, y: from.y + dy }),
    path: (from, to) => [inside(to)],
  }
}

// A porta ao alcance de quem anda: índice em `entrances`, ou -1.
export function doorAt(entrances, width, x) {
  return entrances.findIndex((entrance) => Math.abs(entrance * width - x) <= DOOR_RANGE)
}
