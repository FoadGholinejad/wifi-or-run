import { clamp, wrap } from './navigation.ts'
import type { Run } from './run.ts'

export const $ = (id: string) => document.getElementById(id)!
export const isTouch = () => matchMedia('(pointer:coarse)').matches

export class Controls {
  canvas = $('world')
  keys = new Set<string>()
  private pad: { id: number; x: number; z: number } | null = null
  private drag: { id: number; x: number; y: number } | null = null
  private running = false
  sensitivity = 1
  touch = isTouch()
  constructor(active: () => Run | undefined, pause: () => void, interact: () => void) {
    const showTouch = () => {
      document.body.classList.toggle('touch', this.touch)
    }
    showTouch()
    const turn = (dx: number, dy: number, touch = false) => {
      const p = active()?.player
      if (!p) return
      const factor = (touch ? 3.5 / Math.min(800, innerWidth) : 0.00235) * this.sensitivity
      p.yaw = wrap(p.yaw + dx * factor)
      p.pitch = clamp(p.pitch - dy * factor, -1.23, 1.18)
    }
    window.addEventListener('keydown', (e) => {
      if (!active() || e.metaKey || e.ctrlKey || e.altKey) return
      if (
        ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyE', 'ShiftLeft', 'ShiftRight', 'Space', 'KeyP'].includes(
          e.code,
        )
      )
        e.preventDefault()
      this.keys.add(e.code)
      if (e.repeat) return
      if (e.code === 'Escape' || e.code === 'KeyP') pause()
      if (e.code === 'KeyE') interact()
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('blur', () => {
      if (active()) pause()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && active()) pause()
    })
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && active() && !this.touch) pause()
    })
    document.addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === this.canvas) turn(e.movementX, e.movementY)
    })
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (e.pointerType === 'touch' && !this.touch) {
          this.touch = true
          showTouch()
        }
        if (e.pointerType === 'mouse' && this.touch) {
          this.touch = false
          this.running = false
          $('sprint').classList.remove('on')
          showTouch()
        }
      },
      true,
    )
    this.canvas.addEventListener('pointerdown', (e) => {
      if (!active() || document.pointerLockElement) return
      if (e.pointerType === 'mouse' && !this.touch) this.lock()
      this.canvas.setPointerCapture(e.pointerId)
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
    })
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.drag?.id !== e.pointerId || document.pointerLockElement) return
      turn(e.clientX - this.drag.x, e.clientY - this.drag.y, this.touch)
      this.drag.x = e.clientX
      this.drag.y = e.clientY
    })
    const pad = $('pad'),
      knob = $('knob')
    const stick = (e: PointerEvent) => {
      if (!this.pad || this.pad.id !== e.pointerId) return
      const b = pad.getBoundingClientRect()
      const x = e.clientX - b.left - b.width / 2,
        z = e.clientY - b.top - b.height / 2
      const scale = Math.max(b.width * 0.35, Math.hypot(x, z))
      this.pad.x = x / scale
      this.pad.z = z / scale
      knob.style.transform =
        'translate(' + this.pad.x * b.width * 0.31 + 'px,' + this.pad.z * b.width * 0.31 + 'px)'
    }
    pad.onpointerdown = (e) => {
      pad.setPointerCapture(e.pointerId)
      this.pad = { id: e.pointerId, x: 0, z: 0 }
      stick(e)
    }
    pad.onpointermove = stick
    const release = (e: PointerEvent) => {
      if (e.pointerId === this.drag?.id) this.drag = null
      if (e.pointerId === this.pad?.id) {
        this.pad = null
        knob.style.transform = ''
      }
    }
    window.addEventListener('pointerup', release)
    window.addEventListener('pointercancel', release)
    $('sprint').onclick = () => {
      this.running = !this.running
      $('sprint').classList.toggle('on', this.running)
    }
    $('use').onclick = () => interact()
    $('pause').onclick = pause
  }
  lock() {
    if (!this.touch && !document.pointerLockElement) {
      try {
        this.canvas.requestPointerLock?.()?.catch(() => {
          /* Drag look remains available */
        })
      } catch {}
    }
  }
  reset() {
    this.keys.clear()
    this.pad = null
    this.drag = null
    this.running = false
    $('knob').style.transform = ''
    $('sprint').classList.remove('on')
    if (document.pointerLockElement) document.exitPointerLock()
  }
  input() {
    const down = (key: string) => Number(this.keys.has(key))
    return {
      forward: down('KeyW') - down('KeyS') - (this.pad?.z || 0),
      right: down('KeyD') - down('KeyA') + (this.pad?.x || 0),
      run: !!(down('ShiftLeft') || down('ShiftRight') || this.running),
    }
  }
}
