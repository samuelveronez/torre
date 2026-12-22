// Personagem andando pelas ruas do mapa. A câmera é do atlas; aqui ficam entrada, marcha e desenho.
import { drawPerson } from './personagem.js'
import { advancePhase, facingFrom } from './marcha.js'
import { WIDTH, HEIGHT, move, findPath } from './walk-map.js'

const PERSON = 32
const BOX = 56
const SPEED = 95
const RUN = 190
// Um clique distante vai correndo: no toque não há Shift.
const FAR = 350
const keys = {
  arrowup: [0, -1],
  arrowdown: [0, 1],
  arrowleft: [-1, 0],
  arrowright: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
}

export function createWalker({ scene, follow, blocked }) {
  // Começa na calçada ao lado da ponte.
  const person = { x: 1210, y: 769, facing: 'down', phase: 0, gait: 0 }
  const held = new Set()
  const canvas = document.createElement('canvas')
  canvas.className = 'walker'
  canvas.setAttribute('aria-hidden', 'true')
  let path = []
  let active = false
  let running = false
  let hurry = false
  let frame
  let before

  function paint() {
    if (canvas.parentNode !== scene) scene.append(canvas)
    Object.assign(canvas.style, {
      left: ((person.x - BOX / 2) / WIDTH) * 100 + '%',
      top: ((person.y - BOX * 0.82) / HEIGHT) * 100 + '%',
      width: (BOX / WIDTH) * 100 + '%',
      height: (BOX / HEIGHT) * 100 + '%',
    })
    const scale = (scene.clientWidth / WIDTH) * devicePixelRatio
    const size = Math.max(1, Math.round(BOX * scale))
    if (canvas.width !== size) canvas.width = canvas.height = size
    const c = canvas.getContext('2d')
    c.setTransform(size / BOX, 0, 0, size / BOX, 0, 0)
    c.clearRect(0, 0, BOX, BOX)
    drawPerson(c, { ...person, x: BOX / 2, y: BOX * 0.82, height: PERSON })
  }

  function direction(reach) {
    if (held.size) {
      path = []
      let x = 0
      let y = 0
      for (const key of held) {
        x += keys[key][0]
        y += keys[key][1]
      }
      const length = Math.hypot(x, y)
      return length ? [(x / length) * reach, (y / length) * reach] : [0, 0]
    }
    while (path.length) {
      const dx = path[0].x - person.x
      const dy = path[0].y - person.y
      const gap = Math.hypot(dx, dy)
      if (gap < 1) {
        path.shift()
        continue
      }
      const step = Math.min(reach, gap)
      return [(dx / gap) * step, (dy / gap) * step]
    }
    return [0, 0]
  }

  function tick(now) {
    const dt = Math.min(now - before, 50) / 1000
    before = now
    const [dx, dy] = blocked() ? [0, 0] : direction((running || (hurry && !held.size) ? RUN : SPEED) * dt)
    // O caminho do clique já foi conferido; só o teclado precisa deslizar nas bordas.
    const next = path.length ? { x: person.x + dx, y: person.y + dy } : move(person, dx, dy)
    const moved = Math.hypot(next.x - person.x, next.y - person.y)
    if (dx || dy) person.facing = facingFrom(dx, dy, person.facing)
    if (moved > 0.01) {
      person.x = next.x
      person.y = next.y
      person.phase = advancePhase(person.phase, moved, PERSON)
    } else path = []
    person.gait = Math.max(0, Math.min(1, person.gait + (moved > 0.01 ? dt : -dt) * 8))
    paint()
    if (moved > 0.01) follow(person, dt)
    frame = requestAnimationFrame(tick)
  }

  function release() {
    held.clear()
    running = false
  }
  window.addEventListener('keyup', (e) => {
    held.delete(e.key.toLowerCase())
    if (e.key === 'Shift') running = false
  })
  window.addEventListener('blur', release)

  return {
    person,
    get active() {
      return active
    },
    start() {
      if (active) return
      active = true
      before = performance.now()
      paint()
      frame = requestAnimationFrame(tick)
    },
    leave() {
      active = false
      cancelAnimationFrame(frame)
      release()
      path = []
      person.gait = 0
      canvas.remove()
    },
    // Devolve true quando a tecla é de caminhada.
    press(e) {
      if (!active) return false
      if (e.key === 'Shift') running = true
      const key = e.key.toLowerCase()
      if (!keys[key]) return false
      e.preventDefault()
      running = e.shiftKey
      held.add(key)
      return true
    },
    goTo(point) {
      path = findPath(person, point) ?? []
      let length = 0
      let from = person
      for (const next of path) {
        length += Math.hypot(next.x - from.x, next.y - from.y)
        from = next
      }
      hurry = length > FAR
    },
    paint() {
      if (active) paint()
    },
  }
}
