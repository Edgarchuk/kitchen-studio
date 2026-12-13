import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'

const live = process.env.LIVE_URL
const server = live
  ? null
  : await preview({ base: '/kitchen-studio/', preview: { host: '127.0.0.1', port: 5189 } })
const url = live || server.resolvedUrls.local[0]
const executablePath =
  process.env.CHROME ||
  (existsSync('/Applications/Google Chrome.app')
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : '/usr/bin/google-chrome')
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
const page = await browser.newPage({
  viewport: { width: 1366, height: 858 },
  hasTouch: true,
  acceptDownloads: true,
})
const errors = []
page.on('pageerror', (err) => errors.push(err.message))
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})
page.on('response', (r) => {
  if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
})
const dir = process.env.BB_THREAD_STORAGE || '/tmp'
const snap = async (name) => {
  await page.waitForTimeout(330)
  await page.screenshot({ path: `${dir}/${name}.jpg`, quality: 90 })
}
const button = (a) => page.locator(`[data-action="${a}"]`)
const tap = async (a) => button(a).tap({ timeout: 5000 })
const load = async () => {
  await page.goto(url)
  await page.waitForSelector('#loading', { state: 'detached', timeout: 20000 })
  await page.waitForLoadState('networkidle')
}
try {
  console.log('Checking', url)
  await load()
  await snap('desktop')
  for (const [w, h, name] of [
    [1024, 768, 'tablet'],
    [768, 1024, 'ipad'],
    [844, 390, 'landscape'],
    [360, 720, 'narrow'],
    [390, 844, 'mobile'],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    await snap(name)
    assert.ok(
      await page.evaluate(() =>
        ['#panel', 'body', 'header', 'nav'].every((el) => {
          const n = document.querySelector(el)
          return n.scrollWidth <= n.clientWidth + 1
        }),
      ),
      `Overflow: ${name}`,
    )
  }
  await tap('filter:3')
  await tap('style:3')
  await snap('sage')
  await tap('undo')
  await tap('redo')
  await tap('mode:plan')
  await snap('plan')
  await tap('mode:walk')
  await snap('walk')
  await tap('mode:orbit')
  await tap('lighting')
  await tap('expand')
  await snap('night')
  await tap('expand')
  await tap('lighting')
  await tap('compare')
  await snap('before')
  await tap('compare')
  await tap('tab:modules')
  await tap('option:plan:2')
  await tap('option:fridge:2')
  await tap('option:sink:2')
  await snap('modules')
  await page.locator('#panel [data-action="slot:storage"]').tap()
  await tap('replace:storage:open')
  await tap('tab:details')
  await tap('option:cover:1')
  await tap('option:cap:1')
  for (const vent of [0, 1, 2, 3, 4, 5, 6, 7]) await tap('option:vent:' + vent)
  await tap('inspect:vent')
  await tap('option:vent:6')
  await snap('ventFocus')
  await tap('inspect:hood')
  for (const hood of [0, 1, 2, 3, 4, 5]) await tap('option:hood:' + hood)
  await snap('hoodFocus')
  await tap('undo')
  assert.equal(await button('option:hood:4').getAttribute('aria-pressed'), 'true')
  await tap('reset')
  await tap('toggle:led')
  await snap('details')
  await tap('tab:materials')
  await tap('surface:lower')
  await tap('mat:pine')
  await page.fill('#tint', '#aabbcc')
  await page.dispatchEvent('#tint', 'change')
  assert.ok((await page.locator('.now').innerText()).includes('#AABBCC'))
  const map = await page
    .locator('.sample .wood')
    .first()
    .evaluate((n) => getComputedStyle(n).backgroundImage)
  assert.ok(map.includes('/kitchen-studio/maps/oak.webp'), map)
  await tap('save')
  await page.fill('dialog input', 'Проверка')
  await page.locator('dialog form button').tap()
  await load()
  assert.equal(await page.textContent('#project'), 'Проверка')
  await tap('projects')
  await tap('new')
  await tap('projects')
  await tap('open:0')
  assert.equal(await page.textContent('#project'), 'Проверка')
  await page.setViewportSize({ width: 1280, height: 840 })
  await page.waitForTimeout(300)
  await page.mouse.click(486, 316)
  console.log('Picked:', await page.locator('h1').innerText())
  await snap('pick')
  await tap('mode:plan')
  await snap('planwide')
  await tap('mode:orbit')
  await tap('compare')
  await snap('beforewide')
  await tap('compare')
  await tap('mode:walk')
  await snap('walkwide')
  await tap('mode:orbit')
  const download = page.waitForEvent('download', { timeout: 5000 })
  await tap('photo')
  assert.ok((await download).suggestedFilename().endsWith('.png'))
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: async (url) => (window.copied = url) },
    })
  })
  await tap('projects')
  await tap('share')
  const shared = await page.evaluate(() => window.copied)
  assert.ok(shared.includes('#v1='))
  await page.goto('about:blank')
  await page.goto(shared)
  await page.waitForSelector('#loading', { state: 'detached' })
  assert.equal(await page.textContent('#project'), 'Вариант по ссылке')
  await tap('tab:details')
  assert.equal(await button('option:hood:4').getAttribute('aria-pressed'), 'true')
  assert.equal(await button('option:vent:6').getAttribute('aria-pressed'), 'true')
  const legacy = JSON.parse(atob(shared.split('#v1=')[1]))
  delete legacy.hood
  await page.goto('about:blank')
  await page.goto(url + '#v1=' + btoa(JSON.stringify(legacy)))
  await page.waitForSelector('#loading', { state: 'detached' })
  await tap('tab:details')
  assert.equal(await button('option:hood:0').getAttribute('aria-pressed'), 'true')
  await tap('tab:materials')
  await tap('surface:lower')
  assert.ok((await page.locator('.now').innerText()).includes('#AABBCC'))
  assert.deepEqual(errors, [])
  console.log('Passed')
} finally {
  console.log(errors.slice(0, 8))
  await browser.close()
  await server?.close()
}
