// Run after npm run build. A fresh context installs the built app at the
// repository subpath. Only the match seed is fixed. No direct game-state access.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const server = await preview({ base: '/Playday/', preview: { host: '127.0.0.1', port: 4178 } })
const url = server.resolvedUrls.local[0]
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 896, height: 414 },
    isMobile: true,
    hasTouch: true,
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.setDefaultTimeout(60000)
  await page.addInitScript(() => {
    const random = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = (buf) =>
      buf instanceof Uint32Array && buf.length === 1 ? buf.fill(22) : random(buf)
  })
  const tap = async (key) =>
    page
      .locator('[data-action="' + key + '"]')
      .first()
      .tap()
  const shots = 'test-results/'
  mkdirSync(shots, { recursive: true })
  async function capture(name) {
    await page.waitForTimeout(380)
    await page.screenshot({ path: shots + name + '.png' })
    console.log('Captured', name)
  }
  await page.goto(url)
  await page.waitForSelector('.home .logo')
  await capture('home')
  await page.evaluate(async () => await navigator.serviceWorker.ready.then(() => true))
  await tap('locker')
  await tap('kit-2')
  await tap('face-next')
  await tap('style-next')
  await capture('player')
  await tap('back')
  await tap('settings')
  await tap('sound-0')
  await tap('graphics-2')
  await page.context().setOffline(true)
  await page.reload()
  await tap('settings')
  assert.equal(
    await page
      .locator('.on')
      .allTextContents()
      .then((x) => x.join()),
    'Off,On,Eco',
  )
  await tap('sound-1')
  await tap('back')
  await tap('locker')
  assert.equal(await page.locator('[data-action=kit-2]').getAttribute('aria-pressed'), 'true')
  assert.match(await page.locator('.panel').innerText(), /Focused/)
  await tap('back')
  await page.context().setOffline(false)
  console.log('Offline launch and save persistence passed')
  await tap('setup')
  await tap('cpu-next')
  await tap('games-1')
  assert.match(await page.locator('.panel').innerText(), /Kai/)
  assert.equal(await page.locator('.on').textContent(), '2 games')
  await tap('cpu-prev')
  await tap('games-0')
  await tap('help')
  await tap('back')
  await tap('start')
  await page.waitForSelector('.playing')
  await tap('pause')
  await tap('resume')
  await capture('serve')
  // Swipe serve, wait for real CPU reply and queue a return with touch.
  const cdp = await page.context().newCDPSession(page)
  for (const [type, x] of [
    ['touchStart', 450],
    ['touchMove', 480],
    ['touchEnd', 0],
  ]) {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: 260 }] : [] })
  }
  await page.waitForFunction(() => document.querySelector('.hint')?.textContent.includes('return'))
  await page.touchscreen.tap(540, 265)
  await page.waitForFunction(() => document.querySelector('.hint')?.textContent.includes('Drive'))
  await capture('rally')
  console.log('Swipe service, rally and tap return passed')
  await page.setViewportSize({ width: 667, height: 375 })
  await page.waitForSelector('.call:not(:empty)')
  await capture('point')
  await page.setViewportSize({ width: 375, height: 667 })
  await page.waitForSelector('#turn', { state: 'visible' })
  await page.setViewportSize({ width: 667, height: 375 })
  await tap('resume')
  for (let i = 0; i < 16; i++) {
    await page.waitForFunction(
      () =>
        document.querySelector('.results') || document.querySelector('.hint')?.textContent.includes('serve'),
    )
    if (await page.locator('.results').count()) break
    await page.touchscreen.tap(310, 200)
    await page.waitForFunction(() => !document.querySelector('.hint')?.textContent.includes('serve'))
  }
  await page.waitForSelector('.results')
  await capture('results')
  assert.match(await page.locator('.results').innerText(), /Best rally [3-9]/)
  await tap('start')
  await page.waitForSelector('.playing')
  assert.deepEqual(await page.locator('.score strong').allTextContents(), ['0', '0'])
  await tap('pause')
  await tap('quit')
  await tap('setup')
  assert.match(await page.locator('.record').textContent(), /1 match/)
  assert.deepEqual(errors, [])
  console.log('Score, rotation pause, results, rematch, match history and zero runtime errors passed')
} finally {
  await browser.close()
  await server.close()
}
