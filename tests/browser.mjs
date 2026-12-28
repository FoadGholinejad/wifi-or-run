import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('.qa', { recursive: true })
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const p = await browser.newPage({ viewport: { width: 1152, height: 648 } })
const errs = []
p.on('console', (m) => {
  if (m.type() === 'error') errs.push(m.text())
  console.log(m.type(), m.text().slice(0, 600))
})
p.on('pageerror', (m) => errs.push(m.message))
const snap = async (name) => await p.screenshot({ path: '.qa/' + name + '.jpg', quality: 94 })
try {
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await p.waitForTimeout(2100)
  await p.locator('#start').click()
  await p.locator('body[data-view=playing]').waitFor()
  await p.waitForTimeout(300)
  for (let n = 0; n < 5; n++) {
    if (n) {
      await p.keyboard.press('r')
      await p.waitForTimeout(380)
    }
    assert.ok(await p.evaluate(() => document.pointerLockElement?.id === 'world'))
    await p.keyboard.press('e')
    // Drive only by the public HUD through normal keyboard and mouse events.
    await p.evaluate(() => {
      const keys = new Set()
      function key(code, down) {
        if (keys.has(code) === down) return
        if (down) keys.add(code)
        else keys.delete(code)
        window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }))
      }
      const $ = (s) => document.querySelector(s)
      let interact = 0
      let then = performance.now(),
        frames = 0
      window.snaps = []
      function tick(now) {
        if (document.body.dataset.view !== 'playing') {
          console.log(document.body.dataset.view, 'frames', frames)
          return
        }
        const dt = Math.max(0.001, Math.min(0.1, (now - then) * 0.001))
        then = now
        frames++
        const x = $('#way').style.transform
        const action = !$('#action').hidden && !$('#verb').innerText.includes('قفله')
        if (action) {
          key('KeyW', false)
          if (!interact) {
            interact = now
            console.log('Interacting: ' + $('#verb').innerText + ' ' + $('#time').innerText)
            window.snaps.push('step-' + $('#time').innerText)
          } else if (now > interact + 620) {
            key('KeyE', true)
            key('KeyE', false)
            interact = 0
          }
        } else if (x) {
          const a = parseFloat(x.split('(')[1])
          const turn = Math.round(Math.max(-dt * 5.8, Math.min(dt * 5.8, a)) / 0.00235)
          document.dispatchEvent(
            new MouseEvent('mousemove', { movementX: turn, movementY: 0, bubbles: true }),
          )
          key('ShiftLeft', $('#status').classList.contains('alert'))
          key('KeyW', Math.abs(a) < 0.77)
        }
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    let step = 0
    const t = Date.now()
    while ((await p.getAttribute('body', 'data-view')) === 'playing' && Date.now() - t < 110000) {
      if (await p.evaluate(() => window.snaps.shift())) await snap('run' + n + '-' + ++step)
      await p.waitForTimeout(165)
    }
    await p.waitForTimeout(520)
    const result = await p.getAttribute('body', 'data-view')
    await snap('result' + n)
    console.log('Attempt', n, result)
    if (result === 'won') break
    assert.equal(result, 'lost')
  }
  assert.equal(await p.getAttribute('body', 'data-view'), 'won')
  const record = await p.locator('#finalTime').textContent()
  await p.reload()
  assert.equal(await p.locator('.record .best').textContent(), record)
  console.log('Saved best time', record)
  assert.deepEqual(errs, [])
} finally {
  await browser.close()
}
