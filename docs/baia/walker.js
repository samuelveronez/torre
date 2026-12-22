// Personagem andando numa cena (mapa ou rua). A câmera é do atlas; aqui ficam entrada, marcha e desenho.
import { drawPerson } from './personagem.js'
import { advancePhase, facingFrom } from './marcha.js'
import { WIDTH, HEIGHT, move, findPath } from './walk-map.js'

// Medidas e regras do mapa, em pixels da pintura. `far`: um clique além disso vai correndo,
// porque no toque não há Shift.
export const mapStage = {
  width: WIDTH,
  height: HEIGHT,
  person: 32,
  box: 56,
  speed: 95,
  run: 190,
  far: 350,
  move,
  path: findPath,
}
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

export function createWalker({ scene, follow, blocked, stage = mapStage }) {
  // No mapa, começa na calçada ao lado da ponte.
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
      left: ((person.x - stage.box / 2) / stage.width) * 100 + '%',
      top: ((person.y - stage.box * 0.82) / stage.height) * 100 + '%',
      width: (stage.box / stage.width) * 100 + '%',
      height: (stage.box / stage.height) * 100 + '%',
    })
    const scale = (scene.clientWidth / stage.width) * devicePixelRatio
    const size = Math.max(1, Math.round(stage.box * scale))
    if (canvas.width !== size) canvas.width = canvas.height = size
    const c = canvas.getContext('2d')
    c.setTransform(size / stage.box, 0, 0, size / stage.box, 0, 0)
    c.clearRect(0, 0, stage.box, stage.box)
    drawPerson(c, { ...person, x: stage.box / 2, y: stage.box * 0.82, height: stage.person })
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
    const [dx, dy] = blocked() ? [0, 0] : direction((running || (hurry && !held.size) ? stage.run : stage.speed) * dt)
    // O caminho do clique já foi conferido; só o teclado precisa deslizar nas bordas.
    const next = path.length ? { x: person.x + dx, y: person.y + dy } : stage.move(person, dx, dy)
    const moved = Math.hypot(next.x - person.x, next.y - person.y)
    if (dx || dy) person.facing = facingFrom(dx, dy, person.facing)
    if (moved > 0.01) {
      person.x = next.x
      person.y = next.y
      person.phase = advancePhase(person.phase, moved, stage.person)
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
    // Troca de cena: novas medidas e, se informado, novo ponto de partida.
    place(next, spot) {
      stage = next
      if (spot) Object.assign(person, spot)
      path = []
    },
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
      path = stage.path(person, point) ?? []
      let length = 0
      let from = person
      for (const next of path) {
        length += Math.hypot(next.x - from.x, next.y - from.y)
        from = next
      }
      hurry = length > stage.far
    },
    paint() {
      if (active) paint()
    },
  }
}
