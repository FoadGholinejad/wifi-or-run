import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
mkdirSync('.qa', { recursive: true })
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
})
const p = await browser.newPage({ viewport: { width: 1366, height: 768 } })
const errors = []
p.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text())
  console.log(m.type(), m.text().slice(0, 600))
})
p.on('pageerror', (m) => errors.push(m.message))
const snap = async (name) => await p.screenshot({ path: '.qa/' + name + '.jpg', quality: 94 })
const state = (view) => p.locator('body[data-view=' + view + ']').waitFor({ timeout: 24000 })
try {
  await p.goto(process.env.URL || 'http://127.0.0.1:5173/')
  await p.waitForTimeout(2100)
  await snap('menu')
  await p.locator('#start').click()
  await state('playing')
  await p.waitForTimeout(500)
  assert.ok(await p.evaluate(() => document.pointerLockElement?.id === 'world'))
  await snap('spawn')
  await p.keyboard.press('e')
  await p.waitForTimeout(1600)
  await snap('activated')
  await p.locator('#status.alert').waitFor({ timeout: 18000 })
  await p.waitForTimeout(6120)
  await snap('chase')
  await state('lost')
  await snap('caught')
  assert.equal(await p.locator('#heading').textContent(), 'اتصال به اینترنت ملی برقرار شد!')
  await p.waitForTimeout(930)
  await snap('lost')
  await p.keyboard.press('r')
  await state('playing')
  assert.equal(await p.locator('#time').textContent(), '۰۰:۰۰')
  await p.keyboard.press('e')
  await p.waitForTimeout(420)
  await p.keyboard.press('p')
  await state('pause')
  const timer = await p.locator('#time').textContent()
  await p.waitForTimeout(1200)
  assert.equal(await p.locator('#time').textContent(), timer)
  await snap('pause')
  await p.locator('#actions .primary').click()
  await state('playing')
  await p.waitForTimeout(1200)
  assert.notEqual(await p.locator('#time').textContent(), timer)
  assert.deepEqual(errors, [])
  console.log('Capture, restart, pause, clock and resume passed')
} finally {
  await browser.close()
}
