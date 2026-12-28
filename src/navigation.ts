import { solids, occluders, type Point, type Box } from './layout.ts'

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max))
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

// Slab test shared by sight lines, interactions and path shortcuts.
export function clear(a: Point, b: Point, r = 0, boxes: Box[] = solids, ignore?: Point) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  for (const box of boxes) {
    if (ignore && box.x === ignore.x && box.z === ignore.z) continue
    const w = box.w * 0.5 + r,
      d = box.d * 0.5 + r,
      x = box.x - a.x,
      z = box.z - a.z
    if (Math.abs(x) > w + Math.abs(dx) || Math.abs(z) > d + Math.abs(dz)) continue
    let s = 0,
      e = 1
    if (Math.abs(dx) < 1e-8) {
      if (Math.abs(x) > w) continue
    } else {
      const t1 = (x - w) / dx,
        t2 = (x + w) / dx
      s = Math.max(s, Math.min(t1, t2))
      e = Math.min(e, Math.max(t1, t2))
      if (s > e) continue
    }
    if (Math.abs(dz) < 1e-8) {
      if (Math.abs(z) > d) continue
    } else {
      const t1 = (z - d) / dz,
        t2 = (z + d) / dz
      s = Math.max(s, Math.min(t1, t2))
      e = Math.min(e, Math.max(t1, t2))
      if (s > e) continue
    }
    return false
  }
  return true
}
export const visible = (a: Point, b: Point) => clear(a, b, 0, occluders)

// Axis separation gives stable sliding against shelves and door jambs.
export function move(p: Point, dx: number, dz: number, r = 0.32) {
  for (const axis of ['x', 'z'] as const) {
    const delta = axis === 'x' ? dx : dz
    if (!delta) continue
    p[axis] += delta
    for (const b of solids) {
      if (Math.abs(p.x - b.x) >= r + b.w * 0.5 || Math.abs(p.z - b.z) >= r + b.d * 0.5) continue
      p[axis] = b[axis] - Math.sign(delta) * (r + 0.00001 + (axis === 'x' ? b.w : b.d) / 2)
    }
  }
}

// Static visibility graph. Routes use the same expanded obstacles as movement.
const corners: Point[] = []
const radius = 0.321
for (const b of solids)
  for (const u of [-1, 1])
    for (const v of [-1, 1]) {
      const p = { x: b.x + u * (b.w * 0.5 + 0.4), z: b.z + v * (b.d * 0.5 + 0.4) }
      if (Math.abs(p.x) < 17.55 && Math.abs(p.z) < 15.55 && clear(p, p, radius)) corners.push(p)
    }
const count = corners.length
const nextHop = new Int16Array(count * count).fill(-1)
const lengths = new Float32Array(count * count).fill(Infinity)
for (let i = 0; i < count; i++) {
  lengths[i * count + i] = 0
  for (let j = 0; j < i; j++) {
    if (!clear(corners[i], corners[j], radius)) continue
    lengths[i * count + j] = lengths[j * count + i] = distance(corners[i], corners[j])
    nextHop[i * count + j] = j
    nextHop[j * count + i] = i
  }
}
for (let k = 0; k < count; k++)
  for (let i = 0; i < count; i++) {
    const ik = i * count + k,
      a = lengths[ik]
    if (a === Infinity || i === k) continue
    for (let j = 0; j < count; j++) {
      const ij = i * count + j,
        via = a + lengths[k * count + j]
      if (via + 0.0001 < lengths[ij]) {
        lengths[ij] = via
        nextHop[ij] = nextHop[ik]
      }
    }
  }

export function path(a: Point, b: Point): Point[] {
  const r = 0.319
  if (clear(a, b, r)) return [b]
  let best = Infinity,
    from = -1,
    to = -1
  const ends: number[] = []
  for (let i = 0; i < count; i++) if (clear(b, corners[i], r)) ends.push(i)
  for (let i = 0; i < count; i++) {
    const d = distance(a, corners[i])
    if (d >= best || !clear(a, corners[i], r)) continue
    for (const j of ends) {
      const len = d + lengths[i * count + j] + distance(b, corners[j])
      if (len < best) {
        best = len
        from = i
        to = j
      }
    }
  }
  if (from < 0) return []
  const route = [corners[from]]
  while (from !== to && route.length < count) {
    from = nextHop[from * count + to]
    if (from < 0) return []
    route.push(corners[from])
  }
  route.push(b)
  return route
}
export function length(a: Point, route: Point[]) {
  if (!route.length) return Infinity
  let d = 0
  for (const b of route) {
    d += distance(a, b)
    a = b
  }
  return d
}
