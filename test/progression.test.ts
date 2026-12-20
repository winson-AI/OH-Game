import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { heroes, upgrades } from '../src/game/heroes.ts'
import { afterDamage, combatPower, itemsFor, movementFactor, passives, recommendedItem,
  skillCooldown, skillRank } from '../src/game/progression.ts'

// Keep other heroes, troops and structures out of the first exchanges.
function encounter(hero = 0, opponent = 0) {
  const g = new Game(hero, opponent, 'team', 'mid', { runes: [] })
  for (const u of g.units) if (u !== g.player) u.stunned = 60
  Object.assign(g.player, { x: 2100, y: 1250, gold: 500 })
  Object.assign(g.enemy, { x: 2190, y: 1250 })
  return g
}

test('duel keeps its shop, cooldowns and original damage even with a shield', () => {
  const g = new Game(0, 1)
  const a = g.player
  assert.deepEqual(itemsFor(g.mode), upgrades)
  assert.deepEqual(a.upgrades, [0, 0, 0])
  a.gold = 500
  a.level = 8
  a.shield = 100
  assert.equal(g.buy(3), false)
  assert.equal(g.buy(2), true)
  assert.equal(a.gold, 400)
  assert.equal(movementFactor(a), 1)
  assert.equal(skillRank(g.mode, a), 1)
  Object.assign(g.enemy, { x: a.x + 100, y: a.y })
  assert.ok(g.cast(0, g.enemy))
  assert.equal(g.enemy.maxHp - g.enemy.hp, Math.round(a.damage * 1.65))
  assert.equal(a.cds[0], heroes[0].skills[0].cd * .94)
})

test('each hero build accounts for manual purchases, spends exactly the cost and stops at caps', () => {
  assert.equal(passives.length, heroes.length)
  assert.equal(new Set(passives.map(p => p.name)).size, heroes.length)
  const shop = itemsFor('team')
  const maxPurchases = shop.reduce((sum, item) => sum + item.max, 0)
  assert.equal(shop.length, 6)
  assert.deepEqual(shop.slice(0, 3), upgrades)
  for (const hero of heroes.keys()) {
    const g = encounter(hero)
    const a = g.player
    a.gold = shop.reduce((sum, item) => sum + item.max * item.cost, 0)
    assert.ok(g.buy(4))
    for (let n = 1; n < maxPurchases; n++) {
      const slot = recommendedItem(a)
      const before = a.gold
      assert.ok(g.buy(slot))
      assert.equal(before - a.gold, shop[slot].cost)
    }
    assert.equal(a.gold, 0)
    assert.equal(recommendedItem(a), -1)
    assert.deepEqual(a.upgrades, shop.map(item => item.max))
    a.gold = 500
    for (const slot of shop.keys()) assert.equal(g.buy(slot), false)
    assert.equal(a.gold, 500)
  }
})

test('automatic skill ranks stack multiplicatively with cooldown equipment on the next cast', () => {
  const g = encounter()
  g.buy(2)
  const a = g.player
  for (const [level, rank, multiplier] of [[3, 1, 1], [4, 2, .92], [6, 2, .92], [7, 3, .84]]) {
    a.level = level
    assert.equal(skillRank(g.mode, a), rank)
    assert.equal(skillCooldown(g.mode, a, 0), heroes[0].skills[0].cd * .94 * multiplier)
  }
  assert.ok(g.cast(0, g.enemy))
  assert.equal(a.cds[0], skillCooldown(g.mode, a, 0))
})

test('boots increase travel speed and stack with slow effects', () => {
  const g = encounter()
  const a = g.player
  for (let i = 0; i < 3; i++) g.buy(3)
  a.slowed = 1
  g.direction({ x: -1, y: 0 })
  const x = a.x
  g.tick(.2)
  assert.ok(Math.abs(x - a.x - .2 * a.speed * 1.18 * .52) < 1e-6)
})

test('armor reduces basic hits before shields, lifesteal ignores shields and overkill', () => {
  const g = encounter()
  const a = g.player, b = g.enemy
  g.buy(5)
  g.buy(5)
  a.hp = 500
  b.upgrades[4] = 2
  b.shield = 11
  g.attack(b)
  g.tick(.01)
  assert.equal(b.maxHp - b.hp, 75)
  assert.equal(a.hp, 509)
  g.cast(0, b)
  assert.equal(b.maxHp - b.hp, 75 + 165)
  assert.equal(a.hp, 509)
  b.hp = 18
  a.cooldown = 0
  g.tick(.01)
  assert.equal(b.hp, 0)
  assert.equal(a.hp, 511)
})

test('offensive and defensive passives follow their conditions, never modifying structures', () => {
  const g = encounter()
  const a = g.player, b = g.enemy
  const tower = g.units.find(u => u.kind === 'tower')!
  a.shield = 100
  assert.equal(combatPower(a, b, 100, false), 120)
  assert.equal(combatPower(a, tower, 100, true), 100)
  a.upgrades[5] = 4
  assert.equal(afterDamage(a, tower, 100, true), 0)
  a.hero = 1
  b.hp = b.maxHp / 2
  assert.equal(combatPower(a, b, 100, true), 100)
  b.hp--
  assert.equal(combatPower(a, b, 100, true), 125)
  assert.equal(combatPower(a, b, 100, false), 100)
  a.hero = 6
  assert.equal(combatPower(a, b, 100, true), 130)
  b.stunned = 0
  assert.equal(combatPower(a, b, 100, true), 100)
  a.hero = 7
  b.x = a.x + 230
  assert.equal(combatPower(a, b, 100, true), 100)
  b.x++
  assert.equal(combatPower(a, b, 100, true), 120)
  b.hero = 3
  b.hp = 200
  b.upgrades[4] = 4
  assert.equal(combatPower(a, b, 100, false), 82)
  assert.equal(combatPower(a, b, 100, true), Math.round(120 * .82 * .72))
  assert.equal(combatPower(tower, b, 100, true), 100)
})

test('frost applies on first slow, assassin resets on hero kill, healer shortens E on projectile impact', () => {
  const frost = encounter(2)
  frost.enemy.stunned = 0
  frost.cast(0, frost.enemy)
  assert.equal(frost.enemy.maxHp - frost.enemy.hp, Math.round(Math.round(frost.player.damage * 1.85) * 1.15))

  const assassin = encounter(4)
  assassin.player.hp = 450
  assassin.player.cds[1] = 3
  assassin.enemy.hp = 100
  assassin.cast(2)
  assert.equal(assassin.enemy.hp, 0)
  assert.equal(assassin.player.cds[1], 0)
  assert.equal(assassin.player.hp, 450 + Math.round(assassin.player.maxHp * .12))

  const support = encounter(5)
  support.player.cds[1] = 4
  support.attack(support.enemy)
  support.tick(.2)
  assert.ok(Math.abs(support.player.cds[1] - 3.1) < 1e-6)
  support.player.hp = 0
  const cd = support.player.cds[1]
  assert.equal(afterDamage(support.player, support.enemy, 100, true), 0)
  assert.equal(support.player.cds[1], cd)
})

test('axe warrior drains actual damage only below half life and stuns on arrival', () => {
  const g = encounter(8)
  const a = g.player, b = g.enemy
  b.stunned = 0
  a.hp = a.maxHp / 2
  assert.ok(g.cast(0, b))
  assert.equal(b.slowed, 1.5)
  assert.equal(a.hp, a.maxHp / 2)
  a.hp = 200
  const before = b.hp
  assert.ok(g.cast(1, b))
  assert.equal(b.stunned, .75)
  assert.equal(a.hp, 200 + Math.round((before - b.hp) * .15))
  b.stunned = 5
  a.cooldown = 5
  const start = b.hp
  assert.ok(g.cast(2))
  g.tick(1.7)
  assert.equal(start - b.hp, 5 * Math.round(a.damage * .66))
})

test('lantern mage gets a shield, delayed stun and a Q refund for each damaging spell', () => {
  const g = encounter(9)
  const a = g.player, b = g.enemy
  a.cooldown = 10
  b.stunned = 0
  b.summonerCd = 10
  b.reaction = 10
  b.cooldown = 10
  assert.ok(g.cast(0, b))
  assert.equal(a.cds[0], 3.4)
  assert.ok(g.cast(1, b))
  assert.equal(a.cds[0], 2.8)
  assert.equal(a.shield, Math.round(a.maxHp * .12))
  assert.equal(b.slowed, 2)
  assert.ok(g.cast(2, b))
  const before = b.hp
  g.tick(.79)
  assert.equal(before, b.hp)
  g.tick(.02)
  assert.equal(before - b.hp, Math.round(a.damage * 3.4))
  assert.ok(b.stunned > 1.1)
  assert.ok(Math.abs(a.cds[0] - 1.39) < 1e-6)
})
