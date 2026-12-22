// Run against a deployed project path, with no local server or mocked resources.
import { chromium, expect } from '@playwright/test'

const site = new URL(process.argv[2] ?? 'https://winson-ai.github.io/OH-Game/')
const root = new URL('./', site).href
const desktop = {width:1366, height:768}
const landscape = {width:844, height:390}
const portrait = {width:390, height:844}

async function play(page, size, watch, mobile) {
  const use = selector => mobile ? page.locator(selector).tap() : page.locator(selector).click()
  await use('.mode')
  await use(`[data-size="${size}"]`)
  await use(`[data-spectator="${watch}"]`)
  await use('.confirm-mode')
  await expect(page.locator('.mode')).toContainText(`${size}V${size}`)
  if (mobile) await use('.start')
  else await page.keyboard.press('Enter')
  const scene = page.locator('.scene')
  await expect(scene).toHaveAttribute('data-engine', '3d')
  await expect(page.locator('canvas.arena-3d')).toBeVisible()
  if (watch) {
    await expect(page.locator('.watch-face')).toHaveCount(size * 2)
    await use('.watch-face.side-1:last-child')
    await expect(page.locator('.camera-info')).toContainText('红方')
    await use('[data-speed="4"]')
    await expect(page.locator('[data-speed="4"]')).toHaveAttribute('aria-pressed', 'true')
    await use('.live-toggle')
    await expect(page.locator('.live-row')).toHaveCount(size * 2)
  } else {
    await expect(page.locator('.line-status .guide-face')).toHaveCount(2 * (size - 1))
    await use('.recall')
    await expect(page.locator('.channel')).toBeVisible()
    if (mobile) {
      const channel = page.locator('.channel')
      await use('.scene')
      await use('.mini')
      await expect(channel).not.toHaveText(await channel.innerText())
      await expect(channel).toBeVisible()
      const stick = page.locator('.joystick')
      const r = await stick.boundingBox()
      const x = r.x + r.width / 2, y = r.y + r.height / 2
      const input = await page.context().newCDPSession(page)
      await input.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x,y}]})
      await input.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x,y:y-35}]})
      await expect(stick).toHaveClass(/active/)
      await expect(page.locator('.channel')).toBeHidden()
      await input.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]})
      await input.detach()
      await page.locator('.spell').first().tap()
    } else {
      await page.keyboard.down('w')
      await expect(page.locator('.channel')).toBeHidden()
      await page.keyboard.up('w')
      await page.mouse.move(820, 330)
      await page.keyboard.press('q')
    }
    await expect(page.locator('.spell b').first()).not.toBeEmpty()
  }
  const timer = page.locator('time')
  await expect(timer).not.toHaveText('00:00')
  if (mobile) {
    await page.setViewportSize(portrait)
    await expect(scene).toHaveCSS('height', portrait.height + 'px')
    await expect(page.locator(watch ? '.live-stats' : '.joystick')).toBeInViewport()
    await page.setViewportSize(landscape)
    await expect(scene).toHaveCSS('width', landscape.width + 'px')
  }
  await expect(timer).not.toHaveText(await timer.innerText())
  await expect(scene).toHaveAttribute('data-engine', '3d')
  const name = `${mobile ? 'touch' : 'desktop'}-${size}v${size}-${watch ? 'watch' : 'play'}`
  if (process.env.SAVE_PLAYTEST) await page.screenshot({path:`release/pages/${name}.jpg`})
  await use('.pause')
  await use('.quit')
  await use('.return')
  await expect(page.locator('.start')).toBeVisible()
  console.log(name, 'passed')
}

const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport:mobile ? landscape : desktop, hasTouch:mobile, isMobile:mobile,
    })
    const errors = []
    const portraits = new Set()
    page.on('pageerror', e => errors.push(e.message))
    page.on('response', r => {
      if (r.status() >= 400 || !r.url().startsWith(root)) errors.push([r.status(), r.url()])
      if (r.ok() && r.url().endsWith('.webp')) portraits.add(r.url())
    })
    page.on('requestfailed', r => errors.push([r.url(), r.failure()?.errorText]))
    await page.goto(site.href, {timeout:60_000})
    await expect(page.locator('h1')).toHaveText('照夜')
    expect(portraits.size).toBe(await page.locator('.roster .card').count())
    await page.evaluate(async () => {
      await document.fonts.load('16px Brush')
      await Promise.all([...document.images].map(img => img.decode()))
    })
    await (mobile ? page.locator('.sound').tap() : page.locator('.sound').click())
    for (const size of [1, 3, 5, 10]) {
      for (const watch of [false, true]) {
        await play(page, size, watch, mobile)
        expect(errors).toEqual([])
      }
    }
    await page.close()
  }
} finally {
  await browser.close()
}
