type Effect =
  'ui' | 'power' | 'pickup' | 'restore' | 'unlock' | 'win' | 'lose' | 'alert' | 'search' | 'locked'

interface SoundFrame {
  playing: boolean
  active: boolean
  mode: 'patrol' | 'chase' | 'search' | 'sleep'
  distance: number
  pan: number
  enemySpeed: number
  playerSpeed: number
}

// Two four-bar phrases in 6/8. The raised second in the first phrase sits
// halfway between E flat and E natural. Notes are semitones above D.
const patrol = [12, 0, 0, 0, 0, 0, 10, 0, 9, 0, 0, 0, 5, 0, 0, 1.5, 3, 0, 0, 0, 0, 0, 0, 0]
const chase = [12, 0, 13, 12, 0, 9, 10, 9, 0, 7, 0, 0, 5, 0, 9, 5, 3, 0, 1, 0, 3, 1, 0, 0]
const note = (semitones: number) => 293.665 * Math.pow(2, semitones / 12)

/** Everything, including room tone and Foley, is synthesized locally. */
export class GameAudio {
  private ctx!: AudioContext
  private master!: GainNode
  private game!: GainNode
  private enemy!: GainNode
  private pan!: StereoPannerNode
  private stinger?: GainNode
  private noise!: AudioBuffer
  private muted = false
  private playing = false
  private beat = 0
  private nextBeat = 0
  private score = ''
  private playerStride = 0
  private enemyStride = 0
  private leftFoot = false
  private lastPanUpdate = 0

  /** Call directly from the first input gesture and on resume. */
  unlock() {
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return
      try {
        this.ctx = new AudioContext({ latencyHint: 'interactive' })
      } catch {
        // Audio can be disabled or unavailable on this device.
        return
      }
      this.init()
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
  }

  setMuted(value: boolean) {
    this.muted = value
    if (this.ctx) this.master.gain.setTargetAtTime(value ? 0 : 0.9, this.ctx.currentTime, 0.012)
  }

  private init() {
    const c = this.ctx
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -13
    limiter.ratio.value = 6
    limiter.knee.value = 8
    limiter.attack.value = 0.004
    limiter.release.value = 0.16
    limiter.connect(c.destination)
    this.master = c.createGain()
    this.master.gain.value = this.muted ? 0 : 0.9
    this.master.connect(limiter)
    this.game = c.createGain()
    this.game.gain.value = 0
    this.game.connect(this.master)
    this.enemy = c.createGain()
    this.enemy.gain.value = 0
    this.pan = c.createStereoPanner()
    this.enemy.connect(this.pan).connect(this.game)

    // Two soft, damped reflections off the corridor walls.
    const damp = c.createBiquadFilter()
    damp.frequency.value = 1800
    this.game.connect(damp)
    for (const [time, level] of [
      [0.071, 0.16],
      [0.193, 0.073],
    ]) {
      const delay = c.createDelay(0.25)
      delay.delayTime.value = time
      const gain = c.createGain()
      gain.gain.value = level
      damp.connect(delay).connect(gain).connect(this.master)
    }

    // Reuse a single white noise buffer for every shoe, relay and drum hit.
    const rate = 22050
    this.noise = c.createBuffer(1, rate, rate)
    const samples = this.noise.getChannelData(0)
    for (let i = 0; i < samples.length; ++i) samples[i] = Math.random() * 2 - 1

    // Five seconds gives the mains hum and low D drone whole cycles at the seam.
    const bed = c.createBuffer(1, 5 * rate, rate)
    const data = bed.getChannelData(0)
    let fan = 0
    for (let i = 0; i < data.length; ++i) {
      const angle = (2 * Math.PI * i) / rate
      fan += 0.075 * (Math.random() * 2 - 1 - fan)
      data[i] =
        0.018 * fan +
        0.007 * Math.sin(100 * angle) +
        0.019 * Math.sin(73.4 * angle) * (0.8 + 0.2 * Math.sin(angle * 0.2)) +
        0.005 * Math.sin(146.8 * angle)
    }
    const air = c.createBufferSource()
    air.buffer = bed
    air.loop = true
    air.connect(this.game)
    air.start()
  }

  private envelope(out: AudioNode, at: number, duration: number, level: number, attack: number) {
    const gain = this.ctx.createGain()
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(level, at + attack)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration)
    gain.gain.linearRampToValueAtTime(0, at + duration + 0.005)
    gain.connect(out)
    return gain
  }

  private tone(
    out: AudioNode,
    at: number,
    hz: number,
    duration: number,
    level: number,
    endHz = hz,
    wave: OscillatorType = 'sine',
    attack = 0.006,
  ) {
    const source = this.ctx.createOscillator()
    source.type = wave
    source.frequency.setValueAtTime(hz, at)
    if (endHz !== hz) source.frequency.exponentialRampToValueAtTime(endHz, at + duration * 0.55)
    source.connect(this.envelope(out, at, duration, level, attack))
    source.start(at)
    source.stop(at + duration + 0.01)
  }

  private tap(out: AudioNode, at: number, hz: number, duration: number, level: number) {
    const source = this.ctx.createBufferSource()
    source.buffer = this.noise
    const filter = this.ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = hz
    filter.Q.value = 0.86
    source.connect(filter).connect(this.envelope(out, at, duration, level, 0.002))
    source.start(at, Math.random() * 0.65)
    source.stop(at + duration + 0.01)
  }

  // Paired, slightly detuned strings and a short metallic hammer transient.
  private pluck(out: AudioNode, at: number, semitones: number, level: number, length = 0.95) {
    const hz = note(semitones)
    this.tone(out, at, hz, length, level)
    this.tone(out, at + 0.009, hz * 1.005, length * 0.86, level * 0.52)
    this.tone(out, at, hz * 3.018, 0.14, level * 0.18)
  }

  private click(out: AudioNode, t: number) {
    this.tap(out, t, 1900, 0.05, 0.22)
    this.tone(out, t, 620, 0.055, 0.076, 315, 'triangle', 0.002)
    this.tap(out, t + 0.056, 1050, 0.066, 0.16)
  }

  play(effect: Effect) {
    if (!this.ctx || this.muted) return
    const t = this.ctx.currentTime + 0.008
    let out = effect === 'ui' ? this.master : this.game
    if (effect === 'win' || effect === 'lose') {
      this.stinger?.gain.setTargetAtTime(0, t, 0.025)
      this.stinger = this.ctx.createGain()
      this.stinger.connect(this.master)
      out = this.stinger
    }
    switch (effect) {
      case 'ui':
        this.tone(out, t, 615, 0.105, 0.065, 770)
        this.tap(out, t, 1400, 0.05, 0.085)
        break
      case 'power':
        this.click(out, t)
        this.tone(out, t + 0.075, 49, 1.4, 0.125, 146.83, 'triangle', 0.14)
        ;[0, 7, 12, 19].forEach((n, i) => this.pluck(out, t + 0.16 + 0.12 * i, n, 0.067, 0.52))
        break
      case 'pickup':
        ;[7, 12, 19].forEach((n, i) => this.pluck(out, t + i * 0.077, n, 0.077, 0.5))
        break
      case 'restore':
        this.click(out, t)
        ;[0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.pluck(out, t + 0.08 + i * 0.09, n, 0.07))
        break
      case 'unlock':
        this.tap(out, t, 390, 0.2, 0.38)
        this.click(out, t + 0.22)
        this.tone(out, t + 0.23, 189, 0.25, 0.17, 58)
        break
      case 'locked':
        this.click(out, t)
        for (const offset of [0.045, 0.21]) {
          this.tone(out, t + offset, 178, 0.22, 0.094, 160, 'triangle')
          this.tone(out, t + offset, 189, 0.22, 0.065, 170)
        }
        break
      case 'alert':
        this.click(this.enemy, t)
        this.tone(out, t, 148, 0.64, 0.195, 43)
        this.tone(out, t, 208, 0.53, 0.11, 585, 'triangle', 0.055)
        this.tone(out, t + 0.1, 235, 0.52, 0.073, 620, 'triangle', 0.048)
        break
      case 'search':
        this.tone(out, t, 390, 0.21, 0.071, 294, 'triangle')
        this.tone(out, t + 0.155, 294, 0.39, 0.074, 553, 'triangle', 0.06)
        break
      case 'lose':
        this.click(out, t)
        this.tone(out, t, 188, 0.62, 0.18, 38)
        for (const hz of [345, 352])
          this.tone(out, t + 0.095, hz, 1.4, 0.11, hz * 0.29, 'triangle', 0.08)
        // Busy signal.
        for (const offset of [1, 1.47, 1.94]) this.tone(out, t + offset, 425, 0.34, 0.074)
        break
      case 'win':
        ;[0, 4, 7, 12, 14, 16, 19, 16, 12].forEach((n, i) => {
          this.pluck(out, t + i * 0.138, n, 0.092, i === 8 ? 2 : 0.68)
          if (i % 3 === 0) this.tone(out, t + i * 0.138, 146.83, 0.44, 0.12, 73.415)
        })
        break
    }
  }

  private music(t: number, mode: SoundFrame['mode']) {
    if (mode !== this.score) {
      this.score = mode
      this.beat = 0
      this.nextBeat = t + 0.055
    }
    if (mode === 'sleep' || t + 0.105 < this.nextBeat) return
    // Schedule against the audio clock. Skip stale ticks after a slow frame.
    const at = Math.max(this.nextBeat, t + 0.005)
    const fast = mode === 'chase'
    const searching = mode === 'search'
    const i = this.beat % 24
    const n = (fast ? chase : patrol)[i]
    if (n) {
      const shift = this.beat >= 24 && i < 12 ? -5 : 0
      this.pluck(this.game, at, n + shift, fast ? 0.042 : 0.034, fast ? 0.32 : 1.45)
    }
    if (i % 6 === 0) {
      const bass = note(i === 18 ? -17 : -24)
      this.tone(this.game, at, bass, fast ? 0.85 : 2.4, fast ? 0.074 : 0.05, bass, 'triangle', 0.055)
    }
    if (fast || searching) {
      if (i % 3 === 0) this.tone(this.game, at, 125, 0.36, fast ? 0.115 : 0.064, 51)
      if (i % 6 === 3 || (fast && i % 6 === 5)) this.tap(this.game, at, 925, 0.13, 0.12)
    }
    this.beat = (this.beat + 1) % 48
    this.nextBeat = at + (fast ? 0.183 : searching ? 0.27 : 0.355)
  }

  update(dt: number, state: SoundFrame) {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    if (state.playing !== this.playing) {
      this.playing = state.playing
      this.game.gain.setTargetAtTime(this.playing ? 1 : 0, now, 0.016)
      if (this.playing) {
        this.stinger?.gain.setTargetAtTime(0, now, 0.018)
        this.stinger = undefined
        this.nextBeat = now + 0.1
      }
    }
    if (!this.playing || this.muted || this.ctx.state !== 'running') return
    this.music(now, state.active ? state.mode : 'sleep')
    if (now - this.lastPanUpdate > 0.04) {
      this.lastPanUpdate = now
      const range = Math.max(0, 1 - state.distance / 19)
      this.enemy.gain.setTargetAtTime(range * range, now, 0.026)
      this.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, state.pan)), now, 0.026)
    }

    // Strides track distance travelled, independent of frame rate.
    const seconds = Math.min(dt, 0.12)
    if (state.playerSpeed < 0.1) this.playerStride = 0.77
    else this.playerStride += seconds * Math.min(3.75, state.playerSpeed / 1.24)
    if (this.playerStride >= 1) {
      this.playerStride %= 1
      const weight = state.playerSpeed > 3 ? 1.3 : 1
      this.tone(this.game, now, 135 + Math.random() * 22, 0.145, 0.079 * weight, 66)
      this.tap(this.game, now, 870 + Math.random() * 300, 0.148, 0.158 * weight)
      this.tap(this.game, now + 0.075, 540, 0.097, 0.086 * weight)
    }
    if (!state.active || state.enemySpeed < 0.1) this.enemyStride = 0.8
    else this.enemyStride += seconds * Math.min(3.6, state.enemySpeed / 1.15)
    if (this.enemyStride >= 1) {
      this.enemyStride %= 1
      if (state.distance >= 19) return
      this.leftFoot = !this.leftFoot
      this.tone(this.enemy, now, 172, 0.26, 0.21, 59, 'triangle')
      this.tap(this.enemy, now, 530, 0.14, 0.48)
      this.tap(this.enemy, now + 0.075, 1570, 0.09, 0.24)
      if (this.leftFoot) {
        const squeak = 295 + Math.random() * 55
        this.tone(this.enemy, now + 0.079, squeak, 0.19, 0.069, squeak * 1.6, 'triangle', 0.032)
      }
    }
  }
}
