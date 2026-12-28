import { exit, patrolPoints, router, spawn, zones, type Point } from './layout.ts'
import { clamp, clear, distance, length, move, path, visible, wrap } from './navigation.ts'

export type Phase = 'power' | 'collect' | 'restore' | 'escape' | 'lost' | 'won'
export type Mode = 'sleep' | 'patrol' | 'chase' | 'search'
export type Signal = Point & { taken: boolean }
export type Effect = 'power' | 'pickup' | 'restore' | 'win' | 'lose' | 'alert' | 'search' | 'locked'
export type Action = 'power' | 'pickup' | 'restore' | 'escape' | 'incomplete' | 'locked'
export type Motion = { forward: number; right: number; run: boolean }

export class Run {
  player = { ...spawn, yaw: 0, pitch: -0.23 }
  enemy = { x: 0, z: -12.85, yaw: 0 }
  mode: Mode = 'sleep'
  phase: Phase = 'power'
  modules: Signal[] = []
  collected = 0
  time = 0
  stamina = 1
  exhausted = false
  playerSpeed = 0
  enemySpeed = 0
  event: (e: Effect) => void = () => {}
  private patrol = 0
  private missing = 0
  private searchTime = 0
  private lastSeen: Point = { ...spawn }
  private route: Point[] = []
  private reroute = 0
  private lastGoal?: Point
  constructor(random = Math.random) {
    const deck = zones.slice()
    // One uplink per suite, with one of the four suites empty each run.
    for (let i = 0; i < 3; i++) {
      const zone = deck.splice(Math.floor(random() * deck.length), 1)[0]
      this.modules.push({ ...zone[Math.floor(random() * zone.length)], taken: false })
    }
  }
  get over() {
    return this.phase === 'won' || this.phase === 'lost'
  }
  nearModule() {
    return this.modules.find((m) => !m.taken && distance(this.player, m) < 1.86 && clear(this.player, m))
  }
  action(): Action | undefined {
    const p = this.player
    if (this.phase === 'collect' && this.nearModule()) return 'pickup'
    if (distance(p, router) < 2.42 && visible(p, router)) {
      if (this.phase === 'power' || this.phase === 'restore') return this.phase
      if (this.phase === 'collect') return 'incomplete'
    }
    if (distance(p, exit) < 2.2 && visible(p, exit)) return this.phase === 'escape' ? 'escape' : 'locked'
  }
  interact() {
    if (this.over) return
    const a = this.action()
    if (a === 'power') {
      this.mode = 'patrol'
      this.phase = 'collect'
      this.event('power')
    } else if (a === 'pickup') {
      this.nearModule()!.taken = true
      if (++this.collected === 3) this.phase = 'restore'
      this.event('pickup')
    } else if (a === 'restore') {
      this.phase = 'escape'
      this.stamina = 1
      this.exhausted = false
      this.event('restore')
    } else if (a === 'escape') {
      this.phase = 'won'
      this.event('win')
    } else this.event('locked')
  }
  // Directions guide players towards the next accessible doorway, not through walls.
  directions() {
    const a = this.player
    const goals: Point[] =
      this.phase === 'collect'
        ? this.modules.filter((m) => !m.taken)
        : this.phase === 'escape'
          ? [{ x: 0, z: exit.z - 0.87 }]
          : [
              { x: 0, z: 10.45 },
              { x: 0, z: 7.95 },
            ]
    let best = Infinity,
      route: Point[] = [],
      goal: Point | undefined
    for (const g of goals) {
      const via = path(a, g)
      const score = length(a, via) * (g === this.lastGoal ? 0.91 : 1)
      if (score < best) {
        best = score
        route = via
        goal = g
      }
    }
    this.lastGoal = goal
    if (!goal) return
    let at = route[0]
    for (const b of route) {
      if (distance(a, at) > 1.3 || !clear(a, b, 0.319)) break
      at = b
    }
    return { goal, at, route, meters: length(a, route) }
  }
  update(dt: number, input: Motion) {
    if (this.over) return
    if (this.phase !== 'power') this.time += dt
    const { forward: f, right: r } = input
    const p = this.player,
      c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    const mag = Math.hypot(f, r)
    const run = input.run && !this.exhausted && mag > 0.1
    this.stamina = clamp(this.stamina + dt * (run ? -0.136 : 0.091), 0, 1)
    if (this.stamina <= 0) this.exhausted = true
    if (this.stamina > 0.28) this.exhausted = false
    const speed = (run ? 3.17 : 1.5) / Math.max(1, mag)
    const oldX = p.x,
      oldZ = p.z
    move(p, (f * s + r * c) * dt * speed, (-f * c + r * s) * dt * speed)
    this.playerSpeed = Math.hypot(p.x - oldX, p.z - oldZ) / dt
    if (this.mode !== 'sleep') this.think(dt)
  }
  private think(dt: number) {
    const p = this.player,
      e = this.enemy
    const d = distance(e, p)
    const angle = Math.atan2(p.x - e.x, p.z - e.z)
    const los = d < 14 && visible(e, p)
    const sees =
      los &&
      (this.mode === 'chase' ||
        d < 4.2 ||
        Math.abs(wrap(angle - e.yaw)) < 1.04 ||
        (this.playerSpeed > 3 && d < 9))
    if (sees && d < 1.05 && clear(e, p, 0.015)) {
      this.phase = 'lost'
      this.event('lose')
      return
    }
    if (sees) {
      if (this.mode !== 'chase') {
        this.mode = 'chase'
        this.event('alert')
        this.reroute = 0
      }
      this.missing = 0
      this.lastSeen = { x: p.x, z: p.z }
    } else if (this.mode === 'chase') {
      this.missing += dt
      if (this.missing > 1.46 || distance(e, this.lastSeen) < 0.25) {
        this.mode = 'search'
        this.searchTime = 0
        this.event('search')
        this.reroute = 0
      }
    }
    let target: Point
    if (this.mode === 'patrol') {
      if (distance(e, patrolPoints[this.patrol]) < 0.32) {
        this.patrol = (this.patrol + 1) % patrolPoints.length
        this.reroute = 0
      }
      target = patrolPoints[this.patrol]
    } else {
      target = this.lastSeen
      if (this.mode === 'search' && (distance(e, target) < 0.35 || this.searchTime > 0)) {
        this.searchTime += dt
        e.yaw += dt * (this.searchTime < 1.55 ? 1.32 : -1.52)
        this.enemySpeed = 0
        if (this.searchTime > 4.5) {
          this.mode = 'patrol'
          this.reroute = 0
          // Pick a nearby junction, then resume the patrol loop.
          let best = Infinity
          patrolPoints.forEach((v, i) => {
            const cost = distance(v, e)
            if (cost > 2 && cost < best) {
              this.patrol = i
              best = cost
            }
          })
        }
        return
      }
    }
    this.reroute -= dt
    if (this.reroute <= 0 || this.route.length === 0) {
      this.reroute = this.mode === 'chase' ? 0.22 : 1
      this.route = path(e, target)
    }
    const step = this.route[0]
    this.enemySpeed = 0
    if (!step) return
    const remaining = distance(e, step)
    const speed = this.mode === 'chase' ? 1.84 : this.mode === 'search' ? 1.37 : 1.04
    const bearing = Math.atan2(step.x - e.x, step.z - e.z)
    e.yaw += clamp(wrap(bearing - e.yaw), -dt * 6, dt * 6)
    const amount = Math.min(remaining, speed * dt)
    if (amount > 0.00001) {
      move(e, Math.sin(bearing) * amount, Math.cos(bearing) * amount)
      this.enemySpeed = amount / dt
    }
    if (remaining <= amount + 0.00001) this.route.shift()
  }
}
