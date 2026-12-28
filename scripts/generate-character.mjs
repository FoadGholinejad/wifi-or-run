/**
 * Generate the fictional supervisor with node scripts/generate-character.mjs.
 * All coordinates are metres in the bind pose, +Z is forward. Each moving part
 * is one indexed mesh (except the illuminated button). No textures required.
 */
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mkdir, writeFile } from 'node:fs/promises'

const V = (x, y, z) => new T.Vector3(x, y, z)
const tau = Math.PI * 2
const palette = {
  suit: 0x184954,
  dark: 0x10333d,
  lapel: 0x246071,
  shirt: 0xfff4d8,
  hair: 0x241921,
  streak: 0x483139,
  skin: 0xf3a764,
  frame: 0x1b141d,
  gold: 0xe9a33b,
  silk: 0xd62428,
}
const { suit, dark, lapel, shirt, hair, streak, skin, frame, gold, silk } = palette
const rig = new T.Group()
rig.name = 'Supervisor'
const batches = []
let batch
function joint(parent, name, x, y, z, assembly = name, glow = false) {
  const part = new T.Group()
  part.name = name
  const origin = V(x, y, z)
  part.position.copy(origin).sub(parent.getWorldPosition(V()))
  parent.add(part)
  batches.push((batch = { part, origin, assembly, pieces: [], glow }))
  return part
}
function add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  geo.deleteAttribute('uv')
  if (!geo.index) geo = mergeVertices(geo)
  geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)))
  geo.translate(x, y, z)
  const p = geo.attributes.position
  const cols = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; ++i) {
    const c = typeof color === 'function' ? color(p.getX(i), p.getY(i), p.getZ(i)) : color
    new T.Color(c).toArray(cols, i * 3)
  }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3))
  batch.pieces.push(geo)
}
function ball(c, x, y, z, a, b, d, rx = 0, ry = 0, rz = 0, res = 12) {
  add(new T.SphereGeometry(1, res, Math.ceil(res * 0.68)).scale(a, b, d), c, x, y, z, rx, ry, rz)
}
function block(c, x, y, z, a, b, d, r, rx = 0, ry = 0, rz = 0) {
  add(new RoundedBoxGeometry(a, b, d, 1, r), c, x, y, z, rx, ry, rz)
}
function wire(c, path, r, steps = 7, sides = 6) {
  add(new T.TubeGeometry(new T.CatmullRomCurve3(path.map((q) => V(...q))), steps, r, sides, false), c)
}
// Smooth indexed grids. Wrap the columns to keep normals continuous at the seam.
function grid(c, steps, rings, point, wrap = true) {
  const xyz = [],
    faces = []
  const stride = wrap ? steps : steps + 1
  for (let i = 0; i <= rings; ++i)
    for (let j = 0; j < stride; ++j) {
      xyz.push(...point(i, j, j / steps))
      if (i === rings || j === steps) continue
      const a = i * stride + j,
        b = i * stride + ((j + 1) % stride)
      faces.push(a, b, a + stride, b, b + stride, a + stride)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  add(geo, c)
}
// Elliptical sections, specified from bottom to top.
function lathe(c, profile, sides = 28) {
  grid(c, sides, profile.length - 1, (i, j, u) => {
    const [y, a, b, z = 0, x = 0] = profile[i]
    return [x + a * Math.sin(tau * u), y, z + b * Math.cos(tau * u)]
  })
}
function sweep(c, rows, sides = 10, quality = 2) {
  const path = new T.CatmullRomCurve3(rows.map(([x, y, z]) => V(x, y, z)))
  const n = (rows.length - 1) * quality
  const frames = path.computeFrenetFrames(n, false)
  grid(c, sides, n, (i, j, u) => {
    const t = i / n
    const f = path.getUtoTmapping(t) * (rows.length - 1)
    const k = Math.min(rows.length - 2, Math.floor(f))
    const r = T.MathUtils.lerp(rows[k][3], rows[k + 1][3], f - k)
    return path
      .getPointAt(t)
      .addScaledVector(frames.normals[i], -Math.cos(tau * u) * r)
      .addScaledVector(frames.binormals[i], -Math.sin(tau * u) * r)
      .toArray()
  })
}
function drape(c, profile, rows, offset, depth = 0, n = 8) {
  grid(
    c,
    n,
    rows.length - 1,
    (i, j, u) => {
      const [y, a, b] = rows[i]
      const x = T.MathUtils.lerp(a, b, u)
      const k = Math.max(
        1,
        profile.findIndex((p) => p[0] >= y),
      )
      const [y0, w0, r0, z0 = 0] = profile[k - 1],
        [y1, w1, r1, z1 = 0] = profile[k]
      const t = (y - y0) / (y1 - y0)
      const r = T.MathUtils.lerp(r0, r1, t),
        w = T.MathUtils.lerp(w0, w1, t)
      const z = T.MathUtils.lerp(z0, z1, t) + r * Math.sqrt(Math.max(0, 1 - (x / w) ** 2))
      return [x, y, z + offset + depth * Math.sin(Math.PI * u)]
    },
    false,
  )
}

const hip = joint(rig, 'Hip', 0, 0.603, 0, 'body')
ball(dark, 0, 0.604, -0.012, 0.29, 0.135, 0.211, 0, 0, 0, 18)
for (const s of [-1, 1]) {
  const x = 0.149 * s
  const leg = joint(hip, 'Thigh' + (s < 0 ? 'R' : 'L'), x, 0.597, 0, 'leg' + s)
  lathe(
    dark,
    [
      [0.298, 0.072, 0.062, 0.002, x],
      [0.316, 0.092, 0.093, 0.003, x],
      [0.35, 0.106, 0.106, 0.012, x],
      [0.385, 0.102, 0.107, 0, x],
      [0.52, 0.128, 0.139, 0, x],
      [0.626, 0.131, 0.148, 0, x],
      [0.7, 0.023, 0.023, 0, x],
    ],
    14,
  )
  const shin = joint(leg, 'Shin' + (s < 0 ? 'R' : 'L'), x, 0.349, 0.008, 'leg' + s)
  lathe(
    suit,
    [
      [0.095, 0.064, 0.067, -0.01, x],
      [0.115, 0.11, 0.114, -0.01, x],
      [0.151, 0.114, 0.117, -0.01, x],
      [0.176, 0.099, 0.098, -0.01, x],
      [0.286, 0.091, 0.092, -0.008, x],
      [0.34, 0.101, 0.104, 0.01, x],
      [0.377, 0.094, 0.091, 0.01, x],
      [0.399, 0.068, 0.068, 0.01, x],
      [0.41, 0.006, 0.006, 0, x],
    ],
    14,
  )
  lathe(
    dark,
    [
      [0.114, 0.112, 0.116, -0.01, x],
      [0.123, 0.114, 0.119, -0.01, x],
      [0.137, 0.115, 0.118, -0.01, x],
    ],
    14,
  )
  // Patent-leather shoes with contrasting welt.
  joint(shin, 'Foot' + (s < 0 ? 'R' : 'L'), x, 0.11, 0, 'leg' + s)
  const heel = x + 0.007 * s
  lathe(
    0x17121c,
    [
      [0, 0.001, 0.001, 0.052, heel],
      [0.003, 0.094, 0.162, 0.052, heel],
      [0.014, 0.115, 0.182, 0.052, heel],
      [0.037, 0.119, 0.187, 0.052, heel],
      [0.049, 0.113, 0.182, 0.052, heel],
      [0.056, 0.097, 0.166, 0.052, heel],
      [0.087, 0.102, 0.165, 0.052, heel],
      [0.103, 0.097, 0.146, 0.043, heel],
      [0.134, 0.088, 0.106, 0.015, heel],
      [0.17, 0.071, 0.061, -0.012, heel],
    ],
    18,
  )
  lathe(
    0x603e30,
    [
      [0.039, 0.119, 0.186, 0.052, heel],
      [0.047, 0.118, 0.185, 0.052, heel],
    ],
    18,
  )
  for (let i = 0; i < 2; ++i) {
    const y = 0.114 - 0.011 * i,
      z = 0.137 + 0.026 * i
    wire(
      0x594347,
      [
        [heel - 0.054, y - 0.008, z],
        [heel, y + 0.002, z],
        [heel + 0.054, y - 0.008, z],
      ],
      0.005,
      4,
    )
  }
}

const spine = joint(hip, 'Spine', 0, 0.61, 0, 'body')
const coat = [
  [0.495, 0.012, 0.012, 0.041],
  [0.5, 0.293, 0.234, 0.041],
  [0.515, 0.33, 0.267, 0.043],
  [0.563, 0.348, 0.277, 0.043],
  [0.64, 0.36, 0.282, 0.043],
  [0.741, 0.363, 0.284, 0.043],
  [0.84, 0.352, 0.277, 0.04],
  [0.962, 0.332, 0.255, 0.033],
  [1.055, 0.348, 0.234, 0.02],
  [1.124, 0.361, 0.215, 0.008],
  [1.18, 0.318, 0.183, 0],
  [1.235, 0.195, 0.152, 0],
  [1.255, 0.032, 0.02, 0],
]
lathe(suit, coat)
wire(
  dark,
  coat.slice(2, -1).map(([y, a, b, z]) => [0, y, z - b]),
  0.0035,
  16,
)
wire(
  lapel,
  coat.slice(2, -1).map(([y, a, b, z]) => [0.007, y, z - b]),
  0.0035,
  16,
)
const yoke = []
for (let i = -16; i <= 16; i++) {
  const x = 0.019 * i
  const y = 1.078 + 0.051 * (i / 16) ** 2
  const t = (y - 1.055) / 0.069
  const z = 0.02 - 0.012 * t - (0.234 - 0.019 * t) * Math.sqrt(1 - (x / (0.348 + 0.013 * t)) ** 2)
  yoke.push([x, y, z])
}
wire(dark, yoke, 0.004, 32)
lathe(
  skin,
  [
    [1.18, 0.124, 0.105],
    [1.28, 0.162, 0.147],
    [1.42, 0.148, 0.142, 0.019],
  ],
  18,
)
drape(
  shirt,
  coat,
  [
    [0.858, -0.01, 0.01],
    [0.962, -0.082, 0.082],
    [1.055, -0.126, 0.126],
    [1.124, -0.153, 0.153],
    [1.18, -0.171, 0.171],
    [1.235, -0.127, 0.127],
  ],
  0.008,
  0.003,
)
for (const s of [-1, 1]) {
  const sideRows = (rows) => rows.map(([y, x1, x2]) => (s < 0 ? [y, -x2, -x1] : [y, x1, x2]))
  drape(
    lapel,
    coat,
    sideRows([
      [0.735, 0, 0.003],
      [0.84, 0.045, 0.095],
      [0.962, 0.073, 0.186],
      [1.047, 0.108, 0.247],
      [1.078, 0.123, 0.192],
    ]),
    0.011,
    0.012,
  )
  drape(
    lapel,
    coat,
    sideRows([
      [1.05, 0.112, 0.121],
      [1.085, 0.129, 0.232],
      [1.129, 0.151, 0.208],
      [1.177, 0.141, 0.184],
      [1.214, 0.139, 0.168],
    ]),
    0.015,
    0.009,
  )
  drape(
    0xfcf1da,
    coat,
    sideRows([
      [1.059, 0.09, 0.093],
      [1.122, 0.027, 0.134],
      [1.18, 0.02, 0.169],
      [1.223, 0.012, 0.138],
    ]),
    0.022,
    0.008,
  )
  drape(
    dark,
    coat,
    sideRows([
      [0.59, 0.18, 0.283],
      [0.63, 0.18, 0.293],
      [0.65, 0.18, 0.289],
    ]),
    0.009,
    0.007,
  )
  drape(
    lapel,
    coat,
    sideRows([
      [0.616, 0.18, 0.293],
      [0.642, 0.18, 0.293],
      [0.653, 0.18, 0.289],
    ]),
    0.015,
    0.007,
  )
}
drape(
  silk,
  coat,
  [
    [0.852, -0.002, 0.002],
    [0.915, -0.048, 0.048],
    [0.976, -0.043, 0.043],
    [1.05, -0.027, 0.027],
    [1.108, -0.023, 0.023],
  ],
  0.022,
  0.014,
)
ball(0xe82e28, 0, 1.103, 0.262, 0.048, 0.045, 0.039)
for (const y of [0.612, 0.76]) {
  ball(0x43271c, 0, y, 0.329, 0.024, 0.024, 0.011)
  ball(gold, 0, y, 0.339, 0.019, 0.019, 0.007)
}
// Brass Wi-Fi insignia.
ball(0x592f19, 0.202, 0.943, 0.244, 0.065, 0.065, 0.022, 0, 0.53, 0, 16)
ball(gold, 0.207, 0.943, 0.255, 0.059, 0.059, 0.017, 0, 0.53, 0, 16)
ball(0x68351b, 0.214, 0.919, 0.273, 0.009, 0.009, 0.007, 0, 0, 0, 8)
for (let i = 0; i < 2; ++i) {
  const w = 0.018 + 0.013 * i,
    y = 0.934 + 0.011 * i
  wire(
    0x68351b,
    [
      [0.214 - w, y, 0.273 + 0.58 * w],
      [0.214, y + 0.009 + 0.005 * i, 0.274],
      [0.214 + w, y, 0.273 - 0.58 * w],
    ],
    0.0048,
  )
}
const head = joint(spine, 'Head', 0, 1.26, 0.019, 'head')
const face = [
  [1.199, 0.008, 0.007, 0.074],
  [1.218, 0.16, 0.134, 0.074],
  [1.256, 0.254, 0.222, 0.06],
  [1.312, 0.31, 0.278, 0.047],
  [1.39, 0.367, 0.33, 0.041],
  [1.475, 0.388, 0.351, 0.032],
  [1.556, 0.392, 0.351, 0.023],
  [1.617, 0.383, 0.343, 0.012],
  [1.703, 0.377, 0.34, 0.007],
  [1.775, 0.365, 0.329, 0.004],
  [1.848, 0.344, 0.311, 0.002],
  [1.905, 0.309, 0.282],
  [1.956, 0.264, 0.245],
  [1.993, 0.218, 0.2],
  [2.026, 0.155, 0.137],
  [2.045, 0.087, 0.078],
  [2.052, 0.002, 0.002],
]
lathe(
  (x, y, z) => {
    const blush = Math.max(
      0,
      1 - Math.hypot((Math.abs(x) - 0.253) / 0.145, (y - 1.49) / 0.116, (z - 0.31) / 0.172),
    )
    const shade = T.MathUtils.smoothstep(y, 1.18, 1.6)
    return new T.Color(0xc76645).lerp(new T.Color(skin), shade).lerp(new T.Color(0xec6043), blush)
  },
  face,
  40,
)
// A narrow fringe at the nape, wrapping around to the temples.
for (let i = 0; i <= 16; i++) {
  const t = (i * Math.PI) / 16,
    wave = 0.019 * Math.sin(6.7 * i)
  const a = Math.cos(t),
    b = Math.sin(t)
  sweep(
    i % 4 === 0 ? 0x36222b : hair,
    [
      [0.361 * a - 0.028, 1.627 + wave, -0.316 * b, 0.055],
      [0.355 * a, 1.595 + wave, -0.318 * b, 0.061],
      [0.362 * a + 0.015, 1.539 + wave, -0.307 * b, 0.056],
      [0.35 * a + 0.042, 1.458 + wave, -0.285 * b, 0.012],
    ],
    8,
  )
}
for (const s of [-1, 1]) {
  // Oversized ears with recessed cartilage.
  ball(0xeb8451, 0.388 * s, 1.534, 0.004, 0.094, 0.126, 0.069, 0, 0, -s * 0.2, 16)
  ball(0x9f4335, 0.413 * s, 1.546, 0.056, 0.046, 0.078, 0.016, 0, 0, -s * 0.19)
  ball(0xff9a62, 0.399 * s, 1.513, 0.071, 0.036, 0.034, 0.021)
  // Receding hairline and swept sideburns.
  ball(hair, 0.345 * s, 1.695, -0.049, 0.057, 0.168, 0.192, -0.37, s * 0.051, 0, 16)
  for (let i = 0; i < 4; i++) {
    const y = 1.585 + i * 0.054
    sweep(i === 2 ? 0x39232a : hair, [
      [0.344 * s, y - 0.035, 0.137, 0.018],
      [0.361 * s, y, 0.092, 0.04],
      [0.426 * s, y + 0.04, -0.015, 0.06],
      [0.47 * s, y + 0.093, -0.126, 0.04],
      [(0.49 - i * 0.009) * s, y + 0.148, -0.167, 0.002],
    ])
    wire(
      streak,
      [
        [s * 0.357, y - 0.014, 0.156],
        [s * 0.41, y + 0.071, 0.051],
        [s * 0.482, y + 0.084, -0.035],
        [s * 0.497, y + 0.134, -0.067],
        [s * 0.453, y + 0.155, -0.074],
        [s * 0.439, y + 0.115, -0.058],
      ],
      0.007,
      12,
    )
  }
  sweep(hair, [
    [0.349 * s, 1.57, 0.14, 0.012],
    [0.356 * s, 1.661, 0.122, 0.042],
    [0.35 * s, 1.739, 0.065, 0.044],
    [0.316 * s, 1.789, -0.12, 0.036],
  ])
  // Heavy black round frames with brass hinge pins.
  add(new T.TorusGeometry(0.137, 0.015, 8, 36), frame, s * 0.158, 1.647, 0.412, 0, s * 0.269)
  wire(
    frame,
    [
      [s * 0.286, 1.654, 0.373],
      [s * 0.339, 1.669, 0.291],
      [s * 0.398, 1.655, 0.046],
      [s * 0.4, 1.618, -0.045],
    ],
    0.014,
    9,
  )
  ball(gold, s * 0.293, 1.652, 0.386, 0.011, 0.011, 0.011, 0, 0, 0, 8)
  const glint = []
  for (let i = 0; i < 4; i++) {
    const t = 2.16 + 0.138 * i
    const x = Math.cos(t) * 0.137
    glint.push([s * 0.158 + x * 0.964, 1.647 + Math.sin(t) * 0.137, 0.426 - s * x * 0.269])
  }
  wire(0xae8f71, glint, 0.004, 4)
  // Soft eye bags.
  ball(0xe37449, 0.161 * s, 1.561, 0.32, 0.115, 0.041, 0.046, 0, s * 0.334, 0, 14)
  wire(
    0x532723,
    [
      [s * 0.069, 1.633, 0.356],
      [s * 0.158, 1.613, 0.346],
      [s * 0.247, 1.633, 0.287],
    ],
    0.006,
    9,
  )
  // Forehead folds.
  wire(
    0xc37447,
    [
      [s * 0.032, 1.812, 0.321],
      [s * 0.068, 1.861, 0.298],
      [s * 0.146, 1.88, 0.261],
    ],
    0.004,
    7,
  )
}
wire(
  frame,
  [
    [-0.032, 1.652, 0.447],
    [0, 1.667, 0.454],
    [0.032, 1.652, 0.447],
  ],
  0.014,
)
ball(skin, 0, 1.616, 0.359, 0.059, 0.11, 0.066)
ball(0xfa7443, 0, 1.552, 0.449, 0.099, 0.085, 0.097, 0, 0, 0, 20)
for (const s of [-1, 1]) {
  ball(0xee7645, s * 0.076, 1.529, 0.423, 0.047, 0.044, 0.052)
  ball(0x843423, s * 0.059, 1.506, 0.484, 0.019, 0.011, 0.011)
}
// Sculpted double chin and a broad toothy grin.
ball(0xd77b50, 0, 1.278, 0.273, 0.157, 0.073, 0.072, 0, 0, 0, 18)
const smile = [
  [1.304, -0.008, 0.008],
  [1.317, -0.074, 0.074],
  [1.337, -0.118, 0.118],
  [1.374, -0.157, 0.157],
  [1.408, -0.173, 0.173],
  [1.44, -0.107, 0.107],
]
drape(0xa4422e, face, smile, 0.025, 0.02, 16)
drape(
  0x421920,
  face,
  smile.map(([y, x]) => [y + 0.007, 0.96 * x, -0.96 * x]),
  0.029,
  0.017,
  16,
)
for (const s of [-1, 1])
  for (let i = 0; i < 3; i++) {
    const x = s * (0.021 + 0.041 * i),
      bend = i * i * 0.004
    for (let j = 0; j < 2; j++) {
      const y = 1.35 + 0.042 * j + bend
      block(
        j === 1 ? 0xffedc2 : 0xe7ca95,
        x,
        y,
        0.389 + 0.023 * j - bend * 0.59,
        0.041,
        0.048,
        0.033,
        0.011,
        0.47,
        s * (0.064 + i * 0.115),
        s * i * 0.11,
      )
    }
  }
for (const s of [-1, 1]) {
  joint(head, 'Brow' + (s < 0 ? 'R' : 'L'), s * 0.142, 1.758, 0.383, 'head')
  sweep(
    hair,
    [
      [s * 0.023, 1.72, 0.42, 0.012],
      [s * 0.055, 1.729, 0.415, 0.04],
      [s * 0.132, 1.766, 0.393, 0.049],
      [s * 0.215, 1.818, 0.34, 0.041],
      [s * 0.285, 1.81, 0.272, 0.024],
      [s * 0.315, 1.78, 0.248, 0.001],
    ],
    12,
    3,
  )
  sweep(
    streak,
    [
      [s * 0.119, 1.786, 0.428, 0.001],
      [s * 0.177, 1.822, 0.391, 0.008],
      [s * 0.244, 1.828, 0.345, 0.001],
    ],
    7,
  )
}
joint(head, 'Eyes', 0, 1.638, 0.334, 'head')
for (const s of [-1, 1]) {
  ball(0xfff3d9, s * 0.154, 1.643, 0.334, 0.114, 0.106, 0.086, 0, s * 0.34, 0, 18)
  ball(0x744123, s * 0.125, 1.648, 0.412, 0.053, 0.058, 0.021, 0, s * 0.135, 0, 14)
  ball(0x160e1b, s * 0.122, 1.647, 0.424, 0.037, 0.045, 0.017, 0, s * 0.135, 0, 14)
  ball(0xfffdf3, s * 0.122 - 0.012, 1.664, 0.438, 0.013, 0.013, 0.009, 0, 0, 0, 8)
}
joint(head, 'Whiskers', 0, 1.474, 0.416, 'head')
for (const s of [-1, 1]) {
  sweep(
    hair,
    [
      [s * 0.003, 1.467, 0.423, 0.037],
      [s * 0.072, 1.464, 0.428, 0.062],
      [s * 0.134, 1.457, 0.42, 0.058],
      [s * 0.2, 1.44, 0.397, 0.05],
      [s * 0.26, 1.443, 0.372, 0.038],
      [s * 0.299, 1.477, 0.353, 0.026],
      [s * 0.293, 1.516, 0.35, 0.017],
      [s * 0.262, 1.535, 0.354, 0.012],
      [s * 0.237, 1.521, 0.362, 0.008],
      [s * 0.249, 1.5, 0.367, 0.001],
    ],
    12,
    3,
  )
  sweep(
    streak,
    [
      [s * 0.045, 1.486, 0.48, 0.001],
      [s * 0.113, 1.468, 0.483, 0.008],
      [s * 0.18, 1.45, 0.458, 0.007],
      [s * 0.246, 1.446, 0.415, 0.001],
    ],
    6,
  )
}

const offArm = joint(spine, 'Arm', 0.319, 1.103, 0.005, 'arm')
sweep(
  suit,
  [
    [0.302, 1.191, 0.008, 0.032],
    [0.346, 1.125, 0.005, 0.111],
    [0.388, 1.023, 0.008, 0.103],
    [0.418, 0.86, 0.021, 0.089],
    [0.42, 0.816, 0.02, 0.067],
  ],
  16,
)
joint(offArm, 'Forearm', 0.417, 0.855, 0.02, 'arm')
sweep(
  suit,
  [
    [0.416, 0.92, 0.01, 0.054],
    [0.418, 0.862, 0.015, 0.096],
    [0.429, 0.772, 0.065, 0.089],
    [0.427, 0.672, 0.138, 0.087],
    [0.427, 0.662, 0.145, 0.084],
  ],
  14,
)
for (let i = 0; i < 3; i++)
  ball(gold, 0.51, 0.698 + i * 0.026, 0.126 - i * 0.018, 0.008, 0.01, 0.01, 0, 0, 0, 8)
sweep(
  shirt,
  [
    [0.427, 0.678, 0.136, 0.074],
    [0.427, 0.64, 0.164, 0.073],
    [0.427, 0.623, 0.181, 0.067],
  ],
  14,
)
ball(skin, 0.427, 0.58, 0.205, 0.083, 0.093, 0.092, 0, 0, 0, 14)
for (let i = 0; i < 4; ++i) {
  ball(skin, 0.423, 0.524, 0.135 + i * 0.045, 0.069, 0.059, 0.028)
}
ball(0xed8852, 0.369, 0.588, 0.256, 0.039, 0.065, 0.042, -0.55, 0.14, 0)

const arm = joint(spine, 'RaisedArm', -0.319, 1.108, 0.005, 'raised')
sweep(
  suit,
  [
    [-0.311, 1.186, 0.002, 0.049],
    [-0.377, 1.122, 0.013, 0.115],
    [-0.449, 1.018, 0.071, 0.103],
    [-0.488, 0.938, 0.132, 0.096],
    [-0.49, 0.897, 0.169, 0.069],
  ],
  16,
)
const forearm = joint(arm, 'RaisedForearm', -0.488, 0.943, 0.13, 'raised')
sweep(
  suit,
  [
    [-0.459, 0.962, 0.111, 0.063],
    [-0.486, 0.933, 0.147, 0.105],
    [-0.516, 0.968, 0.24, 0.097],
    [-0.527, 1.009, 0.335, 0.099],
  ],
  16,
)
sweep(
  shirt,
  [
    [-0.526, 1.007, 0.324, 0.08],
    [-0.529, 1.02, 0.351, 0.082],
    [-0.532, 1.035, 0.379, 0.076],
  ],
  14,
)
const wrist = joint(forearm, 'Remote', -0.552, 1.071, 0.448, 'raised')
ball(skin, -0.564, 1.063, 0.409, 0.14, 0.119, 0.093, 0, 0, 0, 14)
// Oversized antique remote.
const X = -0.556
block(0x181b27, X, 1.297, 0.483, 0.247, 0.689, 0.127, 0.039)
block(0x58616b, X, 1.305, 0.501, 0.248, 0.67, 0.057, 0.028)
block(0x272d38, X, 1.303, 0.519, 0.24, 0.666, 0.068, 0.029)
block(0x272d38, X, 1.147, 0.418, 0.183, 0.284, 0.012, 0.005)
for (let i = 0; i < 3; i++)
  wire(
    0x151521,
    [
      [X - 0.047, 1.227 + i * 0.016, 0.41],
      [X + 0.047, 1.227 + i * 0.016, 0.41],
    ],
    0.004,
    1,
  )
block(0x0d1523, X, 1.451, 0.554, 0.207, 0.211, 0.028, 0.018)
ball(0xb59868, X, 1.451, 0.573, 0.092, 0.092, 0.021, 0, 0, 0, 18)
ball(0x511621, X, 1.451, 0.582, 0.084, 0.084, 0.027, 0, 0, 0, 18)
for (let i = 0; i < 3; i++)
  for (let j = 0; j < 3; j++) {
    const c = i === 2 ? [0xde584b, 0xf2bc42, 0x33ccb9][j] : 0x87919b
    ball(c, X + (j - 1) * 0.063, 1.205 + 0.049 * i, 0.557, 0.024, 0.016, 0.014, 0, 0, 0, 8)
  }
wire(
  0xb8bec1,
  [
    [X - 0.073, 1.602, 0.478],
    [X - 0.073, 1.835, 0.478],
  ],
  0.009,
  2,
)
wire(
  0x2d2526,
  [
    [X - 0.073, 1.625, 0.478],
    [X - 0.073, 1.712, 0.478],
  ],
  0.016,
  2,
)
ball(0xb2242d, X - 0.073, 1.843, 0.478, 0.025, 0.025, 0.025)
for (let i = 0; i < 4; i++) {
  const y = 0.984 + 0.044 * i
  sweep(
    i % 2 === 0 ? skin : 0xf39e61,
    [
      [X - 0.08, y, 0.392, 0.032],
      [X - 0.136, y, 0.44, 0.037],
      [X - 0.133, y, 0.532, 0.035],
      [X - 0.087, y, 0.568, 0.032],
      [X - 0.046, y, 0.571, 0.025],
      [X - 0.035, y, 0.57, 0.018],
    ],
    8,
  )
  ball(skin, X - 0.039, y, 0.569, 0.024, 0.024, 0.023, 0, 0, 0, 8)
}
sweep(skin, [
  [X + 0.088, 1.04, 0.416, 0.046],
  [X + 0.134, 1.076, 0.464, 0.047],
  [X + 0.122, 1.134, 0.526, 0.044],
  [X + 0.079, 1.176, 0.559, 0.034],
  [X + 0.052, 1.19, 0.569, 0.002],
])
joint(wrist, 'Power', X, 1.451, 0.594, 'raised', true)
ball(0xff2020, X, 1.451, 0.602, 0.075, 0.075, 0.032, 0, 0, 0, 18)
const arc = []
for (let i = 0; i < 17; i++) {
  const t = (0.18 + 0.1025 * i) * Math.PI
  arc.push([X + Math.sin(t) * 0.04, 1.451 + Math.cos(t) * 0.04, 0.632])
}
wire(0xffd695, arc, 0.0065, 16)
wire(
  0xffd695,
  [
    [X, 1.454, 0.636],
    [X, 1.498, 0.636],
  ],
  0.006,
  2,
)
ball(0x48fff6, X + 0.061, 1.591, 0.553, 0.012, 0.012, 0.006)
wrist.rotation.z = 0.21
// Bake ambient occlusion into vertex colors using orthographic projections of
// each rigid assembly. No runtime SSAO, texture requests or shadow maps needed.
function shade(parts) {
  const geo = mergeGeometries(parts.map((p) => p.geometry))
  const p = geo.attributes.position,
    normals = geo.attributes.normal
  const indices = geo.index.array
  const size = 384,
    samples = 36
  const map = new Float32Array(size * size)
  const occluded = new Float32Array(p.count),
    total = new Float32Array(p.count)
  const xx = new Float32Array(p.count),
    yy = xx.slice(),
    zz = xx.slice()
  geo.computeBoundingSphere()
  const { center, radius } = geo.boundingSphere
  const scale = (size - 3) / (radius * 2)
  for (let k = 0; k < samples; k++) {
    const t = k * 2.39996323,
      y = ((k + 0.5) * 2) / samples - 1,
      r = Math.sqrt(1 - y * y)
    const forward = V(Math.cos(t) * r, y, Math.sin(t) * r)
    const right = V(0, 1, 0).cross(forward).normalize()
    const up = forward.clone().cross(right)
    map.fill(-1e9)
    const vec = V()
    for (let i = 0; i < p.count; i++) {
      vec.fromBufferAttribute(p, i).sub(center)
      xx[i] = vec.dot(right) * scale + size / 2
      yy[i] = vec.dot(up) * scale + size / 2
      zz[i] = vec.dot(forward)
    }
    for (let j = 0; j < indices.length; j += 3) {
      const a = indices[j],
        b = indices[j + 1],
        c = indices[j + 2]
      const dx1 = xx[b] - xx[a],
        dy1 = yy[b] - yy[a],
        dx2 = xx[c] - xx[a],
        dy2 = yy[c] - yy[a]
      const det = dx1 * dy2 - dx2 * dy1
      if (det < 0.001) continue
      const x0 = Math.ceil(Math.min(xx[a], xx[b], xx[c])),
        x1 = Math.max(xx[a], xx[b], xx[c])
      const y0 = Math.ceil(Math.min(yy[a], yy[b], yy[c])),
        y1 = Math.max(yy[a], yy[b], yy[c])
      for (let py = y0; py <= y1; py++)
        for (let px = x0; px <= x1; px++) {
          const s = ((px - xx[a]) * dy2 - (py - yy[a]) * dx2) / det
          const u = ((py - yy[a]) * dx1 - (px - xx[a]) * dy1) / det
          if (s < 0 || u < 0 || s + u > 1) continue
          const z = zz[a] + s * (zz[b] - zz[a]) + u * (zz[c] - zz[a])
          const o = py * size + px
          if (z > map[o]) map[o] = z
        }
    }
    for (let i = 0; i < p.count; i++) {
      const weight = vec.fromBufferAttribute(normals, i).dot(forward)
      if (weight <= 0) continue
      const distance = map[Math.round(yy[i]) * size + Math.round(xx[i])] - zz[i]
      total[i] += weight
      if (distance > 0.0035 / weight) occluded[i] += weight * Math.max(0, 1 - distance * 3)
    }
  }
  let offset = 0
  for (const part of parts) {
    const c = part.geometry.attributes.color
    const colors = new Uint8Array(c.count * 3)
    for (let i = 0; i < c.count; i++) {
      const ao = 1 - (0.77 * occluded[i + offset]) / (total[i + offset] || 1)
      for (let j = 0; j < 3; j++) colors[i * 3 + j] = Math.round(255 * ao * c.array[i * 3 + j])
    }
    part.geometry.setAttribute('color', new T.BufferAttribute(colors, 3, true))
    offset += c.count
  }
}
for (const p of batches) p.geometry = mergeGeometries(p.pieces)
for (const group of new Set(batches.map((b) => b.assembly)))
  shade(batches.filter((b) => b.assembly === group))

const matte = new T.MeshStandardMaterial({ name: 'Enamel', vertexColors: true, roughness: 0.65 })
const lamp = new T.MeshStandardMaterial({
  name: 'Switch',
  vertexColors: true,
  emissive: 0xff2000,
  emissiveIntensity: 0.52,
})
for (const b of batches) {
  b.geometry.translate(-b.origin.x, -b.origin.y, -b.origin.z)
  const mesh = new T.Mesh(b.geometry, b.glow ? lamp : matte)
  mesh.name = b.part.name + 'Shape'
  b.part.add(mesh)
}
rig.updateMatrixWorld(true)
// GLTFExporter uses the browser FileReader API even for embedded binary data.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend?.()
  }
}
const data = await new GLTFExporter().parseAsync(rig, { binary: true, trs: true })
await mkdir(new URL('../public/models/', import.meta.url), { recursive: true })
await writeFile(new URL('../public/models/director.glb', import.meta.url), new Uint8Array(data))
console.log(
  'director.glb',
  data.byteLength,
  'bytes,',
  batches.length,
  'calls,',
  batches.reduce((n, b) => n + b.geometry.index.count / 3, 0),
  'triangles',
)
