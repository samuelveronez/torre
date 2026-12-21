export const positionsKey = 'baia.posicoes.v1'

export function loadPositions(storage) {
  try {
    const saved = JSON.parse(storage.getItem(positionsKey))
    if (!Array.isArray(saved?.Pessoal) || !Array.isArray(saved.Profissional)) return null

    const seen = new Set()
    const readSide = (slots) => slots.map((slot) => {
      if (typeof slot?.id !== 'string' || !slot.id || seen.has(slot.id)) return null
      if (slot.theme !== null && (typeof slot.theme !== 'string' || !slot.theme)) return null
      seen.add(slot.id)
      return { id: slot.id, theme: slot.theme }
    })
    const positions = { Pessoal: readSide(saved.Pessoal), Profissional: readSide(saved.Profissional) }
    if (Array.isArray(saved.Norte?.Pessoal) && Array.isArray(saved.Norte.Profissional)) {
      positions.Norte = { Pessoal: readSide(saved.Norte.Pessoal), Profissional: readSide(saved.Norte.Profissional) }
    }
    return positions
  } catch {
    return null
  }
}

export function savePositions(storage, positions) {
  try {
    const value = JSON.stringify(positions)
    if (storage.getItem(positionsKey) !== value) storage.setItem(positionsKey, value)
    return true
  } catch {
    return false
  }
}
