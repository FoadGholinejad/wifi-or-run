import './style.css'
import { $, Controls } from './controls.ts'
import { GameAudio } from './audio.ts'
import { icon } from './icons.ts'
import { Run, type Effect } from './run.ts'
import { clamp, distance, wrap } from './navigation.ts'
import type { makeView, Quality } from './view.ts'

type Screen = 'menu' | 'playing' | 'pause' | 'won' | 'lost' | 'help' | 'settings' | 'load' | 'error'
const read = (key: string, def = '') => {
  try {
    return localStorage.getItem('wifi-' + key) ?? def
  } catch {
    return def
  }
}
const save = (key: string, v: string) => {
  try {
    localStorage.setItem('wifi-' + key, v)
  } catch {}
}
const fa = (s: string | number) => String(s).replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d])
function timer(t: number) {
  return fa(
    Math.floor(t / 60)
      .toString()
      .padStart(2, '0') +
      ':' +
      Math.floor(t % 60)
        .toString()
        .padStart(2, '0'),
  )
}
function label(id: string, value: string) {
  const node = $(id)
  if (node.textContent !== value) node.textContent = value
}
document
  .querySelectorAll<HTMLElement>('[data-icon]')
  .forEach((x) => (x.innerHTML = icon(x.dataset.icon!)))
for (let i = 0; i < 42; i++) {
  const p = document.createElement('span')
  const s = 0.7 + Math.random() * 1.7
  p.style.cssText =
    'left:' +
    Math.random() * 100 +
    '%;top:' +
    Math.random() * 115 +
    '%;width:' +
    s +
    'px;height:' +
    s +
    'px;animation-delay:-' +
    Math.random() * 12 +
    's;animation-duration:' +
    (7 + Math.random() * 7) +
    's'
  $('dust').append(p)
}
let screen: Screen = 'menu',
  parent: Screen = 'menu'
let run = new Run(),
  best = Number(read('best')),
  newBest = false
let view: Awaited<ReturnType<typeof makeView>> | undefined
let quality = read('quality', 'auto') as Quality
let reduced = read('reduced', matchMedia('(prefers-reduced-motion: reduce)').matches ? '1' : '0') === '1'
let muted = read('muted') === '1'
let error = false
let direction: ReturnType<Run['directions']>,
  refresh = 0,
  message = '',
  expires = 0
let retort = '',
  retortExpiry = 0,
  lastLook = -0.23
let last = performance.now()
const audio = new GameAudio()
const controls = new Controls(() => (screen === 'playing' ? run : undefined), pause, interact)
const input = (id: string) => $(id) as HTMLInputElement
function records() {
  document.querySelectorAll('.best').forEach((el) => (el.textContent = best > 0 ? timer(best) : '--:--'))
}
records()
function sound() {
  audio.setMuted(muted)
  $('sound').innerHTML = icon(muted ? 'muted' : 'volume')
  $('sound').setAttribute('aria-pressed', String(!muted))
  input('audioSwitch').checked = !muted
  save('muted', String(+muted))
}
sound()
function toggle() {
  audio.unlock()
  muted = !muted
  sound()
  audio.play('ui')
}
$('sound').onclick = toggle
input('audioSwitch').onchange = toggle
input('sensitivity').value = read('sensitivity', '100')
controls.sensitivity = Number(input('sensitivity').value) / 100
input('sensitivity').oninput = () => {
  controls.sensitivity = Number(input('sensitivity').value) / 100
  save('sensitivity', input('sensitivity').value)
}
input('motion').checked = reduced
document.body.classList.toggle('still', reduced)
input('motion').onchange = () => {
  reduced = input('motion').checked
  save('reduced', String(+reduced))
  document.body.classList.toggle('still', reduced)
}
const qualitySelect = $('quality') as HTMLSelectElement
qualitySelect.value = quality
qualitySelect.onchange = () => {
  quality = qualitySelect.value as Quality
  save('quality', quality)
  view?.quality(quality)
}
$('screen').hidden = !document.fullscreenEnabled
$('screen').onclick = () => {
  const action = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
  void action.catch(() => {
    $('screen').hidden = true
  })
}
document.addEventListener('fullscreenchange', () => {
  $('screen').innerHTML = icon(document.fullscreenElement ? 'shrink' : 'expand')
})
const titles = {
  pause: ['pause', 'توقف بازی'],
  won: ['cup', 'وای‌فای وصل شد، فرار کردی!'],
  lost: ['offline', 'اتصال به اینترنت ملی برقرار شد!'],
  help: ['gamepad', 'راهنمای بازی'],
  settings: ['gear', 'تنظیمات'],
  load: ['wifi', 'در حال ورود به اداره…'],
  error: ['offline', 'اتصال برقرار نشد'],
}
function menu(next: Screen) {
  screen = next
  document.body.dataset.view = screen
  const playing = screen === 'playing',
    home = screen === 'menu'
  $('menu').hidden = !(
    home ||
    ((screen === 'settings' || screen === 'help') && parent === 'menu') ||
    screen === 'load' ||
    screen === 'error'
  )
  $('game').hidden = !playing
  $('tools').hidden = !home
  $('overlay').hidden = playing || home
  if (!playing) controls.reset()
  if (home || playing) return
  const [glyph, title] = titles[screen as keyof typeof titles]
  $('emblem').innerHTML = icon(glyph)
  label('heading', title)
  const ended = screen === 'won' || screen === 'lost'
  $('close').hidden = ended || screen === 'load' || screen === 'error'
  $('instructions').hidden = screen !== 'help'
  $('options').hidden = screen !== 'settings'
  $('stats').hidden = !ended
  label(
    'feedback',
    screen === 'won'
      ? newBest
        ? 'رکورد تازه ثبت شد!'
        : 'مجوز خروج صادر شد.'
      : screen === 'lost'
        ? 'مدیر زودتر از تو به دکمهٔ قطع رسید!'
        : screen === 'error'
          ? 'بارگذاری محیط سه‌بعدی ممکن نشد. پشتیبانی از WebGL 2 و شتاب‌دهی سخت‌افزاری را بررسی کن.'
          : '',
  )
  if (ended) {
    label('finalTime', timer(run.time))
    label('finalCount', fa(run.collected + ' از 3'))
  }
  if (screen === 'help') {
    const rows = controls.touch
      ? [
          ['حرکت', 'دستهٔ سمت چپ'],
          ['دوربین', 'کشیدن روی صفحه'],
          ['دویدن', 'دکمهٔ دونده'],
          ['تعامل', 'دکمهٔ دست'],
        ]
      : [
          ['حرکت', 'W A S D'],
          ['دوربین', 'ماوس'],
          ['دویدن', 'Shift'],
          ['تعامل', 'E'],
          ['توقف', 'Esc / P'],
        ]
    $('bindings').innerHTML = rows
      .map(
        ([name, key]) =>
          '<div>' +
          name +
          (!controls.touch && key !== 'ماوس'
            ? '<kbd dir="ltr">' + key + '</kbd>'
            : '<b>' + key + '</b>') +
          '</div>',
      )
      .join('')
  }
  $('actions').replaceChildren()
  function action(text: string, glyph: string, handler: () => void, primary = false) {
    const b = document.createElement('button')
    b.innerHTML = icon(glyph) + text
    if (primary) b.classList.add('primary')
    b.onclick = handler
    $('actions').append(b)
  }
  if (screen === 'pause') {
    action('ادامهٔ بازی', 'play', resume, true)
    action('شروع دوباره', 'again', start)
    action('تنظیمات', 'gear', () => open('settings'))
    action('راهنما', 'gamepad', () => open('help'))
  } else if (ended) action('دوباره بازی کن', 'again', start, true)
  else if (screen === 'error') action('تلاش دوباره', 'again', () => location.reload(), true)
  else if (screen !== 'load') action('باشه', 'ok', back, true)
  if (screen === 'pause' || ended) action('منوی اصلی', 'home', () => menu('menu'))
  $('overlay').scrollTop = 0
}
function open(next: 'help' | 'settings') {
  audio.unlock()
  audio.play('ui')
  parent = screen
  menu(next)
}
function back() {
  if (screen === 'pause') resume()
  else if (screen === 'settings' || screen === 'help') menu(parent)
}
function resume() {
  audio.unlock()
  controls.lock()
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  last = performance.now()
  menu('playing')
}
function start() {
  audio.unlock()
  audio.play('ui')
  if (!view) {
    menu(error ? 'error' : 'load')
    if (!error) controls.lock()
    return
  }
  run = new Run()
  direction = undefined
  refresh = 0
  message = ''
  expires = 0
  retortExpiry = 0
  lastLook = run.player.pitch
  run.event = effect
  $('guide').innerHTML = controls.touch
    ? 'با دسته حرکت کن، برای نگاه کردن بکش و برای تعامل روی دست بزن.'
    : '<span><kbd dir="ltr">W A S D</kbd> حرکت</span><span>ماوس برای نگاه</span><span><kbd>Shift</kbd> دویدن</span><span><kbd>E</kbd> تعامل</span><span><kbd>P</kbd> مکث</span>'
  resume()
  renderHud(0)
}
function pause() {
  if (screen === 'playing') menu('pause')
}
function interact() {
  if (screen === 'playing') run.interact()
}
$('start').onclick = start
$('close').onclick = back
$('help').onclick = () => open('help')
$('settings').onclick = () => open('settings')
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.defaultPrevented) return
  if (e.code === 'Escape' && (screen === 'help' || screen === 'settings')) back()
  if (e.code === 'KeyP' && screen === 'pause') resume()
  if (e.code === 'KeyR' && (screen === 'won' || screen === 'lost' || screen === 'pause')) start()
  if (e.code === 'Enter' && document.activeElement === document.body) {
    if (screen === 'menu' || screen === 'won' || screen === 'lost') start()
    else if (screen === 'pause') resume()
  }
})
function effect(key: Effect) {
  refresh = 0
  audio.play(key)
  if (key === 'win' || key === 'lose') {
    newBest = key === 'win' && (!best || run.time < best)
    if (newBest) {
      best = run.time
      save('best', String(best))
      records()
    }
    if (key === 'lose') {
      const e = run.enemy,
        p = run.player
      p.yaw = Math.atan2(e.x - p.x, p.z - e.z)
      p.pitch = 0
      view?.draw(run, 0, true)
    }
    menu(key === 'win' ? 'won' : 'lost')
    return
  }
  const action = run.action()
  if (key === 'alert' || key === 'search') {
    const jokes =
      key === 'alert'
        ? [
            'مجوز این سه خط آنتن کو؟',
            'فرار، مهرِ دبیرخونه می‌خواد!',
            'رمز رو عوض می‌کنم‌ها!',
            'اول فرمِ درخواستِ وای‌فای!',
          ]
        : ['کجا رفت؟ داشتم قطعش می‌کردم!', 'یک نفر کم شده، دو نفر امضا کنن!']
    retort = 'مدیر: «' + jokes[Math.floor(Math.random() * jokes.length)] + '»'
    retortExpiry = run.time + 4.4
  }
  if (key === 'restore') {
    audio.play('unlock')
    retortExpiry = 0
  }
  const msg = {
    power: 'مدیر بیدار شد! فلش رو دنبال کن.',
    pickup: run.collected === 3 ? 'هر سه ماژول پیدا شد!' : 'ماژول پیدا شد!',
    alert: 'مدیر دیدت! بدو!',
    search: 'ردت رو گم کرد…',
    restore: 'مودم وصل شد! درِ خروجی بازه.',
    locked:
      action === 'incomplete'
        ? 'هنوز همهٔ ماژول‌ها رو نداری.'
        : action === 'locked'
          ? 'اول مودم رو راه بنداز.'
          : 'برای تعامل نزدیک‌تر برو.',
  }
  message = msg[key]
  expires = run.time + (key === 'power' ? 3.2 : 1.75)
}
const objectives = {
  power: 'مودم رو روشن کن',
  collect: 'سه ماژول رو پیدا کن',
  restore: 'به مودم برگرد',
  escape: 'از اداره فرار کن',
  lost: '',
  won: '',
}
const actions = {
  power: 'روشن کردن مودم',
  pickup: 'برداشتن ماژول',
  restore: 'راه‌اندازی مودم',
  escape: 'خروج از اداره',
  locked: 'در قفله',
  incomplete: '',
}
function renderHud(dt: number) {
  const a = run.action(),
    p = run.player
  label('time', timer(run.time))
  label('count', fa(run.collected + ' / 3'))
  label('objective', objectives[run.phase])
  $('guide').hidden = run.phase !== 'power'
  $('action').hidden = !a || !actions[a]
  if (a) label('verb', actions[a])
  $('use').classList.toggle('ready', !!a && a !== 'incomplete' && a !== 'locked')
  const chase = run.mode === 'chase'
  label(
    'status',
    run.time < expires
      ? message
      : run.time < retortExpiry
        ? retort
        : chase
          ? 'مدیر دنبالت می‌دوه!'
          : run.mode === 'search'
            ? 'مدیر داره می‌گرده…'
            : '',
  )
  $('connection').dataset.count = String(run.collected)
  $('status').classList.toggle('alert', chase)
  $('energy').hidden = run.stamina > 0.995 || run.phase === 'power'
  $('energy').querySelector('span')!.style.width = 100 * run.stamina + '%'
  const navigate = !a || a === 'incomplete' || a === 'locked'
  $('pointer').hidden = !navigate
  if (navigate) {
    refresh -= dt
    if (refresh <= 0) {
      direction = run.directions()
      refresh = direction && distance(p, direction.at) < 1.1 ? 0.055 : 0.13
    }
    if (direction) {
      const t = direction.at
      const theta = wrap(Math.atan2(t.x - p.x, p.z - t.z) - p.yaw)
      $('pointer').style.left = 50 + clamp(theta * 0.33, -0.405, 0.405) * 100 + '%'
      $('way').style.transform = 'rotate(' + theta + 'rad)'
      label('meters', fa(Math.max(1, Math.round(direction.meters))) + ' متر')
    }
  } else refresh = 0
}
function frame(now: number) {
  const dt = clamp((now - last) / 1000, 0.0001, 0.12)
  last = now
  if (screen === 'playing' && view) {
    const input = controls.input()
    let remaining = dt
    while (remaining > 0 && !run.over) {
      const step = Math.min(remaining, 1 / 60)
      run.update(step, input)
      remaining -= step
    }
    if (!run.over) {
      // Lift the view off the router after activation unless the player is already looking around.
      if (
        !reduced &&
        run.time > 0 &&
        run.time < 1.1 &&
        lastLook === run.player.pitch &&
        lastLook < -0.07
      ) {
        lastLook = run.player.pitch = Math.min(-0.07, run.player.pitch + dt * 0.23)
      }
      const threat = view.draw(run, dt, reduced)
      $('danger').style.opacity = String(
        threat * (reduced ? 0.65 : 0.77 + 0.14 * Math.sin(run.time * 8)),
      )
      renderHud(dt)
    }
  }
  const p = run.player,
    e = run.enemy
  const pan = Math.sin(Math.atan2(e.x - p.x, p.z - e.z) - p.yaw)
  audio.update(dt, {
    playing: screen === 'playing',
    active: run.phase !== 'power',
    mode: run.mode,
    distance: distance(e, p),
    pan,
    enemySpeed: run.enemySpeed,
    playerSpeed: run.playerSpeed,
  })
  requestAnimationFrame(frame)
}
async function boot() {
  try {
    const [{ makeView }] = await Promise.all([
      import('./view.ts'),
      document.fonts.load('800 32px "Vazirmatn Variable"', 'وای‌فای'),
    ])
    view = await makeView($('world') as HTMLCanvasElement, quality, controls.touch)
    view.draw(run, 0.016, reduced)
    if (screen === 'load') start()
  } catch (e) {
    console.error(e)
    error = true
    if (screen === 'load') menu('error')
  }
}
requestAnimationFrame(frame)
void boot()
