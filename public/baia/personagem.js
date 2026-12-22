// Personagem em tinta e aquarela. Luz vem da direita, como na pintura da orla.
import { REST, SHIN, THIGH, footAt, knee } from './marcha.js'

const INK = '#3b2517'
const SKIN = ['#b9784f', '#8f5636', '#dca073']
const HAIR = ['#33221b', '#1f1410', '#664331']
const SHIRT = ['#e0aa45', '#b0762b', '#f7d27c']
const TROUSERS = ['#355669', '#223b4b', '#54798a']
const SHOES = ['#5a3a28', '#3a241a', '#86593b']
const BAG = ['#8d5637', '#633a25', '#b47a4f']

// Cor em repouso, sombra à esquerda, luz à direita e manchas de aguada.
function wash(c, [base, shade, light], left, right) {
  const paint = c.createLinearGradient(left, 0, right, 0)
  paint.addColorStop(0, shade)
  paint.addColorStop(0.45, base)
  paint.addColorStop(1, light)
  return paint
}

function paintShape(c, trace, colors, left, right) {
  c.beginPath()
  trace()
  c.fillStyle = wash(c, colors, left, right)
  c.fill()
  c.save()
  c.clip()
  const middle = (left + right) / 2
  const width = right - left
  for (const [dx, y, r, color] of [
    [-0.15, -72, 0.45, colors[1]],
    [0.25, -55, 0.3, colors[2]],
    [-0.2, -30, 0.35, colors[2]],
    [0.2, -16, 0.3, colors[1]],
    [0.1, -90, 0.3, colors[2]],
  ]) {
    c.globalAlpha = 0.18
    c.fillStyle = color
    c.beginPath()
    c.ellipse(middle + dx * width, y, r * width, r * width * 1.5, 0.5, 0, Math.PI * 2)
    c.fill()
  }
  c.restore()
  c.beginPath()
  trace()
  c.strokeStyle = INK
  c.lineWidth = 0.9
  c.stroke()
}

function capsule(c, a, b, wa, wb) {
  const angle = Math.atan2(b.y - a.y, b.x - a.x)
  c.arc(a.x, a.y, wa / 2, angle + Math.PI / 2, angle - Math.PI / 2)
  c.arc(b.x, b.y, wb / 2, angle - Math.PI / 2, angle + Math.PI / 2)
  c.closePath()
}

// Membro de dois trechos: o contorno vai por baixo para não riscar a articulação.
function limb(c, points, widths, colors) {
  const xs = points.map((p) => p.x)
  const left = Math.min(...xs) - widths[0] / 2
  const right = Math.max(...xs) + widths[0] / 2
  for (let i = 0; i < points.length - 1; i++) {
    c.beginPath()
    capsule(c, points[i], points[i + 1], widths[i], widths[i + 1])
    c.strokeStyle = INK
    c.lineWidth = 1.8
    c.stroke()
  }
  for (let i = 0; i < points.length - 1; i++) {
    c.beginPath()
    capsule(c, points[i], points[i + 1], widths[i], widths[i + 1])
    c.fillStyle = wash(c, colors, left, right)
    c.fill()
  }
}

function oval(c, x, y, rx, ry, color) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
  c.fill()
}

function stroke(c, points, width, color) {
  c.strokeStyle = color
  c.lineWidth = width
  c.beginPath()
  c.moveTo(...points[0])
  for (const p of points.slice(1)) c.lineTo(...p)
  c.stroke()
}

// Palma, dedos juntos e polegar, alinhados ao antebraço. thumb: 1 à direita, -1 à esquerda.
function hand(c, elbow, wrist, thumb, colors) {
  c.save()
  c.translate(wrist.x, wrist.y)
  c.rotate(-Math.atan2(wrist.x - elbow.x, wrist.y - elbow.y))
  c.scale(thumb, 1)
  paintShape(
    c,
    () => {
      c.moveTo(-1.6, -0.8)
      c.lineTo(1.5, -0.8)
      c.quadraticCurveTo(2.3, 0.6, 3.5, 2.5)
      c.quadraticCurveTo(3.8, 4, 2.4, 3.6)
      c.lineTo(1.8, 2.8)
      c.quadraticCurveTo(2.4, 6.2, 0.4, 6.6)
      c.quadraticCurveTo(-2.6, 6.8, -2.4, 2.6)
      c.closePath()
    },
    colors,
    -2.6,
    3.5,
  )
  stroke(c, [[0, 4], [0.2, 6]], 0.5, INK)
  c.restore()
}

// Alça contornada, do ombro até sumir por baixo do braço.
function strap(c, trace) {
  for (const [width, color] of [[3, INK], [1.8, BAG[0]]]) {
    c.beginPath()
    trace()
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke()
  }
}

const mix = (a, b, t) => a + (b - a) * t
const darker = (colors) => [colors[1], colors[1], colors[0]]

function sideView(c, phase, gait) {
  const bob = 1.6 * gait * Math.cos(phase * Math.PI * 4)
  const hip = { x: 0, y: mix(REST.hip, -48 + bob, gait) }
  const shoulder = { x: 1.5 * gait, y: mix(-78.5, -77 + bob, gait) }

  function foot(offset, rest) {
    const walking = footAt(phase + offset)
    return {
      x: mix(rest, walking.x, gait),
      y: REST.ankle - walking.lift * gait,
    }
  }
  const nearFoot = foot(0, REST.spread)
  const farFoot = foot(0.5, -REST.spread)

  function leg(ankle, far) {
    const trousers = far ? darker(TROUSERS) : TROUSERS
    const joint = knee(hip, ankle, THIGH, SHIN)
    limb(c, [hip, joint, ankle], [10, 7, 4.6], trousers)
    paintShape(
      c,
      () => {
        c.moveTo(ankle.x - 3.2, ankle.y - 0.5)
        c.quadraticCurveTo(ankle.x + 1.5, ankle.y - 2.6, ankle.x + 7.5, ankle.y + 1)
        c.quadraticCurveTo(ankle.x + 9, ankle.y + 3.5, ankle.x + 5, ankle.y + 3.6)
        c.lineTo(ankle.x - 3, ankle.y + 3.6)
        c.closePath()
      },
      far ? darker(SHOES) : SHOES,
      ankle.x - 3,
      ankle.x + 8,
    )
  }

  // O braço balança no sentido contrário ao da perna do mesmo lado.
  function arm(legFoot, far) {
    const swing = (-legFoot.x / 17) * 0.55 * gait + (far ? -0.08 : 0.05)
    const elbow = {
      x: shoulder.x + Math.sin(swing) * 15,
      y: shoulder.y + 2 + Math.cos(swing) * 15,
    }
    const bend = swing + 0.25 + Math.max(0, swing) * 0.6
    const wrist = {
      x: elbow.x + Math.sin(bend) * 12,
      y: elbow.y + Math.cos(bend) * 12,
    }
    limb(c, [elbow, wrist], [4.4, 3], far ? darker(SKIN) : SKIN)
    hand(c, elbow, wrist, 1, far ? darker(SKIN) : SKIN)
    limb(c, [{ x: shoulder.x, y: shoulder.y + 2 }, elbow], [7, 5.4], far ? darker(SHIRT) : SHIRT)
  }

  arm(farFoot, true)
  leg(farFoot, true)
  leg(nearFoot, false)

  const s = shoulder
  paintShape(
    c,
    () => {
      c.moveTo(s.x - 3, s.y - 4)
      c.quadraticCurveTo(s.x + 8, s.y - 3, s.x + 7.5, s.y + 9)
      c.quadraticCurveTo(s.x + 6, s.y + 20, hip.x + 6, hip.y + 2)
      c.quadraticCurveTo(hip.x, hip.y + 4.5, hip.x - 6, hip.y + 2)
      c.quadraticCurveTo(s.x - 9, s.y + 8, s.x - 3, s.y - 4)
    },
    SHIRT,
    -8,
    9,
  )
  paintShape(
    c,
    () => c.roundRect(s.x - 13, s.y + 1, 8.5, 21, [5, 2, 2, 5]),
    BAG,
    s.x - 13,
    s.x - 4,
  )
  strap(c, () => {
    c.moveTo(s.x - 6, s.y + 2.5)
    c.quadraticCurveTo(s.x - 1, s.y - 4.5, s.x + 2.5, s.y + 1)
    c.quadraticCurveTo(s.x + 6, s.y + 13, s.x - 5, s.y + 20)
  })

  const h = { x: s.x + 0.8, y: s.y - 12.5 }
  limb(c, [{ x: s.x + 0.3, y: s.y - 2 }, { x: h.x, y: h.y + 4 }], [5.2, 4.8], SKIN)
  paintShape(
    c,
    () => {
      c.moveTo(h.x - 5, h.y - 4)
      c.quadraticCurveTo(h.x, h.y - 10, h.x + 5.2, h.y - 4)
      c.lineTo(h.x + 5.6, h.y - 0.5)
      c.lineTo(h.x + 7.6, h.y + 2)
      c.lineTo(h.x + 5.6, h.y + 3)
      c.quadraticCurveTo(h.x + 5.6, h.y + 8, h.x + 1, h.y + 7.6)
      c.quadraticCurveTo(h.x - 7, h.y + 5, h.x - 5, h.y - 4)
    },
    SKIN,
    h.x - 6,
    h.x + 7,
  )
  paintShape(
    c,
    () => {
      c.moveTo(h.x + 5.6, h.y - 3.5)
      c.quadraticCurveTo(h.x + 4, h.y - 11, h.x - 2.5, h.y - 9.5)
      c.quadraticCurveTo(h.x - 8.5, h.y - 7, h.x - 6.5, h.y + 1)
      c.quadraticCurveTo(h.x - 5.5, h.y + 5, h.x - 3, h.y + 4.5)
      c.quadraticCurveTo(h.x - 0.5, h.y - 1, h.x + 0.5, h.y - 4)
      c.quadraticCurveTo(h.x + 3, h.y - 5, h.x + 5.6, h.y - 3.5)
    },
    HAIR,
    h.x - 7,
    h.x + 6,
  )
  oval(c, h.x - 0.8, h.y + 0.8, 1.3, 1.9, SKIN[1])
  oval(c, h.x + 3.8, h.y - 0.8, 0.7, 0.9, INK)
  stroke(c, [[h.x + 2.8, h.y - 2.7], [h.x + 5, h.y - 2.9]], 0.6, HAIR[1])
  stroke(c, [[h.x + 3.4, h.y + 4.6], [h.x + 5.2, h.y + 4.4]], 0.6, INK)

  arm(nearFoot, false)
}

// Vista de frente (descendo a tela) ou de costas (subindo).
function depthView(c, phase, gait, back) {
  const bob = 1.4 * gait * Math.cos(phase * Math.PI * 4)
  const sway = 0.9 * gait * Math.sin(phase * Math.PI * 2)
  const toward = back ? -1 : 1

  const sides = [-1, 1].map((side) => {
    const walking = footAt(phase + (side < 0 ? 0 : 0.5))
    return {
      side,
      depth: (walking.x / 17) * gait,
      lift: walking.lift * gait,
    }
  })
  // O pé mais distante de quem olha é desenhado primeiro.
  const ordered = [...sides].sort((a, b) => a.depth * toward - b.depth * toward)

  for (const { side, depth, lift } of ordered) {
    const near = depth * toward
    const hip = { x: side * 4.6 + sway, y: -46 + bob }
    const ankle = { x: side * 5.4, y: -4 - lift + near * 2 }
    const joint = { x: side * 5.3 + sway * 0.4, y: -25 + bob * 0.5 - lift * 0.45 }
    const size = 1 + near * 0.06
    const trousers = near < -0.15 ? darker(TROUSERS) : TROUSERS
    limb(c, [hip, joint, ankle], [9.6, 7 * size, 4.8 * size], trousers)
    paintShape(
      c,
      () => c.ellipse(ankle.x + side * 0.5, ankle.y + 1.8, 3.9 * size, (back ? 2.7 : 3.2) * size, 0, 0, Math.PI * 2),
      SHOES,
      ankle.x - 4,
      ankle.x + 5,
    )
  }

  const top = -78 + bob
  if (!back) {
    paintShape(c, () => c.roundRect(sway - 10.8, top + 6, 21.6, 22, [7, 7, 5, 5]), BAG, -11, 11)
  }
  for (const { side, depth } of sides) {
    const swing = -depth * toward
    const shoulder = { x: side * 10.5 + sway, y: top + 4 }
    const elbow = { x: side * 13 + sway, y: top + 18 + swing * 1.2 }
    const wrist = { x: side * 12.8 + sway * 0.6 - side * Math.max(0, swing) * 1.6, y: top + 29 + swing * 3 }
    limb(c, [elbow, wrist], [4.4, 3], SKIN)
    hand(c, elbow, wrist, -side, SKIN)
    limb(c, [shoulder, elbow], [7, 5.4], SHIRT)
  }

  paintShape(
    c,
    () => {
      c.moveTo(sway - 4, top - 2)
      c.quadraticCurveTo(sway - 14, top - 0.5, sway - 11.5, top + 9)
      c.quadraticCurveTo(sway - 8, top + 20, sway - 8.8, top + 33)
      c.quadraticCurveTo(sway, top + 36, sway + 8.8, top + 33)
      c.quadraticCurveTo(sway + 8, top + 20, sway + 11.5, top + 9)
      c.quadraticCurveTo(sway + 14, top - 0.5, sway + 4, top - 2)
      c.quadraticCurveTo(sway, top + 1, sway - 4, top - 2)
    },
    SHIRT,
    -12,
    12,
  )

  const h = { x: sway * 0.7, y: top - 10.5 }
  limb(c, [{ x: sway, y: top + 0.5 }, { x: h.x, y: h.y + 4 }], [5.4, 5], SKIN)

  for (const side of [-1, 1]) oval(c, h.x + side * 6.2, h.y + 0.6, 1.5, 2.2, SKIN[0])

  paintShape(
    c,
    () => {
      c.moveTo(h.x - 6.2, h.y - 2)
      c.quadraticCurveTo(h.x - 6, h.y - 10, h.x, h.y - 9.6)
      c.quadraticCurveTo(h.x + 6, h.y - 10, h.x + 6.2, h.y - 2)
      c.quadraticCurveTo(h.x + 6, h.y + 6, h.x, h.y + 8.4)
      c.quadraticCurveTo(h.x - 6, h.y + 6, h.x - 6.2, h.y - 2)
    },
    back ? HAIR : SKIN,
    h.x - 6,
    h.x + 7,
  )

  if (back) {
    stroke(c, [[h.x - 2, h.y - 7], [h.x - 3, h.y - 1]], 0.7, HAIR[2])
    stroke(c, [[h.x + 2, h.y - 7.5], [h.x + 3, h.y - 2]], 0.7, HAIR[2])
    for (const side of [-1, 1]) {
      stroke(c, [[sway + side * 6, top + 6], [sway + side * 8.5, top]], 2, BAG[1])
    }
    paintShape(c, () => c.roundRect(sway - 7.5, top + 4, 15, 22, [6, 6, 4, 4]), BAG, -8, 8)
    stroke(c, [[sway - 5, top + 16], [sway + 5, top + 16]], 0.9, BAG[1])
    return
  }

  paintShape(
    c,
    () => {
      c.moveTo(h.x - 6.6, h.y - 0.5)
      c.quadraticCurveTo(h.x - 8, h.y - 11, h.x, h.y - 10.4)
      c.quadraticCurveTo(h.x + 8, h.y - 11, h.x + 6.6, h.y - 0.5)
      c.quadraticCurveTo(h.x + 5.5, h.y - 5, h.x + 2.5, h.y - 5.8)
      c.quadraticCurveTo(h.x - 2, h.y - 3.2, h.x - 5.4, h.y - 4)
      c.quadraticCurveTo(h.x - 6, h.y - 2.5, h.x - 6.6, h.y - 0.5)
    },
    HAIR,
    h.x - 7,
    h.x + 7,
  )
  for (const side of [-1, 1]) {
    oval(c, h.x + side * 2.5, h.y - 0.4, 0.75, 0.95, INK)
    stroke(c, [[h.x + side * 1.4, h.y - 2.4], [h.x + side * 3.8, h.y - 2.6]], 0.6, HAIR[1])
    strap(c, () => {
      c.moveTo(sway + side * 5.2, top - 1.2)
      c.quadraticCurveTo(sway + side * 6, top + 17, sway + side * 9.6, top + 21)
    })
  }
  stroke(c, [[h.x + 0.2, h.y + 0.6], [h.x + 0.9, h.y + 2.8], [h.x - 0.2, h.y + 3]], 0.6, SKIN[1])
  stroke(c, [[h.x - 1.7, h.y + 5], [h.x, h.y + 5.5], [h.x + 1.7, h.y + 5]], 0.7, INK)
}

export function drawPerson(c, { x, y, height, facing, phase, gait }) {
  c.save()
  c.translate(x, y)
  c.scale(height / 100, height / 100)
  c.lineCap = 'round'
  c.lineJoin = 'round'
  // Sombra alongada para a esquerda, acompanhando a luz da cena.
  oval(c, -5, 0, 19, 4, '#35201033')
  oval(c, 0, 0, 11, 2.6, '#35201055')
  if (facing === 'left') {
    // A sombra e a luz ficam no lugar; só o corpo é espelhado.
    c.scale(-1, 1)
    sideView(c, phase, gait)
  } else if (facing === 'right') {
    sideView(c, phase, gait)
  } else {
    depthView(c, phase, gait, facing === 'up')
  }
  c.restore()
}
