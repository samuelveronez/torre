// Coordenadas em pixels da aquarela original (1774 × 887).
// Pontos de controle em pares tangentes. Cada faixa segue o seu lado da fonte.
const lower = [
  [-40, 411],
  [63, 411, 155, 411, 232, 411],
  [254, 411, 250, 432, 266, 448],
  [283, 466, 309, 482, 339, 482],
  [369, 482, 395, 466, 412, 448],
  [428, 432, 424, 411, 446, 411],
  [550, 411, 648, 411, 706, 411],
  [734, 411, 741, 403, 767, 403],
  [820, 403, 923, 403, 969, 403],
  [993, 403, 1000, 411, 1032, 411],
  [1260, 411, 1600, 411, 1814, 411],
]
const upper = [
  [1814, 393],
  [1600, 393, 1260, 393, 1032, 393],
  [1000, 393, 995, 393, 969, 393],
  [910, 393, 820, 393, 767, 393],
  [742, 393, 734, 393, 706, 393],
  [648, 393, 550, 393, 446, 393],
  [424, 393, 428, 370, 412, 353],
  [394, 334, 367, 318, 339, 318],
  [311, 318, 284, 334, 266, 353],
  [250, 370, 254, 393, 232, 393],
  [155, 393, 63, 393, -40, 393],
]

export function smooth(v) {
  const t = Math.max(0, Math.min(v, 1))
  return t * t * (3 - 2 * t)
}

function sample(start, segment, t) {
  const u = 1 - t
  const axis = (i) =>
    u ** 3 * start[i] +
    3 * u * u * t * segment[i] +
    3 * u * t * t * segment[2 + i] +
    t ** 3 * segment[4 + i]
  return [axis(0), axis(1)]
}

export function lane([first, ...curves], speedAt) {
  const points = [{ x: first[0], y: first[1], time: 0 }]
  let previous = first
  let duration = 0
  for (const segment of curves) {
    const start = previous
    const steps = Math.max(80, Math.ceil(Math.abs(segment[4] - start[0])))
    for (let i = 1; i <= steps; i++) {
      const [x, y] = sample(start, segment, i / steps)
      const speed = speedAt?.(x) ?? (
        23 +
        30 * smooth((Math.abs(x - 339) - 83) / 123) -
        9 * (1 - smooth((Math.abs(x - 869) - 135) / 76)))
      duration += Math.hypot(x - previous[0], y - previous[1]) / speed
      points.push({ x, y, time: duration })
      previous = [x, y]
    }
  }
  function at(time) {
    let left = 0
    let right = points.length - 1
    while (right - left > 1) {
      const mid = (left + right) >> 1
      if (points[mid].time <= time) left = mid
      else right = mid
    }
    const a = points[left]
    const b = points[right]
    const t = Math.min(1, Math.max(0, (time - a.time) / (b.time - a.time)))
    return { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }
  }
  return {
    duration,
    points,
    pose(seconds) {
      const time = seconds % duration
      const a = at(time - 0.18)
      const b = at(time + 0.18)
      return { ...at(time), angle: Math.atan2(b.y - a.y, b.x - a.x) }
    },
  }
}

export const lanes = [lane(lower), lane(upper)]

// Ida e volta sem teletransporte. A passada depende da distância, inclusive na desaceleração.
export function stroll(elapsed, distance, speed, pause) {
  const duration = distance / speed + 1
  const half = duration + pause
  const phase = elapsed % (2 * half)
  const back = phase >= half
  const t = Math.min(duration, phase % half)
  const ramp = Math.min(t, duration - t, 1)
  const remaining = duration - t
  const offset =
    t < 1
      ? (speed * t * t) / 2
      : remaining < 1
        ? distance - (speed * remaining * remaining) / 2
        : speed * (t - 0.5)
  return {
    offset: back ? distance - offset : offset,
    stride: offset,
    direction: back ? -1 : 1,
    pace: ramp,
  }
}

// Suaviza o aparecimento nos extremos das rotas desenhadas dentro da pintura.
export function routeOpacity(elapsed, duration, fadeSeconds) {
  const time = elapsed % duration
  return smooth(Math.min(time, duration - time) / fadeSeconds)
}

export function boatPose(elapsed, route) {
  const { from, to, y, duration } = route
  const progress = (elapsed % duration) / duration
  const direction = Math.sign(to - from)
  return {
    x: from + progress * (to - from),
    y: y + Math.sin(progress * Math.PI * 2) * 9 + Math.sin(elapsed * 1.38) * 2,
    angle: Math.sin(elapsed * 0.94) * 0.038,
    direction,
    alpha: routeOpacity(elapsed, duration, 3),
  }
}

// Pausas entre batidas de asas e arcos longos sobre a água.
export function flightPose(time, index) {
  const elapsed = time + 11 - index * 0.75
  const progress = (elapsed % 56) / 56
  const beat = (time * 1.85 + index * 0.28) % 7
  return {
    x: 482 + 1980 * progress,
    y: 1110 + Math.sin(progress * Math.PI * 3) * 58 + (index % 2 ? 1 : -1) * 9 * index,
    frame: beat < 3 ? Math.floor(beat * 12) % 12 : 0,
    alpha: routeOpacity(elapsed, 56, 4),
  }
}

export function harborMix(y, zoom, night) {
  const shore = smooth((y - 0.55) / 0.27) * smooth((zoom - 1) / 1.3)
  return [0.37 + shore * 0.21, (0.09 - shore * 0.06) * (night ? 0.45 : 1)]
}
