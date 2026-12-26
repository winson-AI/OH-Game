import { expect, test, type Page } from '@playwright/test'

const landscape = { width: 1200, height: 800 }
const portrait = { width: 800, height: 1200 }
test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 1.6, viewport: landscape })

// A 3:2 tablet crosses the 820px breakpoint on rotation. Controls may still
// have bounding boxes while other HUD elements intercept their touches.
async function checkTouchTargets(page: Page, targets: string) {
  const blocked = await page.locator(targets).evaluateAll(nodes => nodes.filter(node => {
    const r = node.getBoundingClientRect()
    return !r.width || !r.height || r.left < 0 || r.top < 0 || r.right > innerWidth ||
      r.bottom > innerHeight || !node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
  }).map(node => node.className))
  expect(blocked, JSON.stringify(page.viewportSize())).toEqual([])
}

for (const size of [1, 3, 5, 10]) {
  for (const watch of [false, true]) {
    test(`tablet ${size}v${size} ${watch ? 'observer' : 'player'} touch across rotation`, async ({ page }, info) => {
      page.on('pageerror', error => { throw error })
      await page.goto('/')
      await page.locator('.sound').tap()
      await page.locator('.mode').tap()
      await page.locator(`[data-size="${size}"]`).tap()
      await page.locator(`[data-spectator="${watch}"]`).tap()
      await page.locator('.confirm-mode').tap()
      await expect(page.locator('.mode')).toContainText(`${size}V${size}`)
      await page.locator('.start').tap()

      const scene = page.locator('.scene')
      const stick = page.locator('.joystick')
      const red = page.locator('.watch-face.side-1').last()
      if (watch) {
        await expect(stick).toHaveCount(0)
        await expect(page.locator('.watch-face')).toHaveCount(2 * size)
        await red.tap()
        await page.locator('.live-toggle').tap()
        await expect(page.locator('.live-row')).toHaveCount(2 * size)
      } else {
        await expect(stick).toBeVisible()
        await expect(page.locator('.line-status .guide-face')).toHaveCount(2 * (size - 1))
        await page.locator('.recall').tap()
        await expect(page.locator('.channel')).toBeVisible()
        const r = (await stick.boundingBox())!
        const touch = await page.context().newCDPSession(page)
        const x = Math.round(r.x + r.width / 2), y = Math.round(r.y + r.height / 2)
        await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
        await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 35 }] })
        await expect(page.locator('.channel')).toBeHidden()
        await expect(stick).toHaveClass(/active/)
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await expect(stick).not.toHaveClass(/active/)
      }

      for (const viewport of [landscape, portrait]) {
        await page.setViewportSize(viewport)
        await expect(scene).toHaveCSS('width', viewport.width + 'px')
        await expect(scene).toHaveCSS('height', viewport.height + 'px')
        await expect(scene).toHaveAttribute('data-engine', '3d')
        const field = page.locator('canvas.arena-3d')
        await expect(field).toHaveCSS('width', viewport.width + 'px')
        await expect(field).toHaveCSS('height', viewport.height + 'px')
        await checkTouchTargets(page, '.mini,.pause,' + (watch
          ? '.watch-face,.live-toggle,.director,.rates button'
          : '.joystick,.spell,.attack,.tower-attack,.recall,.shop,.summon,.rally'))
        if (watch) {
          await expect(red).toHaveAttribute('aria-pressed', 'true')
          await expect(page.locator('.live-stats')).toBeInViewport({ ratio: 1 })
          await page.locator('.live-row').last().scrollIntoViewIfNeeded()
          await expect(page.locator('.live-row').last()).toBeInViewport()
        }
        if (size === 10) await page.screenshot({ path: info.outputPath(`${viewport.width}.jpg`) })
      }
      if (watch) {
        await page.locator('.watch-face.side-0').last().tap()
        await expect(page.locator('.camera-info')).toContainText('蓝方')
        await page.locator('.mini').tap()
        await expect(page.locator('.lens')).toHaveText('自由镜头')
      } else {
        const spell = page.locator('.spell').first()
        await spell.tap()
        await expect(spell.locator('b')).not.toBeEmpty()
        await page.locator('.shop').tap()
        await expect(page.locator('.store')).toBeVisible()
        await page.locator('.continue').tap()
      }
      await page.locator('.pause').tap()
      await page.locator('.quit').tap()
      await page.locator('.return').tap()
      await expect(page.locator('.start')).toHaveText(watch ? '开始观战' : '开始对战')
    })
  }
}
