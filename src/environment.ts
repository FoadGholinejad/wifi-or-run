import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import * as paint from './textures.ts'
import type { Box, Prop } from './layout.ts'

const pi = Math.PI
const ceilingY = 3.45
const warm = (p: Prop) =>
  p.kind === 'light' &&
  ((p.x === 0 && p.z < -10) ||
    Math.abs(p.x) === 7 ||
    (Math.abs(p.z) > 10 && Math.abs(p.x) > 4 && p.x > 0 === p.z > 0))
const footprint: Partial<Record<Prop['kind'], [number, number]>> = {
  desk: [2.15, 0.88],
  bench: [2.1, 0.55],
  files: [1.3, 0.62],
  rack: [1.4, 0.64],
  routerdesk: [2, 0.85],
  plant: [0.39, 0.39],
}

// All dividers reach the ceiling. Only omit a model if the rays to all
// four footprint corners cross the interior of a single unbroken divider.
function behindWall(eye: T.Vector3, bounds: T.Box3, walls: Box[]) {
  for (const wall of walls) {
    const horizontal = wall.w > wall.d
    const depth = horizontal ? 'z' : 'x',
      across = horizontal ? 'x' : 'z'
    const plane = wall[depth],
      origin = eye[depth]
    if (origin < plane ? bounds.min[depth] <= plane : bounds.max[depth] >= plane) continue
    const near = (plane - origin) / (bounds.min[depth] - origin)
    const far = (plane - origin) / (bounds.max[depth] - origin)
    const a = eye[across],
      lo = bounds.min[across] - a,
      hi = bounds.max[across] - a
    const half = (horizontal ? wall.w : wall.d) * 0.5 - 0.02
    if (
      a + Math.min(near * lo, far * lo) > wall[across] - half &&
      a + Math.max(near * hi, far * hi) < wall[across] + half
    )
      return true
  }
  return false
}

/** Top-down irradiance and contact occlusion, baked once at level load.
 * This avoids a dynamic light per ceiling fixture, cabinet or CRT.
 */
function lightField(walls: Box[], props: Prop[], low: boolean) {
  const scale = low ? 8 : 12,
    nx = 36 * scale,
    nz = 32 * scale
  const pixels = new Float32Array(nx * nz * 4)
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 1
  const visit = (
    x: number,
    z: number,
    rx: number,
    rz: number,
    fn: (idx: number, dx: number, dz: number) => void,
  ) => {
    const l = Math.max(0, Math.floor((x + 18 - rx) * scale)),
      r = Math.min(nx, Math.ceil((x + 18 + rx) * scale))
    const b = Math.max(0, Math.floor((z + 16 - rz) * scale)),
      t = Math.min(nz, Math.ceil((z + 16 + rz) * scale))
    for (let j = b; j < t; j++)
      for (let i = l; i < r; i++) {
        fn((j * nx + i) * 4, (i + 0.5) / scale - x - 18, (j + 0.5) / scale - z - 16)
      }
  }
  function contact(x: number, z: number, w: number, d: number, shadow: number) {
    visit(x, z, w * 0.5 + 1, d * 0.5 + 1, (i, dx, dz) => {
      const ax = Math.max(0, Math.abs(dx) - w * 0.5),
        az = Math.max(0, Math.abs(dz) - d * 0.5)
      const dist = Math.sqrt(ax * ax + az * az)
      pixels[i + 3] = Math.min(pixels[i + 3], 1 - shadow * Math.exp(-dist * 4.5))
    })
  }
  for (const b of walls) contact(b.x, b.z, b.w, b.d, 0.78)
  function pool(x: number, z: number, radius: number, r: number, g: number, b: number) {
    const size = radius * 3
    visit(x, z, size, size, (i, dx, dz) => {
      const d = (dx * dx + dz * dz) / (radius * radius)
      const k = Math.max(0, 1 / (1 + d) - 0.1) ** 1.5
      pixels[i] += k * r
      pixels[i + 1] += k * g
      pixels[i + 2] += k * b
    })
  }
  for (const p of props) {
    const size = footprint[p.kind]
    if (size) {
      const [w, d] = Math.abs(Math.sin(p.angle)) > 0.5 ? [size[1], size[0]] : size
      contact(p.x, p.z, w, d, p.kind === 'bench' ? 0.67 : 0.89)
    }
    const x = p.x + Math.sin(p.angle) * 0.57,
      z = p.z + Math.cos(p.angle) * 0.57
    switch (p.kind) {
      case 'light':
        if (warm(p)) pool(p.x, p.z, 2.4, 0.99, 0.55, 0.21)
        else pool(p.x, p.z, 2.45, 0.31, 0.77, 0.89)
        break
      case 'window':
        pool(x, z, 2.2, 0.087, 0.23, 0.48)
        break
      case 'desk':
        pool(x, z, 0.8, 0.046, 0.199, 0.122)
        break
      case 'door':
        pool(x, z, 1.52, 0.62, 0.273, 0.067)
        break
      case 'exit':
        pool(x, z, 1.74, 0.06, 0.36, 0.19)
        break
      case 'rack':
        pool(x, z, 0.85, 0.047, 0.18, 0.16)
        break
    }
  }
  const bytes = new Uint8Array(pixels.length)
  for (let i = 0; i < pixels.length; i++) bytes[i] = Math.min(255, Math.round(pixels[i] * 255))
  const t = new T.DataTexture(bytes, nx, nz)
  t.magFilter = t.minFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}

export async function buildEnvironment(scene: T.Scene, walls: Box[], props: Prop[], low: boolean) {
  const [furniture] = await Promise.all([
    new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'models/furniture.glb'),
    document.fonts?.load('850 36px "Vazirmatn Variable"', 'اداره').catch(() => undefined),
  ])
  const field = lightField(walls, props, low)
  const pulse = { value: 1 },
    blackout = { value: 0 }
  scene.background = new T.Color(0x102230)
  scene.fog = new T.FogExp2(0x122a39, 0.057)
  const skyLight = new T.HemisphereLight(0xbde5ff, 0xa07054, 1.03)
  scene.add(skyLight)
  const key = new T.DirectionalLight(0xffdfb8, 0.61)
  key.position.set(-4, 7, 3)
  scene.add(key)
  const rim = new T.DirectionalLight(0x7cc6fa, 0.47)
  rim.position.set(6, 3, -4)
  scene.add(rim)

  function diffuse(map: T.Texture | null = null, floor = false) {
    const m = new T.MeshLambertMaterial({ vertexColors: true, map })
    m.customProgramCacheKey = () => (floor ? 'polishedTerrazzo' : 'room')
    m.onBeforeCompile = (shader) => {
      shader.uniforms.roomTexture = { value: field }
      shader.uniforms.roomFlicker = pulse
      shader.uniforms.roomBlackout = blackout
      shader.vertexShader =
        'varying vec3 vRoomPos;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        vec4 roomVertex = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          roomVertex = instanceMatrix * roomVertex;
        #endif
        vRoomPos=(modelMatrix*roomVertex).xyz;
      `,
        )
      shader.fragmentShader =
        'varying vec3 vRoomPos; uniform sampler2D roomTexture; uniform float roomFlicker,roomBlackout;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          vec2 uvRoom = vRoomPos.xz / vec2(36.,32.)+.5;
          vec4 wash = texture2D(roomTexture, uvRoom);
          float ground = smoothstep(.01,.84, vRoomPos.y);
          float contact = mix(wash.a,1.,ground);
          float bounce = .83 - .42*smoothstep(2.84,3.44,vRoomPos.y);
          // Keep the handheld light intact and dim only the static ambient wash.
          float bright = smoothstep(.16,.76,max(max(wash.r,wash.g),wash.b));
          wash.rgb *= mix(vec3(1.),vec3(.53,.64,.78),roomBlackout*(1.-bright));
          outgoingLight -= reflectedLight.indirectDiffuse*.61;
          outgoingLight += diffuseColor.rgb * wash.rgb * bounce * roomFlicker;
          outgoingLight *= contact;
          ${
            floor
              ? `
            // A blurred virtual image of the overhead lights in the waxed tile.
            vec2 reflectedPos = vRoomPos.xz + (vRoomPos.xz-cameraPosition.xz)
                              * 2.96 / max(cameraPosition.y,.4);
            vec3 mirrored = texture2D(roomTexture,reflectedPos/vec2(36.,32.)+.5).rgb;
            float glint=pow(max(max(mirrored.r,mirrored.g),mirrored.b),4.);
            outgoingLight += glint*mirrored*roomFlicker*wash.a*.31;
          `
              : ''
          }
          #include <opaque_fragment>
        `,
        )
    }
    return m
  }
  const basic = (map: T.Texture | null = null) => new T.MeshBasicMaterial({ map, vertexColors: true })
  const body = diffuse(),
    wall = diffuse(paint.plaster()),
    wood = diffuse(paint.timber())
  const leaves = diffuse()
  leaves.side = T.DoubleSide
  const crt = basic(paint.monitor()),
    lamps = basic(),
    lampsWarm = basic(),
    led = basic()
  const mats: Record<string, T.Material> = {
    body,
    timber: wood,
    lit: led,
    screen: crt,
    leaf: leaves,
  }
  // Furniture has one indexed mesh per material, shared by every placement.
  const transform = new T.Matrix4()
  const cullers: Array<(view: T.Frustum, eye: T.Vector3) => void> = []
  const portal = props.find((p) => p.kind === 'exit')!
  const landing = new T.Group()
  landing.rotation.y = portal.angle
  landing.position.set(portal.x, 0, portal.z)
  scene.add(landing)
  const panels: T.Group[] = []
  for (const group of furniture.scene.children) {
    if (group.name.startsWith('exitPanel')) {
      const panel = new T.Group()
      panel.name = group.name
      for (const child of group.children) {
        const loaded = child as T.Mesh<T.BufferGeometry, T.Material>
        const mesh = new T.Mesh(loaded.geometry, mats[loaded.material.name])
        mesh.castShadow = mesh.receiveShadow = true
        panel.add(mesh)
      }
      panels.push(panel)
      landing.add(panel)
      continue
    }
    const items = props.filter((p) => p.kind === group.name)
    if (!items.length) continue
    const bounds = new T.Box3().setFromObject(group).expandByScalar(0.2)
    const placements = items.map((p) => {
      const matrix = new T.Matrix4().makeRotationY(p.angle).setPosition(p.x, 0, p.z)
      return { matrix, bounds: bounds.clone().applyMatrix4(matrix), visible: true }
    })
    const meshes: T.InstancedMesh[] = []
    for (const child of group.children) {
      const loaded = child as T.Mesh<T.BufferGeometry, T.Material>
      const m = mats[loaded.material.name] || body
      const instances = new T.InstancedMesh(loaded.geometry, m, items.length)
      instances.name = group.name + '-' + loaded.material.name
      instances.castShadow = instances.receiveShadow = m !== crt && m !== led
      instances.frustumCulled = false
      instances.instanceMatrix.setUsage(T.DynamicDrawUsage)
      placements.forEach((p, i) => instances.setMatrixAt(i, p.matrix))
      meshes.push(instances)
      scene.add(instances)
    }
    // Avoid sending the entire building's worth of desks and server racks
    // to the GPU. Upload instance matrices only when the visible set changes.
    cullers.push((view, eye) => {
      let changed = false
      for (const p of placements) {
        const seen = view.intersectsBox(p.bounds) && !behindWall(eye, p.bounds, walls)
        if (seen !== p.visible) {
          changed = true
          p.visible = seen
        }
      }
      if (!changed) return
      for (const mesh of meshes) {
        let count = 0
        for (const p of placements) if (p.visible) mesh.setMatrixAt(count++, p.matrix)
        mesh.visible = count > 0
        mesh.count = count
        mesh.instanceMatrix.needsUpdate = true
      }
    })
  }
  const view = new T.Frustum(),
    vp = new T.Matrix4(),
    eye = new T.Vector3(),
    before = scene.onBeforeRender
  scene.onBeforeRender = function (...args) {
    before.apply(this, args)
    const camera = args[2]
    view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    eye.setFromMatrixPosition(camera.matrixWorld)
    for (const cull of cullers) cull(view, eye)
  }

  const batches = new Map<T.Material, T.BufferGeometry[]>()
  const boxGeo = new T.BoxGeometry()
  const planeGeo = new T.PlaneGeometry()
  const placement = new T.Matrix4()
  const rgb = new T.Color()
  function place(
    g: T.BufferGeometry,
    m: T.Material,
    color: number,
    x: number,
    y: number,
    z: number,
    w = 1,
    h = 1,
    d = 1,
    rx = 0,
    ry = 0,
    rz = 0,
    u = 1,
    v = 1,
    sideU = 1,
  ) {
    const shape = g.clone()
    const { position, uv, normal } = shape.attributes
    const colors = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
    rgb.setHex(color)
    for (let i = 0; i < position.count; i++) {
      colors.setXYZ(i, rgb.r, rgb.g, rgb.b)
      uv.setXY(i, uv.getX(i) * (Math.abs(normal.getX(i)) > 0.8 ? sideU : u), uv.getY(i) * v)
    }
    shape.setAttribute('color', colors)
    shape.scale(w, h, d)
    shape.applyMatrix4(transform.makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')))
    shape.translate(x, y, z)
    shape.applyMatrix4(placement)
    const batch = batches.get(m)
    if (batch) batch.push(shape)
    else batches.set(m, [shape])
  }
  function box(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: T.Material = body,
    rx = 0,
  ) {
    place(boxGeo, m, c, x, y, z, w, h, d, rx)
  }
  const floor = diffuse(paint.terrazzo(), true)
  const ceiling = diffuse(paint.ceiling())
  place(planeGeo, floor, 0xffffff, 0, 0, 0, 36, 32, 1, -pi * 0.5, 0, 0, 9, 8)
  place(planeGeo, ceiling, 0xffffff, 0, ceilingY, 0, 36, 32, 1, pi * 0.5, 0, 0, 12, 10.66)
  // Keep the collision boundary intact. The visual wall has a real opening
  // so looking through it from different angles reveals parallax outside.
  const architecture: Box[] = []
  for (const b of walls) {
    if (b.w > 30 && Math.abs(b.z - portal.z) < 0.25) {
      const width = b.w * 0.5 - 1.22
      for (const side of [-1, 1]) architecture.push({ ...b, x: side * (1.22 + width * 0.5), w: width })
      place(boxGeo, wall, 0xffffff, 0, 3.008, b.z, 2.44, 0.884, b.d, 0, 0, 0, 0.65, 0.25)
      box(0x60594a, 0, 3.371, b.z, 2.44, 0.157, b.d + 0.114)
      box(0x8c8672, 0, 3.293, b.z, 2.44, 0.039, b.d + 0.167)
    } else architecture.push(b)
  }
  for (const { x, z, w, d } of architecture) {
    place(boxGeo, wall, 0xffffff, x, ceilingY * 0.5, z, w, ceilingY, d, 0, 0, 0, w / 3.76, 1, d / 3.76)
    box(0x402c23, x, 0.092, z, w + 0.055, 0.184, d + 0.055, wood)
    box(0x8e5a36, x, 0.184, z, w + 0.07, 0.027, d + 0.07, wood)
    box(0x392c22, x, 1.101, z, w + 0.096, 0.097, d + 0.096, wood)
    box(0x885635, x, 1.16, z, w + 0.12, 0.041, d + 0.12, wood)
    box(0x60594a, x, 3.371, z, w + 0.114, 0.157, d + 0.114)
    box(0x8c8672, x, 3.293, z, w + 0.167, 0.039, d + 0.167)
    if (w > 15 || d > 30) continue
    const wide = w > d
    for (const side of [-1, 1]) {
      const px = wide ? x + side * (w * 0.5 - 0.041) : x
      const pz = wide ? z : z + side * (d * 0.5 - 0.041)
      box(0x704830, px, 1.639, pz, wide ? 0.095 : w + 0.038, 3.278, wide ? d + 0.038 : 0.095, wood)
    }
  }
  const rug = diffuse(paint.carpet()),
    city = basic(paint.skyline())
  const signs = new Map<string, T.Material>()
  function notice(kind: string, text = '') {
    const name = kind + text
    if (!signs.has(name)) {
      const tex = paint.notice(kind, text)
      signs.set(name, kind === 'exit' ? basic(tex) : diffuse(tex))
    }
    return signs.get(name)!
  }
  // Soft radial spill on the wall under the brass door sconces.
  const canvas = paint.paper(128)
  const gradient = canvas.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, '#ffffff')
  gradient.addColorStop(0.21, '#ffffff85')
  gradient.addColorStop(0.49, '#ffffff3d')
  gradient.addColorStop(1, '#ffffff00')
  canvas.fillStyle = gradient
  canvas.fillRect(0, 0, 128, 128)
  const halo = new T.MeshBasicMaterial({
    map: paint.texture(canvas),
    transparent: true,
    opacity: 0.43,
    blending: T.AdditiveBlending,
    vertexColors: true,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const skyline = new T.Mesh(
    new T.CylinderGeometry(15, 15, 32.4, 84, 1, true, -pi * 0.55, pi * 1.1),
    new T.MeshBasicMaterial({ map: paint.rooftop(), side: T.BackSide, fog: false }),
  )
  // The landing's local forward direction is +Z. The city is behind it.
  skyline.rotation.y = pi
  skyline.position.y = 1.61
  landing.add(skyline)
  const skyCap = new T.Mesh(
    new T.PlaneGeometry(33, 33),
    new T.MeshBasicMaterial({ color: 0x02091d, fog: false }),
  )
  skyCap.rotation.x = pi * 0.5
  skyCap.position.y = 17.79
  landing.add(skyCap)
  const spill = new T.Mesh(
    new T.PlaneGeometry(4.62, 6.12),
    new T.MeshBasicMaterial({
      map: halo.map,
      color: 0xffae56,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    }),
  )
  spill.rotation.x = -pi * 0.5
  spill.position.set(0, 0.021, 0.12)
  landing.add(spill)
  const globe = new T.SphereGeometry(1, 12, 8)
  const face = new T.CircleGeometry(0.301, 32)
  const clockFrame = new T.CylinderGeometry(0.333, 0.333, 0.101, 32)
  const tube = new T.CylinderGeometry(0.038, 0.038, 1.46, 8)
  const textile = new T.PlaneGeometry(0.874, 1.235, 28, 5)
  const cloth = textile.attributes.position
  for (let i = 0; i < cloth.count; i++) {
    const x = cloth.getX(i),
      drop = 0.62 - cloth.getY(i)
    cloth.setY(i, cloth.getY(i) + 0.016 * Math.sin(20 * x) * drop)
    cloth.setZ(i, 0.039 * Math.sin(24 * x) * drop)
  }
  textile.computeVertexNormals()
  const rod = new T.CylinderGeometry(0.019, 0.019, 1.078, 10)
  const motes: number[] = []
  for (const p of props) {
    const { kind, x, z, angle, text } = p
    placement.makeRotationY(angle).setPosition(x, 0, z)
    if (kind === 'rug') {
      place(planeGeo, rug, 0xffffff, 0, 0.009, 0, 2.8, 5.6, 1, -pi * 0.5)
    }
    if (kind === 'light') {
      const hot = warm(p)
      for (const s of [-1, 1]) {
        box(0x293838, s * 0.61, 3.287, 0, 0.018, 0.326, 0.019)
        box(0x586164, s * 0.61, 3.416, 0, 0.125, 0.061, 0.14)
        box(0x485357, s * 0.762, 3.031, 0, 0.077, 0.154, 0.346)
      }
      box(0x53615e, 0, 3.129, 0, 1.64, 0.114, 0.45)
      box(0xc2c4ac, 0, 3.063, 0, 1.551, 0.048, 0.413)
      for (const s of [-1, 1]) {
        place(
          tube,
          hot ? lampsWarm : lamps,
          hot ? 0xffe6a3 : 0xc2fbff,
          0,
          3.001,
          s * 0.105,
          1,
          1,
          1,
          0,
          0,
          pi * 0.5,
        )
      }
      const col = hot ? 0xffbb46 : 0x70efff
      place(planeGeo, halo, col, 0, 2.957, 0, 2.83, 1.383, 1, pi * 0.5)
      place(planeGeo, halo, col, 0, 2.972, 0, 2.791, 1.462, 1)
      if (!low)
        for (let j = 0; j < 39; j++)
          motes.push(
            x + Math.sin(j * 51) * 1.1,
            1.2 + Math.cos(j * 16) * 0.69 + j * 0.023,
            z + Math.cos(j * 22),
          )
    }
    if (kind === 'window') {
      place(planeGeo, city, 0xffffff, 0, 1.943, 0.086, 2.59, 1.795)
      box(0x4a2d21, 0, 1.943, 0.061, 2.83, 1.978, 0.039, wood)
      for (const s of [-1, 1]) {
        box(0x985e3a, 1.336 * s, 1.943, 0.113, 0.108, 1.887, 0.128, wood)
        box(0x875531, 0, 1.943 + s * 0.924, 0.116, 2.8, 0.082, 0.141, wood)
      }
      for (let j = -1; j < 2; j++) box(0x67452c, j * 0.646, 1.943, 0.113, 0.042, 1.796, 0.052, wood)
      box(0x785034, 0, 2.177, 0.137, 2.592, 0.058, 0.061, wood)
      box(0x80592e, 0, 0.971, 0.133, 2.948, 0.088, 0.29, wood)
      for (let j = 0; j < 7; j++)
        box(0x99978c, 0, 2.82 - j * 0.064, 0.197, 2.745, 0.022, 0.097, body, 0.426)
      for (const s of [-1, 1]) box(0xcfc8b3, 0.939 * s, 2.64, 0.228, 0.011, 0.486, 0.009)
    }
    if (kind === 'door') {
      box(0x57321d, 0, 1.718, 0.145, 0.975, 0.295, 0.042, wood)
      place(planeGeo, notice(kind, text), 0xffffff, 0, 1.718, 0.17, 0.946, 0.283)
      box(0x442d1c, 0, 2.834, 0.154, 0.18, 0.104, 0.309)
      box(0x8c6e47, 0, 2.836, 0.279, 0.283, 0.064, 0.271)
      place(globe, lampsWarm, 0xffdb87, 0, 2.742, 0.272, 0.095, 0.102, 0.095)
      place(planeGeo, halo, 0xf5a645, 0, 2.675, 0.388, 1.147, 1.19)
    }
    if (kind === 'exit') {
      box(0x0f2826, 0, 2.935, 0.142, 1.504, 0.516, 0.229)
      place(planeGeo, notice(kind), 0xffffff, 0, 2.935, 0.264, 1.46, 0.461)
      place(planeGeo, halo, 0x189763, 0, 2.952, 0.266, 2.679, 1.295)
      // Short rooftop landing and a warmly lit railing in the foreground.
      const paving = basic(floor.map)
      place(planeGeo, paving, 0x5987a8, 0, 0.002, -1.69, 30, 3.39, 1, -pi * 0.5, 0, 0, 8, 1)
      for (const y of [0.102, 0.757, 0.881]) box(0x20323b, 0, y, -3.246, 26, 0.046, 0.054)
      for (let j = -38; j <= 38; j++) {
        const x = j * 0.339
        box(0x263645, x, 0.435, -3.246, 0.029, 0.87, 0.031)
        if (j % 6) continue
        box(0x263645, x, 0.551, -3.246, 0.115, 1.102, 0.115)
        box(0x937244, x, 1.106, -3.246, 0.22, 0.047, 0.22)
        box(0xffdf8f, x, 1.281, -3.246, 0.154, 0.315, 0.154, lampsWarm)
        box(0x20323b, x, 1.451, -3.246, 0.226, 0.059, 0.226)
        place(planeGeo, halo, 0xffac50, x, 1.269, -3.14, 1.62, 1.62)
        place(planeGeo, halo, 0xffba70, x, 0.016, -3.3, 1.85, 3.51, 1, -pi * 0.5)
      }
    }
    if (kind === 'poster') {
      const w = 0.766,
        h = 1.021
      box(0x573318, 0, 1.943, 0.044, w + 0.082, h + 0.091, 0.092, wood)
      box(0xbf9561, 0, 1.943, 0.093, w + 0.023, h + 0.024, 0.017)
      place(planeGeo, notice(kind, text), 0xffffff, 0, 1.943, 0.103, w, h)
    }
    if (kind === 'flag') {
      place(rod, body, 0xba8641, 0, 2.554, 0.121, 1, 1, 1, 0, 0, pi * 0.5)
      for (const s of [-1, 1]) {
        box(0x755537, s * 0.469, 2.554, 0.049, 0.043, 0.039, 0.127)
        place(globe, body, 0xd1a555, s * 0.549, 2.554, 0.121, 0.043, 0.043, 0.043)
      }
      place(textile, notice(kind, text), 0xffffff, 0, 1.943, 0.119)
    }
    if (kind === 'desk' || kind === 'routerdesk') {
      const form = notice('form')
      place(planeGeo, form, 0xffffff, 0.886, 0.012, 0.729, 0.232, 0.321, 1, -pi * 0.5, Math.sin(z) * 0.6)
      place(planeGeo, form, 0xffffff, 1.067, 0.014, 0.672, 0.236, 0.319, 1, -pi * 0.5, 0.53)
      if (x === 0 || x < 0)
        place(planeGeo, form, 0xffffff, -1.272, 0.012, 0.512, 0.24, 0.325, 1, -pi * 0.5, 0.7)
    }
    if (kind === 'rack') {
      box(0x394549, 0.27, 3.396, -0.112, 0.344, 0.109, 0.285)
      for (let j = 0; j < 3; j++) {
        const path = new T.CatmullRomCurve3([
          new T.Vector3(-0.442 + 0.241 * j, 2.17, -0.125),
          new T.Vector3(-0.362 + 0.246 * j, 2.486 + 0.054 * j, -0.021 + 0.062 * j),
          new T.Vector3(0.175 + 0.074 * j, 2.986 + 0.146 * Math.cos(x + z + j), -0.125 + 0.071 * j),
          new T.Vector3(0.194 + 0.069 * j, 3.414, -0.125),
        ])
        place(new T.TubeGeometry(path, 11, 0.023, 6), body, j === 1 ? 0x954328 : 0x1d2121, 0, 0, 0)
      }
    }
    if (kind === 'clock') {
      const sx = x === 0 ? 2.176 : 0
      place(clockFrame, body, 0x563627, sx, 2.126, 0.074, 1, 1, 1, pi * 0.5)
      place(face, notice(kind), 0xffffff, sx, 2.126, 0.13)
    }
  }
  for (const [m, list] of batches) {
    const mesh = new T.Mesh(mergeGeometries(list), m)
    mesh.castShadow = m === body || m === wall || m === wood
    mesh.receiveShadow = m instanceof T.MeshLambertMaterial
    mesh.name = 'Building'
    scene.add(mesh)
  }
  const dustGeometry = new T.BufferGeometry()
  dustGeometry.setAttribute('position', new T.Float32BufferAttribute(motes, 3))
  const dust = new T.Points(
    dustGeometry,
    new T.PointsMaterial({
      color: 0xc0e2e5,
      size: 0.016,
      transparent: true,
      opacity: 0.344,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  if (!low) scene.add(dust)
  return (time: number, power: boolean, open = 0) => {
    const slide = T.MathUtils.smoothstep(open, 0.075, 1)
    skyline.visible = skyCap.visible = spill.visible = slide > 0
    spill.scale.x = 0.08 + 0.92 * slide
    spill.material.opacity = 0.41 * slide
    for (const panel of panels) {
      panel.position.x = (panel.name === 'exitPanelLeft' ? -1 : 1) * 1.24 * slide
      panel.position.z = -0.277 * T.MathUtils.smoothstep(open, 0, 0.22)
    }
    if (Number(power) !== blackout.value) {
      blackout.value = Number(power)
      skyLight.intensity = power ? 0.74 : 1.03
      skyLight.color.setHex(power ? 0x98d7ff : 0xbde5ff)
      skyLight.groundColor.setHex(power ? 0x6d6666 : 0xa07054)
      key.intensity = power ? 0.39 : 0.61
      key.color.setHex(power ? 0xeed9c1 : 0xffdfb8)
      rim.intensity = power ? 0.41 : 0.47
      scene.fog!.color.setHex(power ? 0x0b2435 : 0x122a39)
    }
    const flicker =
      0.968 +
      0.032 * Math.sin(time * 17) -
      0.255 * Math.max(0, Math.cos(time * 2.7 + 0.47 * Math.sin(time))) ** 123
    pulse.value = 0.45 + 0.55 * flicker
    lamps.color.setScalar(1.158 * flicker)
    lampsWarm.color.setScalar(1.042 + 0.048 * Math.cos(time * 5))
    crt.color.setScalar(
      (power ? 1.19 : 0.82) * (0.89 + 0.11 * Math.cos(time * 24)) -
        0.39 * Math.max(0, Math.sin(time * 4)) ** 45,
    )
    led.color.setScalar(0.78 + 0.18 * Math.cos(time * 4.51))
    dust.position.x = 0.2 * Math.cos(time * 0.43)
    dust.position.y = 0.24 * Math.sin(time * 0.49)
  }
}
