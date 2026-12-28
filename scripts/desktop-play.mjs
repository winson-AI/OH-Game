// Exercise the installed document without modifying it or serving a dev build.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium, expect } from '@playwright/test'
import { measureFight, captureFight } from './desktop-fight.mjs'
import { checkSiege } from './desktop-siege.mjs'
import { checkBattle } from './desktop-battle.mjs'

const checkout = process.argv.includes('--checkout')
const candidate = checkout || process.argv.includes('--installed-candidate')
const { version: sourceVersion } = JSON.parse(readFileSync('package.json', 'utf8'))
const version = checkout ? sourceVersion : process.env.VERSION || sourceVersion
const output = candidate ? 'test-results/checkout' : 'test-results/desktop'
const file = checkout ? `release/github/OH-Game-${version}-offline.html` : process.env.GAME_FILE
const digest = createHash('sha256').update(readFileSync(file)).digest('hex')
if (!checkout) assert.equal(digest, process.env.HTML_HASH, 'Installed HTML differs from the published offline game')
mkdirSync(output, { recursive: true })

// Measure the center of the player's green marker in minimap canvas pixels.
// CSS size, device scale and the two maps' projections are independent.
async function position(page) {
  return page.locator('.mini').evaluate(canvas => {
    const { width, height } = canvas
    const pixels = canvas.getContext('2d').getImageData(0, 0, width, height).data
    const [r, b] = width === 420 ? [71, 192] : [39, 200]
    let x = 0, y = 0, count = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] !== r || pixels[i+1] !== 255 || pixels[i+2] !== b) continue
      x += (i / 4) % width
      y += Math.floor(i / 4 / width)
      count++
    }
    if (count < 5) throw new Error('Player marker not visible')
    return [x / count, y / count].map(v => Number(v.toFixed(2)))
  })
}

const delta = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1])
const moved = (page, from) =>
  expect.poll(async () => delta(from, await position(page)), { timeout: 8000 }).toBeGreaterThan(2)

async function stationary(page, from) {
  await page.waitForTimeout(600)
  const end = await position(page)
  expect(delta(from, end), `Drift from ${from} to ${end}`).toBeLessThan(1)
  return end
}

const actions = [
  ['.attack', 'j', '敌人或野怪'],
  ['.tower-attack', 'k', '敌塔或水晶'],
]

async function mouseAndKeys(page, size) {
  const start = await position(page)
  for (const input of ['mouse', 'keyboard']) {
    for (const [selector, key, hint] of actions) {
      if (input === 'mouse') await page.locator(selector).click()
      else await page.keyboard.press(key)
      await expect(page.locator('#status.show')).toContainText(hint)
    }
  }
  await stationary(page, start)
  const key = size === 1 ? 'd' : 'w'
  await page.keyboard.down(key)
  await moved(page, start)
  await page.keyboard.up(key)
  await page.waitForTimeout(300)
  const keyboard = await stationary(page, await position(page))
  await page.mouse.click(850, 345)
  await moved(page, keyboard)
  const click = await position(page)
  // Cancel the previous left-click route. Only a working right drag can
  // interrupt recall and move the hero in this next check.
  await page.keyboard.press('f')
  await expect(page.locator('.channel')).toBeVisible()
  const beforeDrag = await position(page)
  await page.mouse.move(730, 380)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(860, 305, { steps: 4 })
  await page.mouse.up({ button: 'right' })
  await expect(page.locator('.channel')).toBeHidden()
  await moved(page, beforeDrag)
  const drag = await position(page)
  await page.keyboard.press('q')
  await expect(page.locator('.spell b').first()).not.toBeEmpty()
  return { start, keyboard, click, beforeDrag, drag }
}

async function joystick(page, size) {
  const client = await page.context().newCDPSession(page)
  const send = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  async function center(selector, id) {
    const { x, y, width, height } = await page.locator(selector).boundingBox()
    return { id, x: x + width/2, y: y + height/2 }
  }
  const start = await position(page)
  const stick = page.locator('.joystick')
  const origin = await center('.joystick', 1)
  const steps = []
  for (const [selector, , hint] of actions) {
    const before = await position(page)
    const button = await center(selector, 2)
    // Stay inside the duel base when checking input in isolation. Walking
    // straight down the lane can invite a hostile dash during a slow run.
    const dy = size === 1 && selector === '.tower-attack' ? 4 : -4
    const push = { ...origin, y: origin.y + dy }
    await send('touchStart', origin)
    await send('touchMove', push)
    await send('touchStart', push, button)
    await expect(page.locator('#status.show')).toContainText(hint)
    await expect(stick).toHaveClass(/active/)
    await moved(page, before)
    await send('touchEnd')
    await expect(stick).not.toHaveClass(/active/)
    await page.waitForTimeout(300)
    const stop = await position(page)
    await page.locator('.scene').tap()
    await page.locator('.mini').tap()
    const idle = await stationary(page, stop)
    steps.push({ selector, before, stop, idle })
  }
  await client.detach()
  return { start, steps }
}

async function play(page, size, touch) {
  const use = selector => touch ? page.locator(selector).tap() : page.locator(selector).click()
  await use('.mode')
  await use(`[data-size="${size}"]`)
  await use('[data-spectator="false"]')
  await use('.confirm-mode')
  await expect(page.locator('.mode')).toContainText(`${size}V${size}`)
  await use('.start')
  await expect(page.locator('.scene')).toHaveAttribute('data-engine', '3d')
  await expect(page.locator('canvas.arena-3d')).toBeVisible()
  await expect(page.locator('.line-status .guide-face')).toHaveCount(2 * (size - 1))
  await expect(page.locator('time')).not.toHaveText('00:00', { timeout: 15000 })
  return touch ? joystick(page, size) : mouseAndKeys(page, size)
}

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const report = { version, checkout, candidate, os: process.platform, browser: browser.version(), digest, results: {} }
const failed = []
async function check(name, touch, run) {
  const page = await browser.newPage({
    viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 },
    hasTouch: touch, isMobile: touch, offline: true,
  })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push(r.url()) })
  try {
    await page.goto(pathToFileURL(file).href, { timeout: 60000 })
    await expect(page.locator('.start')).toBeVisible()
    if (!report.renderer) {
      report.renderer = await page.evaluate(() => {
        const gl = document.createElement('canvas').getContext('webgl2')
        const ext = gl?.getExtension('WEBGL_debug_renderer_info')
        return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
      })
      console.log(report)
    }
    report.results[name] = await run(page)
    assert.deepEqual(errors, [])
    console.log(name, JSON.stringify(report.results[name]))
  } catch (e) {
    failed.push(name)
    report.results[name] = { error: e.message, errors }
    console.error(name, e)
  } finally {
    writeFileSync(join(output, 'results.json'), JSON.stringify(report, null, 2))
    await page.screenshot({ path: join(output, name + '.jpg'), timeout: 5000 }).catch(console.warn)
    await page.close()
  }
}

try {
  for (const touch of [false, true]) {
    for (const size of [1, 3, 5, 10]) {
      const name = `${touch ? 'touch' : 'desktop'}-${size}v${size}`
      await check(name, touch, page => play(page, size, touch))
    }
  }
  await check('siege', false, async page => {
    const result = await checkSiege(page, output)
    if (candidate) assert.equal(result.staleMiss, false, 'A successful target switch left the old warning on screen')
    return result
  })
  await check('fight', false, page => measureFight(page, output))
  if(candidate && !report.results.fight?.stableOver30) failed.push('10v10 sustained FPS')
  // A screenshot failure must never overwrite the measured performance.
  await check('visuals', false, async page => {
    await captureFight(page, output)
    return ['fight-3d.png', 'fight-close.png', 'player-close.png', 'player-cast.png']
  })
  if(candidate) for (const size of [1,3,5,10]) {
    await check(`battle-${size}v${size}`,false,page=>checkBattle(page,size,output))
  }
  assert.deepEqual(failed, [], 'Failed playtests: ' + failed.join(', '))
} finally {
  await browser.close()
}
