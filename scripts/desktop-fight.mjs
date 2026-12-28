import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect } from '@playwright/test'

async function startMatch(page, observerSession) {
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
    await expect(team.locator('[data-difficulty]')).toHaveValue('hard')
    await expect(team.locator('[data-tactic]')).toHaveValue('group')
  }
  await click('.save-plan')
  await click('.start')
  // Attach before Playwright waits for the HUD. On a software GL driver
  // showing that HUD can take longer than the entire three-second warmup.
  if (observerSession) await page.locator('.pause').waitFor({state:'attached'})
  const read = observerSession ? await observe(observerSession) : undefined
  await expect(page.locator('.watch-face')).toHaveCount(20)
  await expect(page.locator('.director')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-speed="1"]')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.scene')).toHaveAttribute('data-engine', '3d')
  return read
}

// The release has no test API. Resolve FrameStats from the pause handler's
// live lexical scope in Chromium. No game objects, methods or clocks are patched.
async function observe(cdp) {
  const props = objectId => cdp.send('Runtime.getProperties', { objectId, ownProperties: true })
  const handler = await cdp.send('Runtime.evaluate', { expression: "document.querySelector('.pause').onclick" })
  const scopes = (await props(handler.result.objectId)).internalProperties.find(p => p.name === '[[Scopes]]')
  for (const { value: scope } of (await props(scopes.value.objectId)).result) {
    if (!/^(Block|Closure)/.test(scope.description)) continue
    for (const { value } of (await props(scope.objectId)).result) {
      if (value?.type !== 'object' || !value.objectId) continue
      const observer = await cdp.send('Runtime.callFunctionOn', {
        objectId: value.objectId,
        functionDeclaration: `function() {
          if (typeof this.sample !== 'function' || typeof this.report !== 'function' ||
              typeof this.fight !== 'boolean' || typeof this.warmup !== 'number') return
          const frames = []
          // Snapshot the existing counters in the same task as the first
          // observation. No earlier interval was visible to this observer.
          const existing = this.report().find(r => r.speed === 1 && !r.saving)
          const atAttach = { frames: existing?.all?.frames ?? 0,
            ms: existing?.all?.ms ?? 0, fightFrames: existing?.fight?.frames ?? 0 }
          const sample = () => {
            // Only a new FrameStats.last is proof of a submitted frame. rAF
            // polling itself is never counted, including when drawing skips.
            if (this.last !== undefined && this.warmup <= 0 && this.last !== frames.at(-1)?.[0])
              frames.push([this.last, this.fight])
            requestAnimationFrame(sample)
          }
          sample()
          return { frames, stats: this, atAttach }
        }`
      })
      if (!observer.result.objectId) continue
      return async fn => {
        const { result, exceptionDetails } = await cdp.send('Runtime.callFunctionOn', {
          objectId: observer.result.objectId, functionDeclaration: fn.toString(), returnByValue: true
        })
        assert(!exceptionDetails, exceptionDetails?.text)
        return result.value
      }
    }
  }
  throw new Error('Cannot read the installed game’s draw counters')
}

// Count draws in complete, non-overlapping [start, start+1s) windows. Each
// continuous fight starts a new run. Never join disjoint bursts into a second.
function windows(frames, fightsOnly) {
  const rates = []
  let start, count = 0
  for (const [time, fighting] of frames) {
    while (start !== undefined && time >= start + 1000 - 0.001) {
      rates.push(count)
      start += 1000
      count = 0
    }
    if (fightsOnly && !fighting) {
      start = undefined
      count = 0
      continue
    }
    start ??= time
    count++
  }
  const sorted = [...rates].sort((a, b) => a - b)
  return {
    seconds: rates.length, below30: rates.filter(n => n < 30).length,
    at30: rates.filter(n => n === 30).length, above30: rates.filter(n => n > 30).length,
    minFps: sorted[0] ?? null, p05Fps: sorted[Math.ceil(rates.length * 0.05) - 1] ?? null,
    rates
  }
}

export async function measureFight(page, outputDir) {
  const cdp = await page.context().newCDPSession(page)
  try {
    const read = await startMatch(page, cdp)
    const stats = page.locator('.frame-stats')
    // Keep the game at native speed. Wait through at least 90 seconds and
    // require 20 s of actual fighting after the game's own warm-up.
    for (const seconds of [90, 30, 30, 30, 30]) {
      await page.waitForTimeout(seconds * 1000)
      const elapsed = await read(function() {
        return this.stats.report().find(r => r.speed === 1 && !r.saving)?.fight?.ms || 0
      })
      if (elapsed >= 20000 || await stats.isVisible()) break
    }
    if (!await stats.isVisible()) await page.keyboard.press('Escape')
    await expect(stats).toBeVisible()
    await expect(page.locator('.scene')).toHaveAttribute('data-engine', '3d')
    if (!await stats.evaluate(el => el.open)) await stats.locator('summary').click()
    const rows = await stats.locator('tbody tr').evaluateAll(trs => trs.map(tr =>
      Array.from(tr.cells, cell => cell.textContent.trim())))
    const parse = label => {
      const row = rows.find(([name]) => name === '1× ' + label)
      if (row?.length !== 5) return null
      const [, fps, p95, slow, frames] = row
      return { fps: Number(fps), p95ms: p95 === '>1000' ? p95 : Number(p95),
        slow: Number(slow), frames: Number(frames) }
    }
    const all = parse('全局'), fight = parse('团战')
    const clock = await page.locator('.broadcast time').textContent()
    const resolution = await page.locator('canvas.arena-3d').evaluate(c => [c.width, c.height])
    const backend = await page.locator('canvas.arena-3d').evaluate(c => c.dataset.backend || 'webgl')
    const { samples, counters, atAttach } = await read(function() {
      return { samples: this.frames, counters: this.stats.report(), atAttach: this.atAttach }
    })
    const sample = counters.find(r => r.speed === 1 && !r.saving)
    await stats.screenshot({ path: join(outputDir, 'fight-stats.png') })
    writeFileSync(join(outputDir, 'fight-frames.json'), JSON.stringify({
      columns: ['drawTimestampMs', 'inTeamFight'], samples, counters, atAttach
    }))
    assert(all && fight && sample?.fight && fight.fps > 0, 'Missing normal-speed fight data')
    assert.equal(sample.all.frames, all.frames)
    assert.equal(sample.fight.frames, fight.frames)
    const continuity = { all: windows(samples, false), fight: windows(samples, true) }
    // The final draw has no completed interval. Only compare covered intervals.
    const missed = all.frames - atAttach.frames - Math.max(0, samples.length - 1)
    const missedFight = fight.frames - samples.slice(0, -1).filter(([, active]) => active).length
    const stableOver30 = continuity.fight.seconds > 0 && continuity.fight.minFps > 30 &&
      fight.fps > 30 && fight.p95ms <= 33 && missedFight === 0
    const result = { clock, resolution, backend, all, fight, allMs: sample.all.ms, fightMs: sample.fight.ms,
      continuity, atAttach, missed, missedFight, stableOver30 }
    console.log('10v10 1x hard/group', { clock, resolution, all, fight, atAttach, missed, missedFight, stableOver30 })
    writeFileSync(join(outputDir, 'fight-summary.json'), JSON.stringify(result, null, 2))
    assert.equal(atAttach.fightFrames, 0, 'Observation started after combat')
    assert(sample.all.ms-atAttach.ms >= 86000 && sample.fight.ms >= 20000, 'Insufficient actual play or fight samples')
    assert(Math.abs(missed) <= 2 && Math.abs(missedFight) <= 2, 'Observed draws do not match FrameStats')
    return result
  } finally {
    await cdp.detach()
  }
}

// Record visual evidence in a fresh match after the benchmark has ended.
// Both screenshots use the same director, roster, difficulty and tactics.
export async function captureFight(page, outputDir) {
  await startMatch(page)
  const cdp = await page.context().newCDPSession(page)
  try {
    for (const view of ['3d', 'close']) {
      if (view === 'close') {
        await page.keyboard.press('Escape')
        await page.locator('[data-engine-choice="close"]').click()
        await page.locator('.continue').click()
      }
      const read = await observe(cdp)
      await expect.poll(() => read(function() { return this.stats.fight }),
        { timeout: 75000, intervals: [100, 150, 200] }).toBe(true)
      await expect(page.locator('.scene')).toHaveAttribute('data-engine', '3d')
      await page.screenshot({ path: join(outputDir, 'fight-' + view + '.png'), timeout: 15000 })
    }
  } finally {
    await cdp.detach()
  }

  // Reproduce the same close-up skill at spawn for a side-by-side comparison
  // even when the director chose different teams on the two installations.
  await page.reload({ timeout: 60000 })
  for (const selector of ['.mode', '[data-size="10"]', '[data-spectator=false]', '.confirm-mode', '.start'])
    await page.locator(selector).click()
  await expect(page.locator('.scene')).toHaveAttribute('data-engine', '3d')
  await page.keyboard.press('Escape')
  await page.locator('[data-engine-choice="close"]').click()
  await page.locator('.continue').click()
  await page.waitForTimeout(3000)
  await expect(page.locator('.scene')).toHaveAttribute('data-engine', '3d')
  await page.screenshot({ path: join(outputDir, 'player-close.png'), timeout: 15000 })
  await page.keyboard.press('r')
  await expect(page.locator('.spell b').nth(2)).not.toBeEmpty()
  await page.keyboard.press('q')
  await page.screenshot({ path: join(outputDir, 'player-cast.png'), timeout: 15000 })
}
