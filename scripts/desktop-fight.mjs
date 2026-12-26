import assert from 'node:assert/strict'
import { join } from 'node:path'
import { expect } from '@playwright/test'

// Use the shipped game’s own draw intervals and combat detection, including
// their warm-up and pause exclusions. Do not count idle rAFs as combat frames.
export async function measureFight(page, outputDir) {
  const click = selector => page.locator(selector).click()
  await click('.mode')
  await click('[data-size="10"]')
  await click('[data-spectator="true"]')
  await click('.edit-plan')
  await click('.reset-plan')
  for (const side of [0, 1]) {
    const team = page.locator(`.plan-sides [data-side="${side}"]`)
    await team.locator('[data-difficulty]').selectOption('hard')
    await team.locator('[data-tactic]').selectOption('group')
    await expect(team.locator('[data-tactic]')).toHaveValue('group')
  }
  await click('.save-plan')
  await click('.start')
  await expect(page.locator('.watch-face')).toHaveCount(20)
  await expect(page.locator('.director')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-speed="1"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.scene')).toHaveAttribute('data-engine', '3d')
  const stats = page.locator('.frame-stats')
  // Slow software renderers can take much longer to reach the first clash.
  // Check cumulative counters while paused so screenshots do not skew FPS.
  for (const seconds of [45, 30, 30, 30]) {
    await page.waitForTimeout(seconds * 1000)
    if (!await stats.isVisible()) await page.keyboard.press('Escape')
    await expect(stats).toBeVisible()
    await expect(page.locator('.scene')).toHaveAttribute('data-engine', '3d')
    if (!await stats.evaluate(el => el.open)) await stats.locator('summary').click()
    const rows = await stats.locator('tbody tr').evaluateAll(trs => trs.map(tr =>
      Array.from(tr.cells, cell => cell.textContent.trim())))
    const read = label => {
      const row = rows.find(([name]) => name === '1× ' + label)
      if (row?.length !== 5) return null
      const [, fps, p95, slow, frames] = row
      return { fps: Number(fps), p95ms: p95 === '>1000' ? p95 : Number(p95),
        slow: Number(slow), frames: Number(frames) }
    }
    const all = read('全局'), fight = read('团战')
    const clock = await page.locator('.broadcast time').textContent()
    const resolution = await page.locator('canvas.arena-3d').evaluate(c => [c.width, c.height])
    console.log('10v10 1x hard/group', { clock, resolution, all, fight })
    await stats.screenshot({ path: join(outputDir, 'fight-stats.png') })
    if (fight && fight.frames >= 30 && fight.frames >= 5 * fight.fps) {
      assert(all && all.frames >= fight.frames && fight.fps > 0)
      return { clock, resolution, all, fight }
    }
    if (!await page.locator('.continue').isVisible()) break
    await click('.continue')
  }
  throw new Error('Insufficient 1× team-fight samples (need ≥30 frames and ~5 s)')
}
