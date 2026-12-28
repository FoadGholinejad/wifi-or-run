import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { mkdir, writeFile } from 'node:fs/promises'

// The exporter uses this DOM interface even for untextured binary exports.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const scene = new T.Scene()
const materials = {}
const pi = Math.PI
let seed = 2787
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
const cube = new T.BoxGeometry()
const plane = new T.PlaneGeometry()
let parts = {}
function add(g, color, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0, mat = 'body') {
  const shape = g.clone()
  shape.scale(w, h, d)
  shape.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')))
  shape.translate(x, y, z)
  const rgb = new T.Color(color)
  const attr = new T.BufferAttribute(new Float32Array(shape.attributes.position.count * 3), 3)
  for (let i = 0; i < attr.count; ++i) {
    let a = 1
    if (['body', 'timber'].includes(mat)) {
      // Slight painted edge tint and grounding. Lighting is applied by environment.ts.
      a =
        (0.62 + 0.38 * Math.min(1, shape.attributes.position.getY(i) * 3)) *
        (1 - 0.13 * Math.abs(shape.attributes.normal.getX(i)))
    }
    attr.setXYZ(i, rgb.r * a, rgb.g * a, rgb.b * a)
  }
  shape.setAttribute('color', attr)
  if (!shape.index) shape.setIndex([...Array(attr.count).keys()])
  ;(parts[mat] ??= []).push(shape)
}
function finish(name) {
  const group = new T.Group()
  group.name = name
  scene.add(group)
  for (const [key, list] of Object.entries(parts)) {
    const m = (materials[key] ??= new T.MeshStandardMaterial({
      name: key,
      vertexColors: true,
      roughness: 0.7,
    }))
    const mesh = new T.Mesh(mergeGeometries(list), m)
    group.add(mesh)
  }
  parts = {}
}
const box = (...args) => add(cube, ...args)
const wood = (c, x, y, z, w, h, d) => box(c, x, y, z, w, h, d, 0, 0, 0, 'timber')
const cylinder = (c, x, y, z, rt, rb, h, rx = 0, n = 12) =>
  add(new T.CylinderGeometry(rt, rb, h, n), c, x, y, z, 1, 1, 1, rx)
const ellipse = (...args) => add(new T.SphereGeometry(1, 10, 7), ...args)
const cable = (c, r, points, n = 9) =>
  add(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z))),
      n,
      r,
      5,
      false,
    ),
    c,
    0,
    0,
    0,
  )
const ring = (c, x, y, z, r, thick, rx = 0, ry = 0) =>
  add(new T.TorusGeometry(r, thick, 5, 14), c, x, y, z, 1, 1, 1, rx, ry)
const light = (c, x, y, z, w, h, d) => box(c, x, y, z, w, h, d, 0, 0, 0, 'lit')
const steel = 0x5e676a,
  rail = 0x343b3c,
  dark = 0x1b262b,
  gold = 0xb59459,
  ivory = 0xe0d5b9,
  crt = 0xccc6a9
function desk(router) {
  const w = router ? 2.1 : 2.2,
    d = router ? 0.9 : 1,
    top = router ? 0.86 : 0.8
  wood(0xa67247, 0, top - 0.045, 0, w, 0.09, d)
  box(0x513224, 0, top - 0.103, 0, w - 0.06, 0.03, d - 0.06)
  wood(0x704739, 0, top * 0.52, -d * 0.5 + 0.092, w - 0.22, top - 0.3, 0.045)
  for (const s of [-1, 1]) {
    const x = (w * 0.5 - 0.34) * s
    wood(0x754d34, x, top * 0.5 - 0.016, 0, 0.53, top - 0.146, d - 0.18)
    box(0x392c22, x, 0.056, 0, 0.48, 0.11, d - 0.23)
    for (let i = 0; i < 3; ++i) {
      const y = top - 0.224 - 0.19 * i,
        z = d * 0.5 - 0.08
      wood(0xa06b45, x, y, z, 0.49, 0.172, 0.042)
      box(0x5a3627, x, y, z + 0.03, 0.17, 0.029, 0.012)
      box(gold, x, y + 0.012, z + 0.046, 0.17, 0.025, 0.042)
      if (!i) cylinder(rail, x + 0.18, y, z + 0.026, 0.016, 0.016, 0.011, pi * 0.5, 8)
    }
  }
  if (router) return
  // 1990s beige CRT, side vents, tinted screen and keyboard.
  box(0x827e68, -0.23, 0.827, -0.106, 0.48, 0.054, 0.36)
  cylinder(crt, -0.23, 0.89, -0.106, 0.147, 0.21, 0.093)
  box(0xa3a18a, -0.23, 1.173, -0.224, 0.502, 0.394, 0.364)
  box(ivory, -0.23, 1.185, -0.04, 0.622, 0.489, 0.219)
  for (let s of [-1, 1])
    for (let i = 0; i < 7; ++i)
      box(0x47483d, -0.23 + s * 0.252, 1.29, -0.19 - 0.023 * i, 0.004, 0.079, 0.011)
  box(0x87836c, -0.23, 1.221, 0.07, 0.533, 0.368, 0.009)
  box(dark, -0.23, 1.221, 0.077, 0.508, 0.343, 0.012)
  add(plane, 0xffffff, -0.23, 1.221, 0.084, 0.496, 0.335, 1, 0, 0, 0, 'screen')
  for (let x = 0; x < 3; ++x) box(0x938b73, -0.125 + x * 0.033, 1.003, 0.075, 0.026, 0.018, 0.02)
  light(0xffbf55, -0.012, 1.003, 0.073, 0.018, 0.012, 0.012)
  box(0x8e876f, -0.488, 1.003, 0.073, 0.068, 0.018, 0.012)
  box(crt, -0.219, 0.831, 0.317, 0.589, 0.063, 0.193, 0.112)
  box(0x656556, -0.219, 0.861, 0.317, 0.558, 0.009, 0.169, 0.112)
  for (let y = 0; y < 4; ++y)
    for (let x = 0; x < 13; ++x) {
      if (y === 3 && x > 2 && x <= 6) continue
      const space = y === 3 && x === 2
      box(
        x > 10 ? 0xb7b29a : ivory,
        -0.47 + x * 0.042 + (space ? 0.084 : 0),
        0.88 - y * 0.004,
        0.255 + y * 0.04,
        space ? 0.206 : 0.037,
        0.018,
        0.032,
        0.112,
      )
    }
  ellipse(ivory, 0.202, 0.826, 0.331, 0.056, 0.044, 0.08)
  cable(rail, 0.007, [
    [0.202, 0.819, 0.289],
    [0.3, 0.81, 0.065],
    [0.05, 0.81, -0.32],
    [-0.2, 0.98, -0.38],
  ])
  cable(rail, 0.008, [
    [-0.174, 0.854, 0.229],
    [-0.127, 0.812, 0.126],
    [-0.419, 0.81, -0.326],
    [-0.29, 0.98, -0.38],
  ])
  // An absurd amount of paperwork, with coloured stamp marks.
  for (let i = 0; i < 5; i++) {
    const a = rand() * 0.21
    box(i === 2 ? 0xbca166 : 0xe9dbb9, 0.65, 0.827 + i * 0.045, -0.166, 0.46, 0.042, 0.46, 0, a)
    box(0xb7b1a3, 0.65, 0.812 + i * 0.045, -0.166, 0.465, 0.006, 0.465, 0, a)
  }
  box(0xf0e8d7, 0.6, 0.807, 0.278, 0.301, 0.009, 0.339)
  for (let i = 0; i < 4; i++)
    box(steel, 0.62, 0.814, 0.175 + i * 0.02, 0.17 + 0.048 * rand(), 0.002, 0.007)
  ring(0xb52f33, 0.54, 0.815, 0.324, 0.044, 0.004, pi * 0.5)
  cylinder(0x5c4232, 0.836, 1.06, -0.082, 0.054, 0.054, 0.048)
  cylinder(0x873a2b, 0.836, 1.104, -0.082, 0.03, 0.021, 0.05)
  // Tea glass in a brass carrier and a saucer.
  cylinder(ivory, -0.819, 0.812, 0.213, 0.137, 0.09, 0.024)
  cylinder(0x9e4b22, -0.819, 0.903, 0.213, 0.077, 0.051, 0.157)
  ring(gold, -0.819, 0.974, 0.213, 0.075, 0.008, pi * 0.5)
  cylinder(0x4c200d, -0.819, 0.982, 0.213, 0.067, 0.067, 0.002, 0, 16)
  cylinder(gold, -0.819, 0.853, 0.213, 0.064, 0.048, 0.049)
  ring(gold, -0.906, 0.911, 0.213, 0.047, 0.011)
  // upright colored binders
  for (let i = 0; i < 4; i++) {
    const x = -1.039 + i * 0.091,
      h = 0.335 + 0.043 * rand()
    box([0x795048, 0x293d53, 0x456457, 0x863b2f][i], x, 0.8 + h * 0.5, -0.257, 0.087, h, 0.295)
    box(ivory, x, 0.8 + h * 0.6, -0.108, 0.06, 0.105, 0.004)
    cylinder(rail, x, 0.858, -0.106, 0.014, 0.014, 0.009, pi * 0.5, 8)
  }
}
desk(false)
finish('desk')
desk(true)
finish('routerdesk')

// A repurposed equipment rack with drooping patch cords.
box(rail, 0, 1.071, 0, 1.32, 2.067, 0.602)
box(dark, 0, 1.12, 0.299, 1.237, 1.845, 0.056)
for (const s of [-1, 1]) {
  box(steel, 0.657 * s, 1.075, 0.012, 0.064, 2.118, 0.64)
  box(rail, 0.587 * s, 0.052, 0, 0.09, 0.104, 0.552)
  for (let i = 0; i < 8; i++) box(dark, 0.689 * s, 1.767 + i * 0.03, 0, 0.005, 0.014, 0.373)
}
box(0x798684, 0, 2.154, 0, 1.393, 0.082, 0.64)
for (let i = 0; i < 8; i++) {
  const y = 1.902 - i * 0.208
  box(i % 2 ? 0x566064 : 0x364346, 0, y, 0.324, 1.174, 0.171, 0.037)
  box(0x182528, -0.086, y, 0.341, 0.855, 0.092, 0.008)
  for (let j = 0; j < 12; ++j) box(0x737774, -0.481 + j * 0.068, y, 0.346, 0.012, 0.075, 0.009)
  for (let j = 0; j < 4; ++j)
    light(
      [0x4bffc0, 0x4cffa2, 0xffbc48, 0xfc4930][Math.floor(rand() * 4)],
      0.393 + 0.051 * j,
      y + 0.017,
      0.347,
      0.028,
      0.021,
      0.009,
    )
}
for (let i = 0; i < 13; ++i) {
  const y = 1.902 - (i % 6) * 0.208,
    x1 = -0.492 + rand() * 0.43,
    x2 = 0.317 - rand() * 0.36
  cable([0xb66332, 0xc0ad40, 0x386281, 0x1b242e][i % 4], 0.011, [
    [x1, y, 0.34],
    [x1 + 0.005, y - 0.04, 0.422],
    [(x1 + x2) * 0.5, y - 0.24 - rand() * 0.395, 0.477 + rand() * 0.06],
    [x2, y - 0.26, 0.399],
    [x2, y - 0.208, 0.349],
  ])
}
finish('rack')

for (let i = 0; i < 2; ++i) {
  const x = (i - 0.5) * 0.636,
    hue = i ? 0x667369 : 0x7f8276
  box(hue, x, 0.813, 0, 0.631, 1.602, 0.587)
  box(dark, x, 0.811, 0.293, 0.578, 1.535, 0.012)
  for (let j = 0; j < 4; ++j) {
    const y = 0.244 + j * 0.378,
      z = i !== 1 && j === 2 ? 0.365 : 0.3
    box(hue, x, y, z - 0.039, 0.563, 0.358, 0.122)
    box(gold, x, y + 0.048, z + 0.031, 0.22, 0.077, 0.019)
    box(ivory, x, y + 0.048, z + 0.042, 0.196, 0.059, 0.009)
    box(rail, x, y + 0.053, z + 0.048, 0.123, 0.007, 0.002)
    box(rail, x, y - 0.046, z + 0.048, 0.189, 0.031, 0.047)
    box(0xabbab1, x, y - 0.034, z + 0.064, 0.196, 0.015, 0.028)
  }
}
box(0x535f55, 0, 0.023, 0, 1.275, 0.046, 0.591)
for (let i = 0; i < 3; i++) {
  box(
    i === 1 ? 0xb4a374 : 0xd9cdae,
    -0.277,
    1.646 + i * 0.057,
    -0.027,
    0.511,
    0.054,
    0.42,
    0,
    rand() * 0.31,
  )
}
box(0xd0a368, 0.325, 1.777, -0.011, 0.51, 0.319, 0.469)
box(0x997345, 0.325, 1.805, -0.011, 0.129, 0.277, 0.475)
box(0xab8957, 0.325, 1.909, -0.011, 0.532, 0.078, 0.494)
box(ivory, 0.319, 1.783, 0.239, 0.226, 0.083, 0.01)
finish('files')

for (const s of [-1, 1]) {
  box(rail, 0.943 * s, 0.244, -0.044, 0.072, 0.414, 0.076)
  box(steel, 0.943 * s, 0.039, -0.042, 0.105, 0.072, 0.547)
  box(rail, 0.943 * s, 0.645, -0.219, 0.079, 0.526, 0.063, -0.133)
}
box(steel, 0, 0.373, -0.042, 2.059, 0.078, 0.103)
for (let i = 0; i < 3; i++) {
  const x = (i - 1) * 0.702
  box(0x6a4830, x, 0.428, 0.016, 0.658, 0.067, 0.527)
  box(0x536e69, x, 0.478, 0.02, 0.649, 0.079, 0.517)
  box(0x6a4830, x, 0.758, -0.232, 0.662, 0.478, 0.079, -0.133)
  box(0x516a60, x, 0.762, -0.184, 0.652, 0.458, 0.062, -0.133)
  box(0x50625a, x, 0.981, -0.213, 0.656, 0.021, 0.072, -0.133)
}
for (let i = 0; i < 4; ++i) {
  const x = (i - 1.5) * 0.702
  cable(
    rail,
    0.026,
    [
      [x, 0.378, 0.21],
      [x, 0.684, 0.211],
      [x, 0.681, 0.138],
      [x, 0.687, -0.173],
      [x, 0.535, -0.239],
    ],
    12,
  )
}
finish('bench')

cylinder(0x755039, 0, 0.036, 0, 0.283, 0.263, 0.052, 0, 16)
cylinder(0xa85b40, 0, 0.262, 0, 0.303, 0.208, 0.441, 0, 18)
cylinder(0xc67652, 0, 0.451, 0, 0.322, 0.309, 0.107, 0, 18)
cylinder(0x35271f, 0, 0.509, 0, 0.298, 0.298, 0.025, 0, 18)
for (let i = 0; i < 20; ++i) {
  const a = i * 2.39,
    level = i / 20,
    h = 0.58 + 0.69 * level,
    r = 0.582 - level * 0.32
  const p = (u, v) => [Math.cos(a) * u, v, Math.sin(a) * u]
  const root = p(0.06, 0.501),
    stem = p(0.123, 0.53 + h * 0.44)
  const leafPos = [],
    idx = []
  for (let j = 0; j <= 6; j++) {
    const f = j / 6,
      width = 0.001 + 0.106 * Math.pow(Math.sin(f * pi), 0.8)
    const length = 0.126 + (r - 0.126) * f
    const height = stem[1] + h * (0.58 * f + 0.19 * Math.sin(f * pi)) - (1 - level) * 0.398 * f * f
    for (let k = -1; k <= 1; ++k) {
      const pos = p(length, height + width * 0.329 * Math.abs(k))
      leafPos.push(pos[0] - k * Math.sin(a) * width, pos[1], pos[2] + k * Math.cos(a) * width)
    }
    if (j > 0)
      for (let k = 0; k < 2; k++) {
        const n = (j - 1) * 3 + k
        idx.push(n, n + 1, n + 3, n + 3, n + 1, n + 4)
      }
  }
  cable(0x487134, 0.011, [root, p(0.095, stem[1] * 0.77), stem], 3)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(leafPos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((leafPos.length / 3) * 2), 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  add(geo, [0x376b46, 0x547c3c, 0x578949, 0x478060][i % 4], 0, 0, 0, 1, 1, 1, 0, 0, 0, 'leaf')
}
finish('plant')

function door(exit) {
  const w = exit ? 2.6 : 1.65,
    h = exit ? 2.615 : 2.488
  const leafWidth = exit ? w * 0.5 - 0.09 : w - 0.18
  if (!exit) wood(0x382417, 0, h * 0.5, 0.019, w, h, 0.064)
  wood(0x814828, 0, h - 0.023, 0.074, w + 0.093, 0.106, 0.102)
  for (const s of [-1, 1]) {
    wood(0x713e2b, (w * 0.5 - 0.041) * s, h * 0.5, 0.079, 0.096, h, 0.104)
    wood(0xa96c3f, (w * 0.5 - 0.072) * s, h * 0.5, 0.134, 0.023, h, 0.018)
    if (exit) wood(0x533321, (w * 0.5 - 0.041) * s, h * 0.5, -0.177, 0.098, h, 0.404)
  }
  if (exit) {
    wood(0x543b28, 0, h - 0.041, -0.174, w, 0.097, 0.404)
    box(0xb48b47, 0, 0.014, -0.106, w, 0.028, 0.486)
    finish('exit')
  }
  for (const side of exit ? [-1, 1] : [0]) {
    const x = side * leafWidth * 0.5
    wood(
      exit ? 0x704735 : 0x955734,
      x,
      h * 0.5 - 0.04,
      0.067,
      leafWidth - (exit ? 0.002 : 0.021),
      h - (exit ? 0.067 : 0.129),
      0.066,
    )
    for (const [y, ph] of [
      [0.556, 0.713],
      [1.658, 1.205],
    ]) {
      const fw = leafWidth - 0.253
      wood(0x4f3224, x, y, 0.109, fw, ph, 0.022)
      if (y < 1.0) {
        wood(0x854d2c, x, y, 0.122, fw - 0.095, ph - 0.079, 0.016)
      } else {
        box(exit ? 0x344c51 : 0x779998, x, y, 0.122, fw - 0.095, ph - 0.084, 0.011)
        for (let i = -3; i <= 3; i++)
          box(0x4e6766, x + (i * (fw - 0.103)) / 8, y, 0.13, 0.011, ph - 0.081, 0.004)
        for (let i = -2; i <= 2; ++i)
          box(0x5d7474, x, y + (i * (ph - 0.088)) / 6, 0.13, fw - 0.084, 0.011, 0.004)
      }
      for (const s of [-1, 1]) {
        wood(0xb97844, x + (fw * 0.5 - 0.016) * s, y, 0.132, 0.029, ph, 0.025)
        wood(0xb97844, x, y + s * (ph * 0.5 - 0.017), 0.132, fw, 0.027, 0.025)
      }
    }
    if (exit) {
      const cx = x - side * (leafWidth * 0.5 - 0.124)
      for (let j = 0; j < 2; j++) box(gold, cx, 0.845 + j * 0.456, 0.176, 0.041, 0.044, 0.131)
      box(gold, cx, 1.067, 0.226, 0.045, 0.505, 0.051)
      wood(0x433226, side * 0.009, h * 0.5 - 0.033, 0.033, 0.021, h - 0.058, 0.025)
      finish(side < 0 ? 'exitPanelLeft' : 'exitPanelRight')
    } else {
      const cx = leafWidth * 0.5 - 0.086
      box(gold, cx, 1.047, 0.118, 0.112, 0.275, 0.032)
      cylinder(rail, cx, 0.981, 0.139, 0.017, 0.017, 0.023, pi * 0.5)
      cylinder(gold, cx, 1.119, 0.174, 0.031, 0.031, 0.116, pi * 0.5)
      box(gold, cx - 0.075, 1.121, 0.225, 0.186, 0.035, 0.038)
    }
  }
}
door(false)
finish('door')
door(true)

const data = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: true })
await mkdir('public/models', { recursive: true })
await writeFile('public/models/furniture.glb', new Uint8Array(data))
console.log('Wrote furniture.glb', data.byteLength, 'bytes')
