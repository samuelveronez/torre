export function placeLots(places, { lots, expansion }) {
  const bySlot = new Map(lots.filter((lot) => lot.slot).map((lot) => [lot.slot, lot]))
  const reserves = places.filter((place) => place.slot && !bySlot.has(place.slot))
  return new Map(places.map((place) => {
    const side = place.area === 'Pessoal' ? 'p' : 'w'
    const slot = place.slot ?? side + place.building
    const lot = bySlot.get(slot)
    if (lot) return [place.id, lot]

    // Endereços adicionais ocupam a área de expansão da ala correspondente.
    const northern = slot.startsWith('norte:')
    const sameBand = reserves.filter((other) =>
      other.area === place.area && other.slot.startsWith('norte:') === northern,
    )
    const index = sameBand.indexOf(place)
    const columns = Math.max(4, Math.ceil(Math.sqrt(sameBand.length * 2)))
    const rows = Math.max(1, Math.ceil(sameBand.length / columns))
    const band = expansion[place.area]
    const w = band.w / (2 * columns)
    const h = band.h / rows
    return [place.id, {
      id: slot,
      x: band.x + (index % columns + (northern ? 0 : columns)) * w,
      y: band.y + Math.floor(index / columns) * h,
      w: w * 0.9,
      h: h * 0.9,
      painted: false,
    }]
  }))
}

// Os dois últimos vértices descrevem a frente dos lotes diagonais, da direita para a esquerda.
function basePoint(lot, anchorRule) {
  if (!lot.outline) return anchorRule
  const [, , right, left] = lot.outline
  return {
    x: left[0] + (right[0] - left[0]) * anchorRule.x,
    y: (left[1] + (right[1] - left[1]) * anchorRule.x) * anchorRule.y,
  }
}

export function lotAnchor(lot, anchorRule) {
  const base = basePoint(lot, anchorRule)
  return { x: lot.x + lot.w * base.x, y: lot.y + lot.h * base.y }
}

export function lotSpot(lot, anchorRule) {
  const { x, y } = lotAnchor(lot, anchorRule)
  const base = basePoint(lot, anchorRule)
  return {
    x: x * 100, y: y * 100, size: lot.w * 100, h: lot.h * 100,
    anchorX: base.x * 100, anchorY: base.y * 100,
  }
}

export function shapeLot(node, outline) {
  const points = outline.map(([x, y]) => (x * 100) + '% ' + (y * 100) + '%')
  node.style.clipPath = 'polygon(' + points.join(', ') + ')'
}

export function traceLot(marker, outline) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('viewBox', '0 0 100 100')
  svg.setAttribute('preserveAspectRatio', 'none')
  const polygon = document.createElementNS(ns, 'polygon')
  polygon.setAttribute('points', outline.map(([x, y]) => (x * 100) + ',' + (y * 100)).join(' '))
  svg.append(polygon)
  marker.prepend(svg)
  marker.classList.add('diagonal')
}
