import { lane, stroll } from './routes.js'
import { automobile, frameCount, walker } from './figures.js'

// Trânsito sobre as duas mãos da avenida, com desvios na fonte.
const lanes = [
  lane([
    [722, 752],
    [791, 752, 873, 752, 915, 752],
    [924, 752, 932, 791, 957, 799],
    [983, 812, 1014, 808, 1035, 786],
    [1056, 765, 1043, 752, 1082, 752],
    [1450, 749, 2010, 752, 2315, 752],
  ], () => 46),
  lane([
    [2315, 740],
    [2010, 740, 1445, 739, 1082, 740],
    [1044, 740, 1052, 714, 1032, 695],
    [1009, 672, 978, 671, 953, 686],
    [926, 697, 930, 740, 914, 740],
    [873, 740, 791, 740, 722, 740],
  ], () => 46),
]

export async function traffic(width, height) {
  const engine = new PIXI.Application()
  await engine.init({
    width,
    height,
    backgroundAlpha: 0,
    preference: 'webgl',
    resolution: 1,
  })
  const sheet = await PIXI.Assets.load('porto.png')
  function sprite(texture, x, y, width, height) {
    const s = new PIXI.Sprite(texture)
    s.anchor.set(0.5, 0.5)
    s.position.set(x, y)
    s.width = width
    s.height = height
    engine.stage.addChild(s)
    return s
  }

  const paints = ['#e6a82a', '#a74431', '#37787a', '#efe1c0', '#58728c', '#ca853e']
  const cars = paints.map((paint, i) => {
    const lane = lanes[i % 2]
    const car = sprite(PIXI.Texture.from(automobile(paint)), 0, 0, 23, 12)
    return { car, lane, start: [0.205, 0.64, 0.527, 0.946, 0.852, 0.27][i] * lane.duration }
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
  ]
  const people = paths.map(([from, to, y, speed, pause, phase], i) => {
    const textures = walkFrames(i % 5)
    const height = i % 3 === 0 ? 17 : 16
    const figure = sprite(textures[0], from, y, (height * 22) / 28, height)
    figure.anchor.set(0.5, 0.9)
    return { figure, textures, from, to, speed, pause, phase }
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
  const boat = sprite(sail, 0, 1040, 54, (54 * sheet.height) / sheet.width)
  let time = 0
  engine.ticker.maxFPS = 45
  engine.ticker.add((ticker) => {
    time += Math.min(ticker.deltaMS, 80) / 1000
    for (const { car, lane, start } of cars) {
      const { x, y, angle } = lane.pose(time + start)
      car.position.set(x, y)
      car.rotation = angle
    }
    for (const { figure, textures, from, to, speed, pause, phase } of people) {
      const { offset, stride, pace, direction } = stroll(time + phase, to - from, speed, pause)
      figure.x = from + offset
      figure.scale.x = direction * Math.abs(figure.scale.x)
      const index = pace < 0.2 ? frameCount : Math.floor((stride / 11) * frameCount) % frameCount
      figure.texture = textures[index]
    }
    boat.x = ((time * 21 + 605) % (width + 80)) - 40
    boat.y = 1040 + Math.sin(time * 0.71) * 1.3
    boat.rotation = Math.sin(time * 0.83) * 0.025
  })
  return engine
}
