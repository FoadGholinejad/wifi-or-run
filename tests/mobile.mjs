import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('.qa', { recursive: true })
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const p = await browser.newPage({
  viewport: { width: 393, height: 852 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 1,
})
const errs = []
p.on('console', (m) => {
  if (m.type() === 'error') errs.push(m.text())
  console.log(m.type(), m.text().slice(0, 600))
})
p.on('pageerror', (m) => errs.push(m.message))
const snap = async (name) => await p.screenshot({ path: '.qa/' + name + '.jpg', quality: 94 })
const tap = async (selector) => p.locator(selector).tap()
const wait = async () => p.waitForTimeout(425)
try {
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await p.waitForTimeout(2100)
  await snap('phone')
  await tap('#settings')
  await wait()
  await snap('settings')
  await tap('#audioSwitch')
  await tap('#close')
  await tap('#help')
  await wait()
  await snap('help')
  await tap('#close')
  await tap('#sound')
  await tap('#start')
  await p.locator('body[data-view=playing]').waitFor()
  await wait()
  await snap('mobile')
  await p.setViewportSize({ width: 852, height: 393 })
  await wait()
  await snap('landscape')
  await tap('#pause')
  await wait()
  await snap('mobilePause')
  await tap('#actions button:last-child')
  await wait()
  await snap('mobileMenu')
  await tap('#start')
  await wait()
  await tap('#use')
  await wait()
  await snap('touchAction')
  assert.match(await p.locator('#objective').textContent(), /ماژول/)
  await tap('#sprint')
  assert.ok(await p.locator('#sprint.on').isVisible())
  const session = await p.context().newCDPSession(p)
  const touch = async (type, touchPoints) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints })
  const pad = await p.locator('#pad').boundingBox()
  const x = pad.x + pad.width * 0.5,
    y = pad.y + pad.height * 0.5
  await touch('touchStart', [{ x, y, id: 0 }])
  await touch('touchMove', [{ x: x + 52, y, id: 0 }])
  await p.waitForTimeout(400)
  await touch('touchStart', [
    { x: x + 52, y, id: 0 },
    { x: 480, y: 210, id: 1 },
  ])
  for (let i = 1; i <= 8; i++) {
    await touch('touchMove', [
      { x: x + 52, y, id: 0 },
      { x: 480 + i * 28, y: 210 - i * 4, id: 1 },
    ])
    await p.waitForTimeout(24)
  }
  await snap('multitouch')
  await touch('touchEnd', [])
  await wait()
  await snap('touchTurn')
  assert.equal(await p.locator('#knob').evaluate((el) => el.style.transform), '')
  assert.equal(await p.getAttribute('body', 'data-view'), 'playing')
  assert.deepEqual(errs, [])
  console.log('mobile passed')
} finally {
  await browser.close()
}
