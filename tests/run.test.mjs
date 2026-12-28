import test from 'node:test'
import assert from 'node:assert/strict'
import { Run } from '../src/run.ts'
import { spawn, zones, patrolPoints } from '../src/layout.ts'
import { clear, distance, move, path, visible } from '../src/navigation.ts'

const dt = 1 / 60
const idle = { forward: 0, right: 0, run: false }

function waitFor(game, predicate, seconds) {
  for (let i = 0; i < seconds / dt && !predicate(); i++) game.update(dt, idle)
  assert.ok(predicate(), `Timed out after ${seconds}s in ${game.phase}/${game.mode}`)
}

function walkToward(game, target, sprint) {
  const p = game.player
  p.yaw = Math.atan2(target.x - p.x, p.z - target.z)
  game.update(dt, { forward: 1, right: 0, run: sprint })
  assert.ok(clear(p, p, 0.319), 'Player clipped into a solid')
  assert.ok(clear(game.enemy, game.enemy, 0.319), 'Pursuer clipped into a solid')
}

test('every module, patrol stop and objective approach is reachable', () => {
  const approaches = [
    { x: 0, z: 7.95 },
    { x: 0, z: 10.45 },
    { x: 0, z: 14.98 },
  ]
  const stops = [spawn, ...zones.flat(), ...patrolPoints, ...approaches]
  for (const start of stops)
    for (const end of stops) {
      if (start === end) continue
      const route = path(start, end)
      assert.deepEqual(route.at(-1), end)
      let from = start
      for (const to of route) {
        assert.ok(clear(from, to, 0.319), `Unsafe segment ${JSON.stringify({ from, to })}`)
        from = to
      }
    }
})

test('random draws place three untaken modules in distinct suites', () => {
  const locations = new Set()
  for (const [suite, zone] of zones.entries())
    for (const slot of zone.keys()) {
      const draws = [(suite + 0.5) / zones.length, (slot + 0.5) / zone.length]
      const game = new Run(() => draws.shift() ?? 0)
      assert.equal(game.modules.length, 3)
      const suites = game.modules.map((m) => {
        assert.equal(m.taken, false)
        locations.add(`${m.x}/${m.z}`)
        return zones.findIndex((zone) => zone.some((point) => distance(point, m) === 0))
      })
      assert.ok(!suites.includes(-1))
      assert.equal(new Set(suites).size, 3)
    }
  assert.equal(locations.size, zones.flat().length)
})

test('the router gates the clock and pursuit, and the exit starts locked', () => {
  const game = new Run(() => 0)
  const events = []
  game.event = (event) => events.push(event)
  assert.equal(game.action(), 'power')
  for (let i = 0; i < 104; i++) game.update(dt, { ...idle, forward: -1 })
  assert.equal(game.action(), 'locked')
  game.interact()
  for (let i = 0; i < 104; i++) game.update(dt, { ...idle, forward: 1 })
  assert.equal(game.mode, 'sleep')
  assert.equal(game.time, 0)
  game.interact()
  assert.equal(game.mode, 'patrol')
  assert.equal(game.action(), 'incomplete')
  game.interact()
  assert.equal(game.phase, 'collect')
  assert.deepEqual(events, ['locked', 'power', 'locked'])
})

test('a stationary player is detected and caught once, then the timer freezes', () => {
  const game = new Run(() => 0)
  const events = []
  game.event = (event) => events.push(event)
  game.interact()
  waitFor(game, () => game.mode === 'chase', 20)
  assert.ok(visible(game.enemy, game.player))
  waitFor(game, () => game.over, 20)
  assert.equal(game.phase, 'lost')
  assert.ok(clear(game.player, game.enemy))
  const finalTime = game.time
  game.interact()
  game.update(dt, idle)
  assert.equal(game.time, finalTime)
  assert.deepEqual(events, ['power', 'alert', 'lose'])
})

test('escaping through two doors breaks sight, triggers search and restores patrol', () => {
  const game = new Run(() => 0)
  const events = []
  game.event = (event) => events.push(event)
  game.interact()
  waitFor(game, () => game.mode === 'chase', 20)
  for (const [x, z] of [
    [5.6, 11.35],
    [5.6, 4],
    [8.3, 4],
    [8.3, -4],
  ]) {
    const target = { x, z }
    for (let i = 0; i < 6 / dt && distance(game.player, target) > 0.08; i++) {
      walkToward(game, target, true)
    }
    assert.ok(distance(game.player, target) <= 0.08)
  }
  assert.equal(game.mode, 'search')
  assert.ok(!visible(game.enemy, game.player))
  waitFor(game, () => game.mode === 'patrol', 20)
  assert.equal(game.phase, 'collect')
  assert.deepEqual(events, ['power', 'alert', 'search'])
})

test('a thin partition stops motion and prevents captures through the wall', () => {
  const game = new Run(() => 0)
  game.interact()
  Object.assign(game.player, { x: 2.85, z: 4.2 })
  Object.assign(game.enemy, { x: 3.85, z: 4.2 })
  assert.ok(clear(game.enemy, game.enemy, 0.319))
  for (let i = 0; i < 30; i++) move(game.player, 0.05, 0.01)
  assert.ok(game.player.x < 2.91)
  assert.ok(game.player.z > 4.49, 'Should slide along the wall')
  assert.ok(distance(game.player, game.enemy) < 1.05)
  assert.ok(!visible(game.player, game.enemy))
  game.update(dt, idle)
  assert.equal(game.phase, 'collect')
})

test('the direction marker leaves body clearance around a doorway corner', () => {
  const game = new Run(() => 0)
  Object.assign(game.player, { x: -3.80001, z: 10.47 })
  const { at, goal } = game.directions()
  assert.ok(!clear(game.player, goal, 0.319))
  assert.ok(clear(game.player, at, 0.319))
})

test('a complete run wins through normal movement and interaction at 60 Hz', () => {
  // Fix only the draws. The pursuer, stamina, collisions and clock all run live.
  const draws = [0, 0.3, 0, 0, 0, 0]
  const game = new Run(() => draws.shift())
  const events = []
  game.event = (event) => events.push(event)
  game.interact()
  let route = []
  for (let frame = 0; frame < 180 / dt && !game.over; frame++) {
    if (['pickup', 'restore', 'escape'].includes(game.action())) {
      // Allow 400 ms for a player to notice and press the interact button.
      for (let i = 0; i < 24; i++) game.update(dt, idle)
      game.interact()
      route = []
      continue
    }
    if (!route.length) {
      const direction = game.directions()
      assert.ok(direction?.route.length, `No route during ${game.phase}`)
      route = direction.route.slice()
    }
    while (route.length > 1 && distance(game.player, route[0]) < 0.08) route.shift()
    walkToward(game, route[0], game.mode === 'chase')
  }
  assert.equal(game.phase, 'won')
  assert.equal(game.collected, 3)
  assert.ok(game.modules.every((m) => m.taken))
  assert.deepEqual(
    events.filter((e) => !['alert', 'search'].includes(e)),
    ['power', 'pickup', 'pickup', 'pickup', 'restore', 'win'],
  )
  const finalTime = game.time
  game.update(dt, idle)
  assert.equal(game.time, finalTime)
})
