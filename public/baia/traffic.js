import { boatPose, lane, routeOpacity, smooth, stroll } from './routes.js'
import { automobile, frameCount, headlight, skiff, walker, waterGlint } from './figures.js'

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

export async function traffic(width, height) {
  const engine = new PIXI.Application()
  await engine.init({
    width,
    height,
    backgroundAlpha: 0,
    preference: 'webgl',
    resolution: 1,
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
  const paints = ['#e6a82a', '#a74431', '#37787a', '#efe1c0', '#58728c', '#ca853e']
  const cars = paints.map((paint, i) => {
    const lane = lanes[i % 2]
    const glow = sprite(lightTexture, 0, 739, 38, 15)
    glow.visible = false
    const car = sprite(PIXI.Texture.from(automobile(paint)), 0, 742, 25, 13)
    return { car, glow, lane, start: [0.205, 0.64, 0.527, 0.946, 0.852, 0.27][i] * lane.duration }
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
    return { route, wake, boat }
  })
  const glint = PIXI.Texture.from(waterGlint())
  const reflections = [
    [595, 1090, 86], [750, 1138, 99], [980, 1024, 62], [1205, 1080, 99],
    [1350, 977, 68], [1600, 1127, 126], [1870, 1060, 76], [2180, 1142, 104], [2450, 1190, 91],
  ].map(([x, y, width], index) => ({ patch: sprite(glint, x, y, width, 12), phase: index * 2.39, y, width }))
  let time = 0
  engine.ticker.maxFPS = 45
  engine.ticker.add((ticker) => {
    time += Math.min(ticker.deltaMS, 80) / 1000
    for (const { car, glow, lane, start } of cars) {
      const { x, y, angle } = lane.pose(time + start)
      car.position.set(x, y)
      car.rotation = angle
      car.alpha = routeOpacity(time + start, lane.duration, 1.2)
      glow.visible = night
      if (night) {
        glow.position.set(x + Math.cos(angle) * 15, y + Math.sin(angle) * 15)
        glow.rotation = angle
        glow.alpha = car.alpha * 0.48
      }
    }
    for (const { figure, textures, from, to, y, speed, pause, phase } of people) {
      const { offset, stride, pace, direction } = stroll(time + phase, to - from, speed, pause)
      figure.position.set(from + offset, y + Math.sin(offset / 22) * 1.2)
      figure.scale.x = direction * Math.abs(figure.scale.x)
      const index = pace < 0.2 ? frameCount : Math.floor((stride / 11) * frameCount) % frameCount
      figure.texture = textures[index]
    }
    for (const { route, wake, boat } of boats) {
      const { x, y, angle, direction, alpha } = boatPose(time + route.start, route)
      boat.position.set(x, y)
      boat.rotation = angle
      boat.scale.x = direction * Math.abs(boat.scale.x)
      boat.alpha = alpha * (night ? 0.84 : 1)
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
