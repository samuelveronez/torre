import { flightPose, boatPose, lane, routeOpacity, smooth, stroll } from './routes.js'
import { gull, lantern, automobile, frameCount, headlight, skiff, walker, waterGlint } from './figures.js'

const avenueSpeed = (x) => {
  const awayFromFountain = smooth((Math.abs(x - 985) - 54) / 100)
  const onBridge = 1 - smooth((Math.abs(x - 1348) - 72) / 84)
  return 24 + 29 * awayFromFountain - 13 * onBridge
}

// Trânsito sobre as duas mãos da avenida, com desvios na fonte.
const lanes = [
  lane([
    [722, 752],
    [791, 752, 873, 752, 915, 752],
    [924, 752, 932, 791, 957, 799],
    [983, 812, 1014, 808, 1035, 786],
    [1056, 765, 1043, 752, 1082, 752],
    [1450, 749, 2010, 752, 2315, 752],
  ], avenueSpeed),
  lane([
    [2315, 740],
    [2010, 740, 1445, 739, 1082, 740],
    [1044, 740, 1052, 714, 1032, 695],
    [1009, 672, 978, 671, 953, 686],
    [926, 697, 930, 740, 914, 740],
    [873, 740, 791, 740, 722, 740],
  ], avenueSpeed),
]

const north = [
  lane([[745, 346], [912, 346, 1118, 346, 1282, 346]], () => 36),
  lane([[2300, 340], [2070, 340, 1690, 340, 1452, 340]], () => 43),
]

export async function traffic(width, height) {
  const engine = new PIXI.Application()
  await engine.init({
    width,
    height,
    backgroundAlpha: 0,
    preference: 'webgl',
    resolution: Math.min(1, Math.max(0.65, innerWidth / 1700)),
    autoStart: false,
  })
  const sheet = await PIXI.Assets.load('porto.png')
  engine.stage.sortableChildren = true
  let night = false
  engine.setNight = (value) => { night = value }
  function sprite(texture, x, y, width, height) {
    const s = new PIXI.Sprite(texture)
    s.anchor.set(0.5, 0.5)
    s.position.set(x, y)
    s.width = width
    s.height = height
    s.zIndex = Math.round(y)
    engine.stage.addChild(s)
    return s
  }

  const lightTexture = PIXI.Texture.from(headlight())
  const lamp = PIXI.Texture.from(lantern())
  const lights = new PIXI.Container()
  engine.stage.addChild(lights)
  lights.zIndex = 940
  for (const [x, y] of [[808, 762], [914, 764], [1053, 764], [1173, 764], [1264, 726],
    [1323, 726], [1378, 726], [1436, 726], [1519, 764], [1644, 764], [1799, 764],
    [1960, 764], [2122, 764], [2269, 764], [777, 902], [1010, 907], [1202, 907],
    [1502, 909], [1729, 909], [1910, 909], [2119, 909], [2280, 909]]) {
    const bulb = sprite(lamp, x, y, 31, 31)
    lights.addChild(bulb)
    if (y > 900) {
      const shimmer = sprite(lamp, x, y + 48, 12, 64)
      shimmer.alpha = 0.53
      lights.addChild(shimmer)
    }
  }
  const paints = ['#e6a82a', '#a74431', '#37787a', '#efe1c0', '#58728c', '#ca853e', '#ac523e', '#f7edd6']
  const cars = paints.map((paint, i) => {
    const lane = i < 6 ? lanes[i % 2] : north[i - 6]
    const glow = sprite(lightTexture, 0, 739, 38, 15)
    glow.visible = false
    const car = sprite(PIXI.Texture.from(automobile(paint)), 0, 742, 25, 13)
    const tail = sprite(lamp, 0, 742, 10, 8)
    tail.tint = 0xff4726
    return { car, tail, glow, lane, start: [0.205, 0.64, 0.527, 0.946, 0.852, 0.27, 0.28, 0.47][i] * lane.duration }
  })

  const frames = new Map()
  function walkFrames(style) {
    if (!frames.has(style))
      frames.set(
        style,
        Array.from({ length: frameCount + 1 }, (_, i) => PIXI.Texture.from(walker(style, i))),
      )
    return frames.get(style)
  }
  // Os passeios terminam antes das travessias e contornam os canteiros da orla.
  const paths = [
    [787, 907, 721, 10, 3, 0],
    [1098, 1226, 721, 10, 3, 9],
    [797, 918, 895, 11, 2.5, 17],
    [1062, 1215, 895, 10, 4, 6],
    [1476, 1602, 721, 10, 2.9, 4],
    [1644, 1760, 721, 10, 2.5, 5],
    [1810, 1928, 721, 11, 3, 12],
    [1960, 2094, 890, 10, 3.6, 11],
    [2140, 2263, 890, 10, 3.6, 2],
    [1482, 1602, 898, 8.8, 4.2, 1],
    [1441, 1579, 322, 9.8, 3, 7],
    [2031, 2251, 322, 10.8, 5, 13],
    [814, 906, 322, 8.1, 4, 10],
    [995, 1131, 312, 10, 3.4, 8],
    [1659, 1740, 318, 9.3, 4.5, 12],
  ]
  const people = paths.map(([from, to, y, speed, pause, phase], i) => {
    const textures = walkFrames(i % 5)
    const height = i % 3 === 0 ? 17 : 16
    const figure = sprite(textures[0], from, y, (height * 22) / 28, height)
    figure.anchor.set(0.5, 0.9)
    return { figure, textures, from, to, y, speed, pause, phase }
  })

  engine.setActivity = (lots, intensity) => {
    engine.ticker.speed = intensity < 1 ? 0.7 : 1
    for (const person of people) {
      const middle = (person.from + person.to) / 2
      const nearby = lots.filter(lot => Math.abs(lot.x - middle) < 135 && Math.abs(lot.y - person.y) < 110)
      const load = nearby.reduce((sum, lot) => sum + lot.count, 0)
      person.figure.visible = !!load || (intensity === 1 && person.phase % 2 === 0)
      person.activity = 0.8 + Math.min(0.45, load * 0.06)
    }
  }

  const sail = new PIXI.Texture({
    source: sheet.source,
    frame: new PIXI.Rectangle(
      sheet.width / 3,
      (2 * sheet.height) / 3,
      sheet.width / 3,
      sheet.height / 3,
    ),
  })
  const launch = PIXI.Texture.from(skiff())
  const wakeTexture = PIXI.Texture.from(waterGlint(true))
  const harborRoutes = [
    { from: 375, to: 2600, y: 1100, duration: 91, start: 19, art: sail, size: 48 },
    { from: 2730, to: 310, y: 1212, duration: 102, start: 24, art: sail, size: 40 },
    { from: 450, to: 2540, y: 1162, duration: 69, start: 39, art: launch, size: 46 },
  ]
  const boats = harborRoutes.map((route) => {
    const wake = sprite(wakeTexture, 0, route.y - 1, 89, 14)
    const boat = sprite(route.art, 0, route.y, route.size, route.size * route.art.height / route.art.width)
    const beacon = sprite(lamp, 0, route.y + 1, 14, 14)
    beacon.zIndex = 1300
    return { route, wake, boat, beacon }
  })
  const glint = PIXI.Texture.from(waterGlint())
  const reflections = [
    [595, 1090, 86], [750, 1138, 99], [980, 1024, 62], [1205, 1080, 99],
    [1350, 977, 68], [1600, 1127, 126], [1870, 1060, 76], [2180, 1142, 104], [2450, 1190, 91],
  ].map(([x, y, width], index) => ({ patch: sprite(glint, x, y, width, 12), phase: index * 2.39, y, width }))
  const wings = Array.from({ length: 12 }, (_, i) => PIXI.Texture.from(gull(i)))
  const birds = [0, 1, 2].map(() => sprite(wings[0], 0, 1260, 21, 14))
  let time = 0
  engine.ticker.maxFPS = innerWidth < 800 ? 30 : 45
  engine.ticker.add((ticker) => {
    time += Math.min(ticker.deltaMS, 80) / 1000
    lights.visible = night
    lights.alpha = 0.9 + Math.sin(time * 1.6) * 0.04
    for (const [i, bird] of birds.entries()) {
      bird.visible = !night
      if (night) continue
      const pose = flightPose(time, i)
      bird.position.set(pose.x, pose.y)
      bird.texture = wings[pose.frame]
      bird.alpha = pose.alpha
    }
    for (const { car, tail, glow, lane, start } of cars) {
      const { x, y, angle } = lane.pose(time + start)
      car.position.set(x, y)
      car.rotation = angle
      car.alpha = routeOpacity(time + start, lane.duration, 1.2)
      tail.visible = night
      if (night) {
        tail.position.set(x - Math.cos(angle) * 11, y - Math.sin(angle) * 11)
        tail.alpha = car.alpha * (0.58 + 0.4 * (1 - smooth(Math.abs(x - 985) / 160)))
      }
      glow.visible = night
      if (night) {
        glow.position.set(x + Math.cos(angle) * 15, y + Math.sin(angle) * 15)
        glow.rotation = angle
        glow.alpha = car.alpha * 0.48
      }
    }
    for (const { figure, textures, from, to, y, speed, pause, phase, activity = 1 } of people) {
      const { offset, stride, pace, direction } = stroll(time * activity + phase, to - from, speed, pause)
      figure.position.set(from + offset, y + Math.sin(offset / 22) * 1.2)
      figure.scale.x = direction * Math.abs(figure.scale.x)
      const index = pace < 0.2 ? frameCount : Math.floor((stride / 11) * frameCount) % frameCount
      figure.texture = textures[index]
    }
    for (const { route, wake, boat, beacon } of boats) {
      const { x, y, angle, direction, alpha } = boatPose(time + route.start, route)
      boat.position.set(x, y)
      boat.rotation = angle
      boat.scale.x = direction * Math.abs(boat.scale.x)
      boat.alpha = alpha * (night ? 0.84 : 1)
      beacon.visible = night
      beacon.position.set(x + direction * 8, y - (route.art === sail ? 9 : 3))
      beacon.alpha = alpha * 0.95
      wake.width = 84 + Math.sin(time * 2 + route.start) * 7
      wake.position.set(x - direction * 41, y + (route.art === sail ? 13 : 5))
      wake.scale.x = direction * Math.abs(wake.scale.x)
      wake.alpha = alpha * (night ? 0.3 : 0.62)
    }
    for (const { patch, phase, y, width } of reflections) {
      const drift = Math.sin(time * 0.68 + phase)
      patch.y = y + drift * 1.9
      patch.alpha = (0.3 + drift * 0.16) * (night ? 0.55 : 1)
      patch.width = width * (1 + drift * 0.07)
    }
  })
  return engine
}
