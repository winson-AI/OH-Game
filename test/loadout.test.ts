import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { heroes } from '../src/game/heroes.ts'
import { applyRunes, canCraft, craftItem, freeComponents, recipes, recommendedCraft,
  recommendedRunes, runeSlots } from '../src/game/loadout.ts'
import { afterDamage, combatPower, movementFactor, skillCooldown } from '../src/game/progression.ts'

const setup = (hero = 0, runes: number[] = []) => new Game(hero, 0, 'team', 'mid', { runes })
const close = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-8)

test('every team hero gets independent rune defaults, duel keeps unmodified stats', () => {
  for (const hero of heroes.keys()) {
    const team = new Game(hero, 3, 'team')
    for (const u of team.units.filter(u => u.kind === 'hero')) {
      const recommended = recommendedRunes(u.hero)
      assert.equal(recommended.length, 3)
      assert.ok(runeSlots.every((slot, i) => slot.choices[recommended[i]]))
      assert.deepEqual(u.runes, recommended)
      assert.notEqual(u.runes, recommended)
    }
    const duel = new Game(hero, 3, 'duel', 'mid', { runes: recommendedRunes(hero) })
    const bare = setup(hero).player
    assert.equal(duel.player.damage, bare.damage)
    assert.equal(duel.player.maxHp, bare.maxHp)
    assert.equal(duel.craft(0), false)
  }
})

test('runic choices apply once, invalid selections never grant partial bonuses', () => {
  const base = setup().player
  const picks = [0, 0, 0]
  const a = setup(0, picks).player
  picks.fill(1)
  applyRunes(a, [0, 0, 0])
  assert.deepEqual(a.runes, [0, 0, 0])
  assert.equal(a.damage, base.damage + 8)
  assert.equal(a.maxHp, base.maxHp + 100)
  assert.equal(a.hp, a.maxHp)
  close(movementFactor(a), 1.05)
  for (const invalid of [[0], [0, 0, 9], [0, 0, .5], [0, 0, 0, 1]]) {
    applyRunes(base, invalid)
    assert.equal(base.damage, a.damage - 8)
    assert.equal(base.hp, a.hp - 100)
  }
  const { player: b, enemy } = setup(0, [1, 1, 1])
  assert.equal(combatPower(b, enemy, 100, false), 110)
  assert.equal(combatPower(b, enemy, 100, true), 100)
  close(afterDamage(b, enemy, 100, true) * b.maxHp, 5)
  close(skillCooldown('team', b, 0), heroes[0].skills[0].cd * .95)
})

test('crafting reserves each component exactly once without losing its stats or breaking caps', () => {
  const g = setup()
  const a = g.player
  a.gold = 349
  assert.equal(g.craft(0), false)
  for (const slot of [0, 5, 2]) assert.ok(g.buy(slot))
  assert.equal(g.craft(0), false)
  assert.equal(freeComponents(a, 0), 1)
  assert.equal(a.gold, 49)
  a.gold++
  const damage = a.damage
  assert.ok(g.craft(0))
  assert.equal(a.gold, 0)
  assert.equal(a.damage, damage)
  assert.equal(freeComponents(a, 0), 0)
  assert.equal(freeComponents(a, 5), 0)
  assert.equal(combatPower(a, g.enemy, 100, true), 112)
  close(afterDamage(a, g.enemy, 100, true) * a.maxHp, 6)
  a.gold = 1000
  assert.equal(g.craft(1), false)
  assert.ok(g.buy(0))
  assert.ok(g.buy(5))
  assert.equal(g.craft(0), false)
  assert.equal(a.gold, 800)
  assert.ok(g.craft(1))
  assert.equal(combatPower(a, g.enemy, 100, false), 110)
  assert.equal(freeComponents(a, 0), 0)
  for (let i = 0; i < 3; i++) assert.ok(g.buy(0))
  assert.equal(g.buy(0), false)
  assert.equal(freeComponents(a, 0), 3)
  assert.equal(g.craft(-1), false)
})

test('defensive and mobility recipes combine with components, runes and blue buff', () => {
  const g = setup(0, [1, 1, 1])
  const a = g.player
  a.gold = 500
  for (const slot of [1, 4, 2, 3]) assert.ok(g.buy(slot))
  assert.ok(g.craft(2))
  assert.ok(g.craft(3))
  assert.equal(a.gold, 0)
  assert.equal(combatPower(g.enemy, a, 100, false), 86)
  assert.equal(combatPower(g.enemy, a, 100, true), 93)
  close(movementFactor(a), 1.11)
  a.blueBuff = 15
  assert.ok(g.cast(0))
  close(a.cds[0], heroes[0].skills[0].cd * .94 * .95 * .95 * .85)
  a.blueBuff = 0
  close(skillCooldown('team', a, 0), heroes[0].skills[0].cd * .94 * .95 * .95)
})

test('AI crafting priorities always choose affordable recipes and then terminate', () => {
  for (const hero of heroes.keys()) {
    const a = setup(hero).player
    a.upgrades.fill(2)
    assert.equal(recommendedCraft(a), -1)
    a.gold = recipes.reduce((sum, recipe) => sum + recipe.cost, 0)
    for (let i = 0; i < recipes.length; i++) {
      const idx = recommendedCraft(a)
      assert.ok(canCraft(a, idx))
      assert.ok(craftItem(a, idx))
      assert.equal(canCraft(a, idx), false)
    }
    assert.deepEqual(a.crafted, recipes.map(() => true))
    assert.equal(a.gold, 0)
    assert.equal(recommendedCraft(a), -1)
  }
})
