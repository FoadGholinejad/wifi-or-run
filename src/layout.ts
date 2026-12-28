export type Point = { x: number; z: number }
export type Box = Point & { w: number; d: number }
export type Prop = Point & {
  angle: number
  kind:
    | 'desk'
    | 'rack'
    | 'plant'
    | 'files'
    | 'bench'
    | 'door'
    | 'poster'
    | 'window'
    | 'flag'
    | 'clock'
    | 'rug'
    | 'light'
    | 'routerdesk'
    | 'exit'
  text?: string
}

export const walls: Box[] = []
export const props: Prop[] = []
export const solids: Box[] = []
export const occluders: Box[] = []
export const router = { x: 0, z: 9.2 }
export const exit = { x: 0, z: 15.85 }
export const spawn = { x: 0, z: 11.35 }
const PI = Math.PI
const dimensions: Partial<Record<Prop['kind'], [number, number]>> = {
  desk: [2.2, 1],
  rack: [1.4, 0.65],
  files: [1.3, 0.6],
  plant: [0.58, 0.58],
  bench: [2.2, 0.65],
  routerdesk: [2.1, 0.9],
}
const prop = (kind: Prop['kind'], x: number, z: number, angle = 0, text?: string) => {
  props.push({ kind, x, z, angle, text })
  const size = dimensions[kind]
  if (!size) return
  const [w, d] = Math.abs(Math.sin(angle)) > 0.5 ? [size[1], size[0]] : size
  const box = { x, z, w, d }
  solids.push(box)
  if (kind === 'rack' || kind === 'files') occluders.push(box)
}
function wall(x: number, z: number, w: number, d: number) {
  const box = { x, z, w, d }
  walls.push(box)
  solids.push(box)
  occluders.push(box)
}
wall(0, 16, 36.3, 0.3)
wall(0, -16, 36.3, 0.3)
wall(-18, 0, 0.3, 32)
wall(18, 0, 0.3, 32)
const officeNames = ['بایگانیِ گمشده‌ها', 'امور مشترکین', 'اتاق سرور', 'ادارهٔ قطعی‌ها']
const slogans = ['لطفاً صبر کنید', 'وصل شدن ممنوع', 'سامانه قطع است', 'فردا تشریف بیاورید']
export const zones: Point[][] = []
let n = 0
for (const sx of [-1, 1]) {
  for (const sz of [-1, 1]) {
    const x = (v: number) => sx * v,
      z = (v: number) => sz * v
    const front = sz > 0 ? PI : 0
    const inward = (-sx * PI) / 2
    const add = (kind: Prop['kind'], u: number, v: number, rot = front, text?: string) =>
      prop(kind, x(u), z(v), rot, text)
    wall(x(3.35), z(14.55), 0.26, 2.9)
    wall(x(3.35), z(6.26), 0.26, 8.0)
    wall(x(5.1), z(2.4), 3.7, 0.28)
    wall(x(11.45), z(2.4), 3.55, 0.28)
    wall(x(16.95), z(2.4), 2.1, 0.28)
    // Each suite has three entrances and a hiding spot behind the partition.
    wall(x(10.6), z(9.2), 6.2, 0.25)
    wall(x(10.6), z(n % 2 ? 7.95 : 10.45), 0.26, 2.55)
    add('door', 3.216, 6.53, inward, officeNames[n])
    add('poster', 3.216, 3.8, inward, slogans[n])
    add('window', 17.84, 12.4, inward)
    add('window', 17.84, 6.5, inward)
    add('poster', 11.4, 2.255, front, slogans[(n + 1) % 4])
    add('door', 14.3, 15.84, front, officeNames[(n + 1) % 4])
    add('clock', 9.4, 15.84)
    add('plant', 17.1, 15.1)
    add('plant', 3.97, 3.2)
    add('rug', 5.65, 7.3)
    add('rug', 15.74, 9)
    add('desk', 8.55, 13.43)
    add(n === 2 ? 'rack' : 'files', 6.3, 15.43)
    add(n % 2 ? 'plant' : 'files', 12.15, 15.4)
    add('desk', 12.44, 5.55, -front + PI)
    add('bench', 8.5, 8.7)
    add(n === 2 ? 'rack' : 'desk', 17.27, 8.95, inward)
    add('rack', 4, 8, -inward)
    add(n % 2 ? 'files' : 'rack', 4, 5.75, -inward)
    add('poster', 12.24, 9.33, front + PI, officeNames[n])
    add('rack', 9.29, 9.72, front + PI)
    add('files', 12.67, 9.72, front + PI)
    add('plant', 16.96, 3.4)
    add('flag', 5.42, 15.84)
    zones.push(
      [
        [14.7, 13.72],
        [6.3, 11.46],
        [16.14, 6.18],
        [8.65, 5.8],
        [11.3, 12.3],
      ].map(([u, v]) => ({ x: x(u), z: z(v) })),
    )
    for (const a of [6.8, 14.4]) for (const b of [5.9, 12.7]) add('light', a, b, 0)
    n++
  }
  prop('plant', sx * 2.7, 15.1)
  prop('plant', sx * 2.65, -15.08)
  prop('bench', sx * 2.78, 8.94, (-sx * PI) / 2)
  prop('bench', sx * 2.78, -8.92, (-sx * PI) / 2)
  prop('rug', sx * 8, 0, PI / 2)
  prop('rug', sx * 14, 0, PI / 2)
  prop('window', sx * 17.84, 0, (-sx * PI) / 2)
}
prop('door', 0, -15.84, 0, 'دفتر مدیر کل')
prop('poster', -1.95, -15.84, 0, 'مدیر بیدار است')
prop('flag', 1.9, -15.84)
prop('clock', 0, 15.84, PI)
prop('rug', 0, -10.9)
prop('rug', 0, -4.95)
prop('rug', 0, 4.95)
prop('rug', 0, 11.65)
prop('routerdesk', router.x, router.z)
prop('exit', 0, 15.84, PI, 'خروج')
for (const x of [-14, -7, 0, 7, 14]) prop('light', x, 0, PI / 2)
for (const z of [-12.8, -6.8, 6.8, 12.8]) prop('light', 0, z)
export const patrolPoints = [
  { x: 0, z: 10.95 },
  { x: -5.65, z: 11.5 },
  { x: -8.15, z: 0 },
  { x: -15, z: -0.5 },
  { x: -15, z: -12 },
  { x: -5, z: -11.6 },
  { x: 0, z: -5 },
  { x: 8.25, z: -5.9 },
  { x: 14.8, z: -0.2 },
  { x: 15.15, z: 11.95 },
  { x: 5.5, z: 11.95 },
  { x: 0, z: 5 },
]
