// Posições medidas nas pinturas de rua. Os recortes do mapa nunca são fachadas.
const streets = [
  { image: 'street.png', ratio: 2, entrances: [0.128, 0.47, 0.857] },
  { image: 'avenidas.png', ratio: 4, entrances: [0.188, 0.509, 0.825], half: 'top' },
  { image: 'avenidas.png', ratio: 4, entrances: [0.195, 0.505, 0.813], half: 'bottom' },
  {
    image: 'civic.png',
    ratio: 3,
    entrances: [420 / 2172, 1086 / 2172, 1744 / 2172],
    signs: [0.484, 0.4, 0.475],
    flags: [0.592, 0.586, 0.59],
    offsets: [139, 81, 98],
  },
  {
    image: 'quay.png',
    ratio: 3,
    entrances: [366 / 2172, 1086 / 2172, 1777 / 2172],
    signs: [0.438, 0.412, 0.352],
    flags: [0.574, 0.552, 0.543],
    offsets: [65, 104, 103],
  },
  {
    image: 'avenida-escritorios.jpg',
    ratio: 3,
    entrances: [0.18, 0.498, 0.82],
    signs: [0.6, 0.595, 0.52],
    flags: [0.69, 0.69, 0.69],
    offsets: [120, 120, 120],
  },
  {
    image: 'avenida-casas.jpg',
    ratio: 2000 / 857,
    entrances: [0.167, 0.5, 0.835],
    signs: [0.56, 0.575, 0.56],
    flags: [0.65, 0.65, 0.65],
    offsets: [120, 120, 120],
  },
]
export const streetFor = (place) => streets[place.look]
export const doorX = (place) => streetFor(place).entrances[place.door]
export const streetView = (place) => ({
  x: doorX(place),
  y: 0.5,
  zoom: 1,
  ratio: streetFor(place).ratio,
})

export function alignFacade(group, place) {
  const plan = streetFor(place)
  group.style.left = doorX(place) * 100 + '%'
  if (!plan.signs) return
  const column = place.door
  const sign = plan.signs[column]
  const height = 0.755 - sign
  group.style.height = height * 100 + '%'
  group.style.setProperty('--flag-y', ((plan.flags[column] - sign) / height) * 100 + '%')
  group.style.setProperty('--flag-x', (plan.offsets[column] / (2172 * 0.24)) * 100 + '%')
}
