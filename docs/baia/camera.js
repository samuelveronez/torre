export const clamp = (v, min, max) => Math.max(min, Math.min(v, max))
export const reduce = matchMedia('(prefers-reduced-motion: reduce)')
export const coverScale = (vw, vh, worldWidth, worldHeight) => Math.max(vw / worldWidth, vh / worldHeight)

export function coverFrame(vw, vh, worldWidth, worldHeight, view) {
  const scale = coverScale(vw, vh, worldWidth, worldHeight) * view.zoom
  const width = worldWidth * scale
  const height = worldHeight * scale
  const left = clamp(vw / 2 - view.x * width, Math.min(0, vw - width), 0)
  const top = clamp(vh / 2 - view.y * height, Math.min(0, vh - height), 0)
  return { width, height, left, top, x: (vw / 2 - left) / width, y: (vh / 2 - top) / height }
}

export function geometry(mode, view) {
  let height
  let width
  if (mode === 'street') {
    // Em monitores largos, preencher a janela sem ampliar além da largura da pintura.
    const ratio = view.ratio
    const framing = ratio === 2 ? Math.min(innerWidth * 0.66, innerHeight * 1.17) : innerHeight
    height = Math.max(innerHeight, innerWidth / ratio, framing)
    width = height * ratio
  }
  // Enquadrar apenas o espaço acima do tampo e proteger as bordas do recorte.
  const viewportHeight = mode === 'room' ? document.querySelector('#desk').offsetTop : innerHeight
  if (mode === 'room') {
    const ratio = innerWidth / innerHeight >= 1.45 ? 4.5 : 1
    width = Math.max(innerWidth * 1.025, viewportHeight * 1.08 * ratio)
    height = width / ratio
  }
  const axis = (size, screen, center) =>
    size <= screen ? (screen - size) / 2 : clamp(screen / 2 - center * size, screen - size, 0)
  const left = axis(width, innerWidth, view.x)
  const top =
    mode === 'room'
      ? clamp(viewportHeight / 2 - height * view.y, viewportHeight - height * 0.988, -height * 0.012)
      : axis(height, viewportHeight, view.y)
  return {
    width,
    height,
    left,
    top,
    x: (innerWidth / 2 - left) / width,
    y: (viewportHeight / 2 - top) / height,
  }
}

export function animate(from, to, change, finish, duration) {
  let frame
  const start = performance.now()
  function tick(now) {
    const t = reduce.matches ? 1 : clamp((now - start) / duration, 0, 1)
    const ease = t * t * (3 - 2 * t)
    const mix = (key) => from[key] + (to[key] - from[key]) * ease
    change({ x: mix('x'), y: mix('y'), zoom: mix('zoom') })
    if (t < 1) frame = requestAnimationFrame(tick)
    else finish()
  }
  frame = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(frame)
}

export function gestures(root, { stop, pan, zoom, canPan = () => true }) {
  const fingers = new Map()
  let moved = false
  let origin
  let glide
  let speed = { x: 0, y: 0, at: 0 }
  const cancel = () => {
    cancelAnimationFrame(glide)
    glide = null
  }
  // Ao soltar, o mapa continua deslizando e desacelera; qualquer novo gesto interrompe.
  function coast() {
    let { x, y } = speed
    let before = performance.now()
    const tick = (now) => {
      const dt = Math.min(now - before, 50)
      before = now
      const decay = Math.exp(-dt / 320)
      x *= decay
      y *= decay
      pan(x * dt, y * dt)
      glide = Math.hypot(x, y) > 0.02 ? requestAnimationFrame(tick) : null
    }
    glide = requestAnimationFrame(tick)
  }
  function pointer() {
    const [a, b] = fingers.values()
    if (!b) return a
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.hypot(a.x - b.x, a.y - b.y) }
  }
  root.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !canPan()) return
    cancel()
    stop()
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    origin = pointer()
    moved = fingers.size > 1
    e.target.setPointerCapture(e.pointerId)
  })
  root.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const next = pointer()
    const dx = next.x - origin.x
    const dy = next.y - origin.y
    if (!moved && Math.hypot(dx, dy) < 6) return
    moved = true
    const now = performance.now()
    const dt = Math.max(now - speed.at, 1)
    speed = { x: 0.6 * (dx / dt) + 0.4 * speed.x, y: 0.6 * (dy / dt) + 0.4 * speed.y, at: now }
    if (next.gap && origin.gap) zoom(next.gap / origin.gap, origin.x, origin.y)
    pan(dx, dy)
    origin = next
  })
  function release(e) {
    const last = fingers.delete(e.pointerId) && fingers.size === 0
    origin = pointer()
    const fresh = performance.now() - speed.at < 80
    if (last && moved && fresh && !reduce.matches && Math.hypot(speed.x, speed.y) > 0.15) coast()
    speed = { x: 0, y: 0, at: 0 }
  }
  root.addEventListener('pointerup', release)
  root.addEventListener('pointercancel', release)
  root.addEventListener('lostpointercapture', release)
  root.addEventListener(
    'click',
    (e) => {
      if (canPan() && moved && e.detail) {
        e.preventDefault()
        e.stopImmediatePropagation()
      }
    },
    true,
  )
  root.addEventListener(
    'wheel',
    (e) => {
      if (!canPan()) return
      e.preventDefault()
      cancel()
      stop()
      if (!zoom(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY)) pan(-e.deltaX - e.deltaY, 0)
    },
    { passive: false },
  )
  return { cancel }
}
