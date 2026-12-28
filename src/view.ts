import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { buildEnvironment } from './environment.ts'
import { createDirector } from './character.ts'
import { props, walls, router } from './layout.ts'
import { distance, clamp } from './navigation.ts'
import type { Run } from './run.ts'

function glowMap() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [x, a] of [
    [0, 1],
    [0.14, 0.72],
    [0.4, 0.31],
    [0.68, 0.09],
    [1, 0],
  ])
    grad.addColorStop(x, 'rgba(255,255,255,' + a + ')')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
function equipment(scene: T.Scene) {
  const map = glowMap()
  function halo(size: number, color: number, opacity: number) {
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    glow.scale.set(size, size, 1)
    return glow
  }
  function shadow(size: number, color: number, opacity: number) {
    const blob = new T.Mesh(
      new T.PlaneGeometry(size, size),
      new T.MeshBasicMaterial({
        map,
        color,
        transparent: true,
        depthWrite: false,
        opacity,
        blending: color === 0 ? T.NormalBlending : T.AdditiveBlending,
      }),
    )
    blob.rotation.x = -Math.PI * 0.5
    return blob
  }
  const shade = shadow(1.87, 0, 0.91)
  scene.add(shade)
  const signalGeo = mergeGeometries([
    new T.SphereGeometry(0.037, 12, 8),
    ...[0.105, 0.195, 0.285].map((radius) =>
      new T.TorusGeometry(radius, 0.021, 7, 30, 1.66).rotateZ(Math.PI / 2 - 0.83),
    ),
  ])
  const device = new T.Group()
  device.position.set(router.x, 0.862, router.z)
  const batch: T.BufferGeometry[] = []
  function part(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    round = 0,
    roll = 0,
  ) {
    const geo = round
      ? new RoundedBoxGeometry(w, h, d, 2, round)
      : new T.BoxGeometry(w, h, d).toNonIndexed()
    const colors = new Float32Array(geo.attributes.position.count * 3)
    const col = new T.Color(c)
    for (let i = 0; i < colors.length; i += 3) col.toArray(colors, i)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    batch.push(geo.rotateZ(roll).translate(x, y, z))
  }
  part(0, 0.098, 0, 0.81, 0.172, 0.51, 0xe5dac1, 0.042)
  part(0, 0.09, 0, 0.812, 0.025, 0.515, 0x514f47, 0.01)
  part(0, 0.11, 0.25, 0.57, 0.093, 0.027, 0x1d3039, 0.013)
  for (const s of [-1, 1]) {
    part(0.33 * s, 0.2, -0.146, 0.075, 0.09, 0.078, 0x424957, 0.01)
    part(0.365 * s, 0.435, -0.146, 0.044, 0.46, 0.044, 0xf6ebd0, 0.019, -0.16 * s)
    for (let j = 0; j < 12; j++) part(s * 0.274, 0.1841, (j - 6) * 0.026, 0.108, 0.001, 0.012, 0x344653)
  }
  // Patch cord, folded service forms and a brass pen.
  part(0.63, 0.011, 0, 0.45, 0.019, 0.54, 0xe7dcb6)
  part(0.63, 0.024, -0.197, 0.34, 0.005, 0.05, 0x326468)
  for (let i = 0; i < 10; i++)
    part(0.643, 0.024, -0.105 + i * 0.031, 0.2 + 0.118 * (i % 3) * 0.5, 0.004, 0.006, 0x767566)
  part(0.793, 0.035, 0.15, 0.02, 0.02, 0.38, 0xc99c57)
  const mesh = new T.Mesh(
    mergeGeometries(batch),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
  )
  mesh.castShadow = mesh.receiveShadow = true
  device.add(mesh)
  const cable = new T.CatmullRomCurve3([
    new T.Vector3(-0.38, 0.096, 0),
    new T.Vector3(-0.52, 0.012, 0.05),
    new T.Vector3(-0.66, 0.018, 0.2),
    new T.Vector3(-0.87, 0.016, 0.02),
    new T.Vector3(-0.8, 0.012, -0.41),
    new T.Vector3(-0.8, -0.4, -0.49),
    new T.Vector3(-0.4, -0.85, -0.5),
  ])
  device.add(
    new T.Mesh(new T.TubeGeometry(cable, 36, 0.012, 6), new T.MeshLambertMaterial({ color: 0x1e2830 })),
  )
  const leds = new T.MeshBasicMaterial({ color: 0xff6134 })
  const dots = new T.Mesh(
    mergeGeometries(
      [-2, -1, 0, 1, 2].map((n) =>
        new T.SphereGeometry(0.019, 12, 8).translate(n * 0.099, 0.109, 0.264),
      ),
    ),
    leds,
  )
  device.add(dots)
  const signal = new T.Mesh(signalGeo, leds)
  const light = halo(1.28, 0x00fff7, 0.45)
  device.add(light, signal)
  const tableLight = new T.PointLight(0xff9a47, 1, 3.8, 1.7)
  tableLight.position.set(0, 0.53, 0.27)
  device.add(tableLight)
  scene.add(device)
  const chip = new T.Group()
  const main = new T.Mesh(
    new RoundedBoxGeometry(0.49, 0.43, 0.105, 2, 0.044),
    new T.MeshStandardMaterial({ color: 0x006970, emissive: 0x003434, metalness: 0.27 }),
  )
  chip.add(main)
  const pins = []
  for (let i = -3; i <= 3; i++)
    for (const s of [-1, 1]) {
      pins.push(new T.BoxGeometry(0.032, 0.1, 0.036).translate(i * 0.056, s * 0.225, 0))
      pins.push(new T.BoxGeometry(0.102, 0.032, 0.036).translate(s * 0.255, i * 0.051, 0))
    }
  chip.add(new T.Mesh(mergeGeometries(pins), new T.MeshBasicMaterial({ color: 0xffcf57 })))
  const neon = new T.MeshBasicMaterial({ color: 0x86fff9 })
  const symbol = new T.Mesh(signalGeo, neon)
  symbol.position.set(0, -0.109, 0.064)
  symbol.scale.setScalar(0.79)
  chip.add(symbol)
  const outline = new T.LineSegments(
    new T.EdgesGeometry(new T.BoxGeometry(0.481, 0.405, 0.11)),
    new T.LineBasicMaterial({ color: 0x43fdfa }),
  )
  chip.add(outline)
  const line = new T.Mesh(new T.RingGeometry(0.39, 0.406, 48), neon)
  line.rotation.x = -Math.PI * 0.5
  const modules = Array.from({ length: 3 }, () => {
    const display = new T.Group(),
      panel = chip.clone(),
      aura = halo(2.15, 0x00eac9, 0.75),
      pool = shadow(2.8, 0x00ffd3, 0.58)
    const ring = line.clone()
    aura.position.y = 1.13
    ring.position.y = 0.024
    pool.position.y = 0.022
    display.add(panel, aura, pool, ring)
    scene.add(display)
    return { display, panel, aura, ring }
  })
  return (run: Run, t: number) => {
    const { player: p, enemy: e } = run
    shade.position.set(e.x, 0.016, e.z)
    const off = run.phase === 'power',
      fixed = run.collected === 3 && run.phase !== 'restore'
    const color = off ? 0xffb430 : fixed ? 0x61ff86 : 0x42fffa
    leds.color.setHex(color)
    light.material.color.setHex(color)
    light.material.opacity = 0.35 + 0.1 * Math.sin(t * 5)
    signal.position.y = 0.39 + Math.cos(t * 2.7) * 0.036
    signal.rotation.y = Math.atan2(p.x, p.z - router.z)
    light.position.y = signal.position.y + 0.12
    tableLight.color.setHex(color)
    tableLight.intensity = 0.94 + 0.15 * Math.sin(t * 3)
    modules.forEach(({ display, panel, aura, ring }, i) => {
      const m = run.modules[i]
      display.visible = !off && !m.taken
      if (!display.visible) return
      display.position.set(m.x, 0, m.z)
      panel.position.y = 1.16 + 0.1 * Math.sin(t * 2.9 + i)
      panel.rotation.set(
        -0.085,
        Math.atan2(p.x - m.x, p.z - m.z) + 0.31 * Math.sin(t * 2),
        Math.cos(t * 2) * 0.12,
      )
      aura.position.y = panel.position.y
      aura.material.opacity = 0.59 + 0.16 * Math.cos(t * 4)
      ring.scale.setScalar(1 + 0.12 * Math.sin(t * 3))
    })
  }
}

export type Quality = 'auto' | 'high' | 'low'
export async function makeView(canvas: HTMLCanvasElement, quality: Quality, mobile: boolean) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !mobile,
    powerPreference: 'high-performance',
    alpha: false,
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(71, 1, 0.045, 48)
  camera.rotation.order = 'YXZ'
  const flash = new T.SpotLight(0xffefd0, 4.4, 12, Math.PI * 0.305, 0.87, 1.55)
  flash.shadow.mapSize.set(512, 512)
  flash.shadow.camera.near = 0.1
  flash.shadow.camera.far = 12
  flash.shadow.bias = -0.00016
  flash.shadow.normalBias = 0.018
  scene.add(camera, flash, flash.target)
  renderer.shadowMap.type = T.PCFShadowMap
  const low = quality === 'low' || (quality === 'auto' && mobile)
  const [office, director] = await Promise.all([
    buildEnvironment(scene, walls, props, low),
    createDirector(),
  ])
  scene.add(director.root)
  director.root.traverse((m) => {
    if (m instanceof T.Mesh) m.castShadow = true
  })
  const button = director.root.getObjectByName('Power')!
  const alarm = new T.PointLight(0xff3814, 0.4, 1.7, 1.42)
  alarm.position.set(0.13, 0.07, 0.07)
  const red = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap(),
      color: 0xff2200,
      opacity: 0.8,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  red.position.z = 0.062
  button.add(red, alarm)
  const updateItems = equipment(scene)
  let adaptive = 1,
    frames = 0,
    total = 0
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    const budget = quality === 'low' ? 510000 : quality === 'high' ? 2460000 : mobile ? 780000 : 1540000
    const ratio = Math.min(devicePixelRatio, Math.sqrt(budget / (innerWidth * innerHeight))) * adaptive
    renderer.setPixelRatio(ratio)
    renderer.setSize(innerWidth, innerHeight, false)
    const shadows = quality === 'high' || (quality === 'auto' && !mobile && adaptive > 0.76)
    flash.castShadow = renderer.shadowMap.enabled = shadows
  }
  resize()
  window.addEventListener('resize', resize)
  let bob = 0,
    walk = 0,
    t = 0,
    door = 0
  const forward = new T.Vector3()
  function draw(run: Run, dt: number, still: boolean) {
    const { player: p, enemy: e } = run
    if (quality === 'auto' && dt > 0) {
      total += dt
      frames++
      if (total > 2.25) {
        if (frames / total < 31 && adaptive > 0.61) {
          adaptive *= 0.83
          resize()
        }
        frames = 0
        total = 0
      }
    }
    t += dt
    walk += dt * run.playerSpeed * 2.96
    bob += (still ? -bob : run.playerSpeed * 0.0085 - bob) * (1 - Math.exp(-dt * 12))
    const y = 1.61 + Math.sin(walk * 2) * bob
    camera.position.set(p.x, y, p.z)
    camera.rotation.set(p.pitch, -p.yaw, Math.sin(walk) * bob * 0.31)
    camera.getWorldDirection(forward)
    const base = innerHeight > innerWidth ? 82 : 70
    camera.fov += (base + (!still && run.playerSpeed > 3 ? 5 : 0) - camera.fov) * (1 - Math.exp(-dt * 7))
    if (run.phase === 'lost') camera.fov = innerHeight > innerWidth ? 102 : 80
    camera.updateProjectionMatrix()
    flash.position.copy(camera.position)
    flash.position.y -= 0.13
    flash.target.position.copy(camera.position).addScaledVector(forward, 6)
    flash.target.position.y -= 0.52
    director.root.position.set(e.x, 0, e.z)
    director.root.rotation.y = run.phase === 'lost' ? Math.atan2(p.x - e.x, p.z - e.z) : e.yaw
    director.animate(dt, t, run.enemySpeed, run.mode)
    const pulse = run.mode === 'chase' ? 1 + (still ? 0 : 0.28 * Math.sin(t * 7)) : 0.27
    alarm.intensity = pulse * 0.52
    red.scale.setScalar(0.52 * pulse)
    door = run.phase === 'escape' || run.phase === 'won' ? Math.min(1, door + dt * 1.35) : 0
    office(still ? 0 : t, run.phase !== 'power', door)
    updateItems(run, t)
    const threat = run.mode === 'chase' ? clamp((11 - distance(p, e)) / 10, 0, 1) : 0
    flash.intensity = run.phase === 'lost' ? 0.57 : 4.25 + (still ? 0 : threat * Math.sin(t * 9) * 0.58)
    renderer.render(scene, camera)
    return threat
  }
  return {
    draw,
    quality: (q: Quality) => {
      quality = q
      adaptive = 1
      frames = 0
      total = 0
      resize()
    },
  }
}
