import { strict as assert } from 'node:assert'
import { join } from 'node:path'

// Read the running match through the installed control handler. The
// observer only returns snapshots and never changes an actor or the clock.
export async function observeMatch(cdp, snapshot) {
  const props = objectId => cdp.send('Runtime.getProperties', {objectId, ownProperties:true})
  const handler = await cdp.send('Runtime.evaluate', {expression:"document.querySelector('.attack').onpointerdown"})
  const scopes = (await props(handler.result.objectId)).internalProperties.find(p => p.name === '[[Scopes]]')
  for (const {value:scope} of (await props(scopes.value.objectId)).result) {
    if (!scope.description.startsWith('Closure')) continue
    for (const {value} of (await props(scope.objectId)).result) {
      if (value?.type !== 'object' || !value.objectId) continue
      const read = async () => (await cdp.send('Runtime.callFunctionOn', {
        objectId:value.objectId, returnByValue:true,
        functionDeclaration:`function() {
          if (!this.player?.stats || !this.towers || !this.units) return
          return (${snapshot.toString()}).call(this)
        }`
      })).result.value
      if (await read()) return read
    }
  }
  throw new Error('Could not observe the running match')
}

function duelSnapshot() {
  const p = this.player, t = this.towers[1][0]
  return {x:Math.round(p.x), y:Math.round(p.y), hp:p.hp, target:p.focus?.kind,
    id:p.focus?.id, targetHp:p.focus?.hp, command:this.pursuit, cooldown:p.cooldown,
    mid:(this.towers[0][0].x+t.x)/2,
    canHitUnit:this.units.some(u=>u.team===1&&u.hp>0&&u.kind!=='tower'&&u.kind!=='core'
      &&Math.hypot(u.x-p.x,u.y-p.y)<p.range-1),
    inRange:Math.hypot(t.x-p.x,t.y-p.y) < p.range-3, towerHp:t.hp,
    heroDamage:p.stats.heroDamage, towerDamage:p.stats.towerDamage}
}

export async function checkSiege(page, outputDir) {
  for (const selector of ['.mode', '[data-size="1"]', '[data-spectator=false]', '.confirm-mode',
    '.card[data-hero="1"]']) await page.locator(selector).click()
  // Keep the narrow attack window reproducible on software GPUs. Only this
  // separate duel advances in fixed steps. Never use its timing for FPS.
  const start = Date.now()
  await page.clock.install({time: start})
  await page.clock.pauseAt(start + 2000)
  await page.keyboard.press('Enter')
  const cdp = await page.context().newCDPSession(page)
  try {
    const read = await observeMatch(cdp,duelSnapshot)
    const until = async (predicate, allowFlight = false) => {
      for (let frame = 0; ; frame++) {
        const state = await read()
        if (predicate(state)) return state
        assert(frame < 180 && (state.hp > 0 || allowFlight), 'Duel stalled or player died: ' + JSON.stringify(state))
        await page.clock.fastForward(50)
      }
    }

    // Approach from the upper lane edge. Wait for a fresh attack cycle on the
    // locked target, then aim backwards to vault towards the tower.
    const keys = page.keyboard
    await keys.down('d')
    await keys.down('w')
    await until(s => s.y < 224)
    await keys.up('w')
    await page.mouse.move(228, 388)
    await until(s => s.x >= s.mid-80 && s.canHitUnit)
    await keys.press('k')
    assert.match(await page.locator('#status.show').textContent(), /敌塔或水晶/)
    await keys.press('j')
    const unit = await read()
    const staleMiss = await page.locator('#status.show').count() > 0
    assert.equal(unit.command, 'unit')
    assert.match(unit.target, /^(hero|minion|ranged)$/)
    const fired = await until(s => s.id === unit.id && s.cooldown > unit.cooldown)
    const unitHit = await until(s => s.id === unit.id && s.targetHp < unit.targetHp && s.x >= s.mid-10)
    // Stop firing at nearby minions during the vault to keep the next shot
    // ready for the tower. Confirm the lock again once in range.
    await keys.press('k')
    await keys.press('e')
    await until(s => s.inRange)
    await keys.up('d')
    await keys.press('k')
    const tower = await read()
    assert.equal(tower.command, 'structure')
    assert.equal(tower.target, 'tower')
    // A projectile already in flight can land just after the tower kills us.
    const hit = await until(s => s.towerDamage > tower.towerDamage && s.towerHp < tower.towerHp, true)
    await page.screenshot({path:join(outputDir, 'duel-siege.jpg')})
    return {staleMiss, unit, fired, unitHit, tower, hit}
  } finally {
    await cdp.detach()
  }
}
