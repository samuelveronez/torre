// Regras da caminhada, sem desenho. Medidas locais: personagem com 100 de altura.
export const STEP = 34
export const CYCLE = STEP * 2
const LIFT = 7
export const THIGH = 23.5
export const SHIN = 23
// Parado de lado: quadril alto o bastante para as pernas ficarem quase retas.
export const REST = { hip: -49.9, ankle: -3.5, spread: 2 }

// Avança o ciclo pela distância andada, para o pé de apoio não escorregar.
export function advancePhase(phase, moved, height) {
  const cycle = (CYCLE * height) / 100
  return (phase + moved / cycle) % 1
}

// Meio ciclo com o pé apoiado (vai para trás) e meio no ar (volta para a frente).
export function footAt(phase) {
  const p = ((phase % 1) + 1) % 1
  if (p < 0.5) {
    return { x: STEP / 2 - STEP * (p / 0.5), lift: 0 }
  }
  const t = (p - 0.5) / 0.5
  const eased = t * t * (3 - 2 * t)
  return { x: -STEP / 2 + STEP * eased, lift: Math.sin(Math.PI * t) * LIFT }
}

// Joelho a partir do quadril e do tornozelo. Dobra para a frente (+x).
export function knee(hip, ankle, thigh, shin) {
  const dx = ankle.x - hip.x
  const dy = ankle.y - hip.y
  const reach = Math.min(Math.hypot(dx, dy), thigh + shin - 0.001)
  const along = (thigh * thigh - shin * shin + reach * reach) / (2 * reach)
  const aside = Math.sqrt(Math.max(0, thigh * thigh - along * along))
  const angle = Math.atan2(dy, dx)
  return {
    x: hip.x + along * Math.cos(angle) + aside * Math.sin(angle),
    y: hip.y + along * Math.sin(angle) - aside * Math.cos(angle),
  }
}

// Direção do desenho. A folga de 1,25 evita que a diagonal fique piscando.
export function facingFrom(dx, dy, current) {
  const across = Math.abs(dx)
  const along = Math.abs(dy)
  const side = dx > 0 ? 'right' : 'left'
  const depth = dy > 0 ? 'down' : 'up'
  if (across > along * 1.25) return side
  if (along > across * 1.25) return depth
  if (current === 'left' || current === 'right') return side
  return depth
}
