import { Run } from '../src/run.ts'
import { distance } from '../src/navigation.ts'
const times = []
let chaseFrames = 0,
  lost = 0,
  stuck = 0
for (let skip = 0; skip < 4; skip++) {
  for (let i = 0; i < 125; i++) {
    const order = [0, 1, 2, 3].filter((a) => a !== skip)
    const draws = order.flatMap((suite, n) => [
      (suite - n + 0.5) / (4 - n),
      ((Math.floor(i / 5 ** n) % 5) + 0.5) / 5,
    ])
    const r = new Run(() => draws.shift())
    r.interact()
    let delay = 0,
      heading,
      theta = 0
    const dt = 1 / 30
    while (!r.over && r.time < 150) {
      if (r.mode === 'chase') chaseFrames++
      if (['pickup', 'restore', 'escape'].includes(r.action())) {
        delay += dt
        if (delay >= 0.72) {
          r.interact()
          delay = 0
          heading = null
        }
        r.update(dt, { forward: 0, right: 0, run: false })
      } else {
        if (!heading || distance(r.player, heading) < 0.14) heading = r.directions()?.at
        if (!heading) break
        const p = r.player
        theta = Math.atan2(heading.x - p.x, p.z - heading.z)
        const a = Math.atan2(Math.sin(theta - p.yaw), Math.cos(theta - p.yaw))
        p.yaw += Math.max(-0.1, Math.min(0.1, a))
        r.update(dt, { forward: Math.abs(a) < 0.46 ? 1 : 0, right: 0, run: r.mode === 'chase' })
      }
    }
    if (r.phase === 'won') times.push(r.time)
    else if (r.phase === 'lost') lost++
    else stuck++
  }
}
times.sort((a, b) => a - b)
console.log({
  wins: times.length,
  lost,
  stuck,
  medianSeconds: times[Math.floor(times.length / 2)],
  minSeconds: times[0],
  maxSeconds: times.at(-1),
  chaseFrames,
})
