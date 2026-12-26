import { strict as assert } from 'node:assert'
import { join } from 'node:path'

// Duel mode has no live per-player damage table. Read the current match from
// the attack handler's debugger scope without changing the bundle or the clock.
async function observeMatch(cdp) {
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
          if (this.mode !== 'duel' || !this.player?.stats || !this.towers) return
          const p = this.player, t = this.towers[1][0]
          return {x:p.x, y:p.y, hp:p.hp, target:p.focus?.kind, command:this.pursuit,
            inRange:Math.hypot(t.x-p.x,t.y-p.y) < p.range-3, towerHp:t.hp,
            heroDamage:p.stats.heroDamage, towerDamage:p.stats.towerDamage}
        }`
      })).result.value
      if (await read()) return read
    }
  }
  throw new Error('Could not observe the running duel')
}

export async function checkSiege(page, outputDir) {
  for (const selector of ['.mode', '[data-size="1"]', '[data-spectator=false]', '.confirm-mode',
    '.card[data-hero="1"]', '.start']) await page.locator(selector).click()
  const cdp = await page.context().newCDPSession(page)
  try {
    const read = await observeMatch(cdp)
    const until = async predicate => {
      const end = Date.now() + 45000
      for (;;) {
        const state = await read()
        if (predicate(state)) return state
        assert(Date.now() < end && state.hp > 0, 'Duel stalled or player died: ' + JSON.stringify(state))
        await page.waitForTimeout(45)
      }
    }

    // Approach from the upper lane edge. Aim backwards to vault towards the
    // tower, then switch targets while both units and the tower are in reach.
    const keys = page.keyboard
    await keys.down('d')
    await keys.down('w')
    await until(s => s.y < 196)
    await keys.up('w')
    await page.mouse.move(228, 420)
    await until(s => s.x >= 1420)
    await keys.press('j')
    const unit = await read()
    assert.equal(unit.command, 'unit')
    assert.match(unit.target, /^(hero|minion|ranged)$/)
    await until(s => s.x >= 1490)
    await keys.press('e')
    await until(s => s.inRange)
    await keys.up('d')
    await keys.press('k')
    const tower = await read()
    assert.equal(tower.command, 'structure')
    assert.equal(tower.target, 'tower')
    const hit = await until(s => s.towerDamage > tower.towerDamage && s.towerHp < tower.towerHp)
    await page.screenshot({path:join(outputDir, 'duel-siege.jpg')})
    return {unit, tower, hit}
  } finally {
    await cdp.detach()
  }
}
