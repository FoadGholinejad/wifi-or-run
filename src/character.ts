import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

type Behavior = 'sleep' | 'patrol' | 'search' | 'chase'

/** Rigid character rig. The navigation system owns root position and facing. */
export async function createDirector() {
  const { scene: root } = await new GLTFLoader().loadAsync(
    import.meta.env.BASE_URL + 'models/director.glb',
  )
  const joint = (name: string) => {
    const node = root.getObjectByName(name)
    if (!node) throw new Error('Missing supervisor joint ' + name)
    return node
  }
  const hip = joint('Hip'),
    spine = joint('Spine'),
    head = joint('Head')
  const eyes = joint('Eyes'),
    whiskers = joint('Whiskers')
  const browL = joint('BrowL'),
    browR = joint('BrowR')
  const arm = joint('Arm'),
    elbow = joint('Forearm')
  const raisedArm = joint('RaisedArm'),
    raisedElbow = joint('RaisedForearm')
  const wrist = joint('Remote')
  const lamp = (joint('PowerShape') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>)
    .material
  const legs = ['R', 'L'].map((side) => ({
    thigh: joint('Thigh' + side),
    shin: joint('Shin' + side),
    foot: joint('Foot' + side),
  }))

  let phase = 0,
    stride = 0,
    running = 0,
    looking = 0,
    asleep = 0
  const { sin, cos, acos, atan2, hypot, min, max } = Math
  function animate(dt: number, time: number, speed: number, mode: Behavior) {
    // Smooth state changes independently so the director can look around as he stops.
    const blend = 1 - Math.exp(-dt * 9)
    running += (Number(mode === 'chase') - running) * blend
    looking += (Number(mode === 'search') - looking) * blend
    asleep += (Number(mode === 'sleep') - asleep) * blend
    const pace = min(4.5, max(0, speed))
    stride += (min(1, pace * 1.7) - stride) * blend
    phase += dt * Math.PI * 2 * (0.83 + pace * 0.377) * stride
    const breath = sin(time * 2.82)
    const swing = cos(phase) * stride
    const bounce = -cos(phase * 2)
    const bob = -0.012 - stride * (0.028 + running * 0.025) + bounce * stride * (0.017 + running * 0.014)
    hip.position.y = 0.603 + bob
    hip.position.x = sin(phase) * stride * 0.024
    // Solve the knees for a planted foot during the stance half of each step.
    for (let i = 0; i < 2; i++) {
      const { thigh, shin, foot } = legs[i]
      const angle = phase + i * Math.PI
      const lift = max(0, -sin(angle)) * stride
      const z = cos(angle) * stride * min(0.265, 0.095 + 0.051 * pace)
      const down = 0.487 + bob - lift * (0.092 + 0.105 * running)
      const knee = 2 * acos(min(1, hypot(down, z) / 0.487))
      thigh.rotation.x = atan2(-z, down) - knee * 0.491
      shin.rotation.x = knee
      foot.rotation.x = -(thigh.rotation.x + knee) + lift * (0.18 - 0.44 * cos(angle))
    }
    spine.rotation.set(
      0.018 + running * 0.154 + asleep * 0.07 + breath * 0.01,
      -0.13 * swing - 0.084 * looking,
      0.041 * swing + looking * 0.039,
    )
    const glance = looking * sin(time * 3.42)
    head.rotation.set(
      0.017 + breath * 0.026 + asleep * 0.31 - running * 0.108 - stride * bounce * 0.027,
      0.72 * glance + swing * 0.075 + sin(time * 1.85) * 0.163 * (1 - running),
      -0.074 * glance - 0.025 * swing - 0.056 * running + asleep * 0.12,
    )
    const blink = Math.pow(max(0, cos(time * 2.93 + 0.65 * sin(time * 2))), 94)
    eyes.scale.y = max(0.055, (1 - blink) * (1 - asleep))
    eyes.position.x = 0.015 * glance
    eyes.position.z = 0.334 - 0.198 * (1 - eyes.scale.y) ** 3
    whiskers.rotation.z = 0.036 * sin(time * 19) * (running + 0.52 * looking)
    whiskers.scale.y = 1 + 0.055 * sin(time * 13.4)
    browL.rotation.z = -0.132 * looking - 0.093 * cos(time * 4.3)
    browL.position.y = 0.498 + 0.041 * looking
    browR.rotation.z = -0.075 * running + 0.042 * sin(time * 6.7)
    arm.rotation.x = -swing * (0.61 + running * 0.37) + 0.13
    arm.rotation.z = 0.099 + 0.087 * stride
    elbow.rotation.x = -0.184 - running * 0.78 - 0.19 * swing
    raisedArm.rotation.x = swing * 0.27 - running * 0.21 + asleep * 0.55
    raisedArm.rotation.z = -0.057 - looking * 0.13
    raisedElbow.rotation.x = -0.12 - 0.13 * sin(time * 4.28) - running * 0.18
    wrist.rotation.set(
      0.184 + 0.23 * running + 0.088 * sin(time * 6.2),
      0.19 + 0.51 * looking,
      0.184 + 0.092 * sin(time * 4.6) + 0.064 * swing,
    )
    lamp.emissiveIntensity = 0.54 + running * (0.87 + 0.53 * sin(time * 13.2))
  }
  return { root, animate }
}
