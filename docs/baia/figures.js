// Desenhos pequenos em coordenadas locais, rasterizados uma vez para o Pixi.
function surface(w, h, scale = 4) {
  const canvas = document.createElement('canvas')
  canvas.width = w * scale
  canvas.height = h * scale
  const c = canvas.getContext('2d')
  c.scale(scale, scale)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  return c
}

function line(c, color, width, points) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.stroke()
}

function ellipse(c, x, y, rx, ry, color) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.fill()
}

function box(c, x, y, w, h, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}

export function automobile(paint) {
  const c = surface(30, 16, 5)
  // A dianteira aponta para a direita. A orientação é a tangente da faixa.
  box(c, 2.2, 2.35, 26, 12, 4.4, '#33261dc4')
  for (const x of [5, 21]) {
    for (const y of [1.4, 12.6]) box(c, x, y, 4, 2, 1, '#2f251e')
  }
  box(c, 1.6, 1.8, 26.8, 12.1, 4.5, '#392f24')
  const coat = c.createLinearGradient(0, 2, 0, 14)
  coat.addColorStop(0, '#fff0c7')
  coat.addColorStop(0.18, paint)
  coat.addColorStop(0.74, paint)
  coat.addColorStop(1, '#68482f')
  box(c, 2.1, 2.4, 25.8, 10.9, 4, coat)
  box(c, 5.2, 3, 17.4, 9.6, 3.4, '#253539')
  const glass = c.createLinearGradient(0, 3, 0, 12)
  glass.addColorStop(0, '#b6d0ce')
  glass.addColorStop(0.42, '#426473')
  glass.addColorStop(1, '#1c3239')
  box(c, 5.7, 3.55, 16.4, 8.4, 2.6, glass)
  box(c, 8, 4, 10.4, 7.6, 1.8, '#413a2e')
  box(c, 8.4, 4.3, 9.5, 6.9, 1.3, coat)
  line(c, '#fff2ceaf', 0.55, [
    [9.4, 5],
    [16.7, 5],
  ])
  line(c, '#fff5cf80', 0.6, [
    [19, 5],
    [21, 7.4],
  ])
  for (const y of [4, 10]) {
    box(c, 25.7, y, 1.5, 2, 0.6, '#fff3c2')
    box(c, 2.45, y, 1.4, 1.9, 0.45, '#942b1b')
  }
  return c.canvas
}

const outfits = [
  ['#236078', '#253537', '#b8774e', '#30251e'],
  ['#a4432b', '#504c42', '#e5ae80', '#533425'],
  ['#e1b35a', '#274757', '#975d3c', '#251e17'],
  ['#577360', '#553f31', '#dfa471', '#644531'],
  ['#f5ead0', '#324965', '#b1784d', '#3a2b23'],
]
export const frameCount = 20
export function walker(index, frame) {
  const [shirt, trousers, skin, hair] = outfits[index % outfits.length]
  const c = surface(22, 28, 3)
  const phase = (2 * Math.PI * frame) / frameCount
  const resting = frame === frameCount
  const stride = resting ? 0.12 : Math.sin(phase)
  const lift = resting ? 0 : Math.cos(phase)
  const shoulder = 9 + Math.abs(stride) * 0.55
  const hip = shoulder + 6.5
  ellipse(c, 11, 25, 6.5, 1.35, '#3e281957')
  function leg(side) {
    const swing = side * stride
    const toe = 10 + 4.9 * swing
    const heelY = 24.4 - 2.2 * Math.max(0, lift * side)
    const knee = [10 + swing * 2.6 + Math.max(0, lift * side) * 1.9, hip + 4.1]
    const joints = [[10, hip], knee, [toe, heelY]]
    line(c, '#2b261f', 2.6, joints)
    line(c, trousers, 1.8, joints)
    line(c, '#34241c', 1.5, [
      [toe - 0.2, heelY],
      [toe + 1.7, heelY + 0.15],
    ])
  }
  function arm(side) {
    const elbow = [10.3 - stride * side * 2.1, shoulder + 3.9]
    const hand = [11.2 - stride * side * 3.7, shoulder + 6.7 - Math.abs(stride) * 0.9]
    line(c, skin, 1.4, [elbow, hand])
    line(c, '#3e3129', 2.45, [[10.4, shoulder], elbow])
    line(c, shirt, 1.8, [[10.4, shoulder], elbow])
  }
  leg(-1)
  leg(1)
  arm(-1)
  box(c, 7.35, shoulder - 1.55, 6.1, 9.1, 2.6, '#403024')
  box(c, 7.85, shoulder - 1.25, 5.2, 8.05, 2.4, shirt)
  if (index % 3 === 0) box(c, 6.2, shoulder + 0.35, 3.1, 6.2, 1.3, '#7c5034')
  arm(1)
  ellipse(c, 10.85, shoulder - 4.1, 2.9, 3.55, '#382820')
  ellipse(c, 11.25, shoulder - 3.95, 2.45, 3.12, skin)
  ellipse(c, 10.5, shoulder - 5.3, 2.97, 2.41, hair)
  ellipse(c, 9, shoulder - 4, 1.3, 2.55, hair)
  if (index % 2) {
    ellipse(c, 10.1, shoulder - 6.1, 3.25, 2.1, '#d6a35c')
    ellipse(c, 11, shoulder - 5.35, 4.6, 0.6, '#ffdf93')
  }
  return c.canvas
}

// A borda da pista acompanha o mesmo traçado usado pelos veículos.
export function plaza(lanes) {
  const c = surface(232, 194, 3)
  c.translate(-223, -303)
  for (const lane of lanes) {
    const arc = lane.points.filter((p) => p.x >= 246 && p.x <= 432)
    const xy = arc.map(({ x, y }) => [x, y])
    line(c, '#483c2c88', 15.6, xy)
    line(c, '#e2c7a6', 14.6, xy)
    line(c, '#6e5e51', 12.6, xy)
    line(c, '#817263', 10.7, xy)
    // Pequenas juntas no calçamento ao redor dos canteiros.
    for (let i = 1; i < arc.length; i += 3) {
      const { x, y } = arc[i]
      const angle = Math.atan2(y - arc[i - 1].y, x - arc[i - 1].x)
      c.save()
      c.translate(x, y)
      c.rotate(angle)
      for (let j = 0; j < 5; j++) {
        const shift = (j % 2) * 1.4
        box(
          c,
          shift - 1.2,
          -5.4 + j * 2.15,
          2,
          1.75,
          0.28,
          (i + j) % 4 === 0 ? '#4a392e35' : '#dac5a537',
        )
      }
      c.restore()
    }
  }
  // Suavizar a junção com as duas ruas e deixar as faixas originais visíveis.
  c.globalCompositeOperation = 'destination-in'
  const edge = c.createLinearGradient(239, 0, 439, 0)
  for (const [at, opacity] of [
    [0, 0],
    [0.048, 0],
    [0.102, 1],
    [0.898, 1],
    [0.952, 0],
    [1, 0],
  ]) {
    edge.addColorStop(at, 'rgba(0,0,0,' + opacity + ')')
  }
  c.fillStyle = edge
  c.fillRect(223, 303, 232, 194)
  return c.canvas
}

export function skiff() {
  const c = surface(48, 22)
  ellipse(c, 24, 16.5, 19, 3.5, '#133a3b77')
  c.fillStyle = '#7b5941'
  c.beginPath()
  c.moveTo(5, 11)
  c.quadraticCurveTo(24, 7, 44, 11)
  c.quadraticCurveTo(39, 18, 13, 18)
  c.closePath()
  c.fill()
  ellipse(c, 23.5, 11.5, 15, 3.6, '#e5c28c')
  line(c, '#f5e5bb', 1.15, [[9, 12], [24, 9], [42, 11]])
  box(c, 18, 7, 11, 6, 1.8, '#775046')
  box(c, 21, 6, 7, 4.7, 1, '#d5dde0')
  line(c, '#fcf1cf', 0.8, [[21, 6.5], [26, 6.5]])
  return c.canvas
}

export function waterGlint(wake = false) {
  const c = surface(104, 24, 2)
  const bands = wake ? [3, 9, 16] : [9, 14, 18]
  for (const y of bands) {
    const wash = c.createLinearGradient(0, 0, 104, 0)
    wash.addColorStop(0, '#e6f8e000')
    wash.addColorStop(0.4, wake ? '#def2d3b5' : '#d9fae092')
    wash.addColorStop(1, '#d2f6ed00')
    c.strokeStyle = wash
    c.lineWidth = wake ? 1.8 : 1.2
    c.beginPath()
    c.moveTo(2, y)
    c.bezierCurveTo(36, y - 4, 64, 11, 102, wake ? 11 : y + 1)
    c.stroke()
  }
  return c.canvas
}

export function headlight() {
  const c = surface(48, 30, 2)
  const wash = c.createRadialGradient(17, 15, 0, 23, 15, 18)
  wash.addColorStop(0, '#ffe6aee6')
  wash.addColorStop(0.35, '#ffda8599')
  wash.addColorStop(1, '#ffda8500')
  ellipse(c, 25, 15, 22, 10, wash)
  return c.canvas
}

// Lanterna com núcleo pequeno para conservar o brilho durante a redução de escala.
export function lantern() {
  const c = surface(32, 32, 3)
  const glow = c.createRadialGradient(16, 16, 0, 16, 16, 16)
  glow.addColorStop(0, '#fffde1')
  glow.addColorStop(0.1, '#fff1ad')
  glow.addColorStop(0.26, '#ffbd5588')
  glow.addColorStop(1, '#ff993300')
  ellipse(c, 16, 16, 16, 16, glow)
  return c.canvas
}

export function gull(frame) {
  const c = surface(30, 20)
  const lift = 7 * Math.sin(frame * Math.PI / 6)
  for (const side of [-1, 1]) {
    const wing = [[15, 11], [15 + side * 6, 8 + lift * 0.55], [15 + side * 13, 10 + lift]]
    line(c, '#395051', 2.2, wing)
    line(c, '#fff9df', 1.35, wing)
  }
  ellipse(c, 15, 11, 2.7, 1.4, '#fff4da')
  return c.canvas
}

// Duas passadas completas, montadas uma vez por estilo e recortadas pelo CSS.
const strips = new Map()
export function promenade(scene) {
  for (const style of [1, 3]) {
    if (!strips.has(style)) {
      const strip = surface(22 * frameCount, 28, 3)
      for (let i = 0; i < frameCount; i++) strip.drawImage(walker(style, i), i * 22, 0, 22, 28)
      strips.set(style, strip.canvas)
    }
    const person = document.createElement('div')
    person.className = 'quay-walker' + (style === 3 ? ' inbound' : '')
    person.ariaHidden = 'true'
    scene.append(person)
    person.append(strips.get(style))
  }
}
