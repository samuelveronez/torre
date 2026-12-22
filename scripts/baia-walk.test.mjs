import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { streets, isWalkable, move, findPath, nearestCell, doorNear, reachedDoor } from '../public/baia/walk-map.js'
import { lotAnchor } from '../public/baia/map-lots.js'
import { sidewalks, streetStage, doorAt } from '../public/baia/walk-street.js'
import { streetFor } from '../public/baia/streets.js'

const start = { x: 1210, y: 769 }

test('rua é caminhável; água, lote e fonte não são', () => {
  assert.ok(isWalkable(start.x, start.y))
  assert.ok(!isWalkable(1340, 500))
  assert.ok(!isWalkable(880, 640))
  assert.ok(!isWalkable(985, 743))
})

test('todo ponto de rua é alcançável a partir do início', () => {
  const lost = []
  for (const { points } of streets) {
    for (const [x, y] of points) {
      if (nearestCell(x, y, 24) < 0) continue
      if (!findPath(start, { x, y })) lost.push([x, y])
    }
  }
  assert.deepEqual(lost, [])
})

test('o movimento desliza na borda e não sai da rua', () => {
  let spot = start
  for (let i = 0; i < 400; i++) spot = move(spot, 0, 2)
  assert.ok(isWalkable(spot.x, spot.y))
  assert.ok(spot.y < 800)
})

test('o caminho para o outro lado passa pela ponte', () => {
  const path = findPath(start, { x: 1800, y: 745 })
  assert.ok(path.length)
  let previous = start
  for (const point of path) {
    for (let t = 0; t <= 1; t += 0.05) {
      assert.ok(isWalkable(previous.x + (point.x - previous.x) * t, previous.y + (point.y - previous.y) * t))
    }
    previous = point
  }
})

test('clique longe de qualquer rua é ignorado', () => {
  assert.equal(findPath(start, { x: 1500, y: 1250 }), null)
})

test('todo lote da pintura tem uma porta alcançável na calçada', () => {
  const { map, lots } = JSON.parse(readFileSync(new URL('../public/baia/lotes.json', import.meta.url)))
  const lost = lots.filter((lot) => {
    const anchor = lotAnchor(lot, map.anchorRule)
    const door = doorNear(anchor.x * map.width, anchor.y * map.height)
    return !door || !findPath(start, door)
  })
  assert.deepEqual(lost.map((lot) => lot.id), [])
})

test('a porta só abre ao alcance, e vale a mais próxima', () => {
  const doors = [{ x: 0, y: 0, name: 'a' }, { x: 30, y: 0, name: 'b' }]
  assert.equal(reachedDoor(doors, { x: 20, y: 0 }).name, 'b')
  assert.equal(reachedDoor(doors, { x: 200, y: 0 }), null)
})

test('em cada rua o personagem fica na calçada e alcança as três portas', () => {
  sidewalks.forEach((walk, look) => {
    const { entrances, ratio } = streetFor({ look })
    const stage = streetStage(look, ratio)
    const start = { x: 0, y: stage.middle }
    const low = stage.move(start, -500, 900)
    assert.ok(low.x > 0 && low.y === walk.bottom * 1000)
    assert.equal(stage.move(start, 1e6, -900).y, walk.top * 1000)
    entrances.forEach((entrance, door) => {
      assert.equal(doorAt(entrances, stage.width, entrance * stage.width), door)
    })
    assert.equal(doorAt(entrances, stage.width, 0), -1)
  })
})
