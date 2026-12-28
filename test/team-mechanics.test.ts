import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { obstacles, brushes } from '../src/game/map.ts'
import { heroes } from '../src/game/heroes.ts'
import { clearPath, clipMove, walkable } from '../src/game/navigation.ts'
import { strategy } from '../src/game/strategy.ts'

function training(hero = 0, summoner = 2) {
  const g = new Game(hero, 3, 'team', 'top', { summoner, runes: [] })
  for (const u of g.units) {
    if (u === g.player || u.kind === 'monster') continue
    u.stunned = 100
    u.summonerCd = 100
  }
  return g
}

test('terrain blocks straight travel, while click movement follows a valid route around a cliff', () => {
  const g = training()
  const a = g.player
  const wall = obstacles[0]
  Object.assign(a, { x: wall.x + 85, y: wall.y - 94 })
  const goal = { x: a.x, y: wall.y + wall.h + 78 }
  g.move(goal)
  const route = g.route
  assert.ok(route.length >= 4)
  assert.deepEqual(route[0], { x: a.x, y: a.y })
  assert.deepEqual(route.at(-1), goal)
  for (let i = 1; i < route.length; i++) assert.ok(clearPath(route[i - 1], route[i]))
  for (let i = 0; i < 100; i++) {
    const prev = { x: a.x, y: a.y }
    g.tick(1 / 20)
    assert.ok(walkable(a))
    assert.ok(Math.hypot(a.x - prev.x, a.y - prev.y) < 12)
  }
  assert.equal(g.destination, undefined)
  assert.equal(g.route.length, 0)
  assert.ok(Math.hypot(goal.x - a.x, goal.y - a.y) < 1)
  g.move({ x: wall.x + 85, y: wall.y + 40 })
  assert.ok(walkable(g.destination!))
})

test('manual movement slides along walls, dash hitboxes and summoner blinks stop before rock', () => {
  const g = training(0, 0)
  const a = g.player
  const wall = obstacles[0]
  Object.assign(a, { x: wall.x + 85, y: wall.y - 94 })
  Object.assign(g.enemy, { x: a.x, y: wall.y + wall.h + 53 })
  const contact = clipMove(a, g.enemy, a.radius)
  g.cast(1, g.enemy)
  assert.ok(Math.abs(a.y - contact.y) < .01 && a.y < wall.y && walkable(a))
  assert.equal(g.enemy.hp, g.enemy.maxHp)
  g.direction({ x: 1, y: 1 })
  g.tick(0.25)
  assert.ok(a.x > wall.x + 105 && a.y < wall.y && walkable(a))
  g.direction({ x: 0, y: 0 })
  a.y = wall.y - 94
  assert.ok(g.summon({ x: a.x, y: g.enemy.y }))
  assert.ok(a.y < wall.y && walkable(a))
  assert.equal(a.summonerCd, 32)
  assert.equal(g.summon({ x: a.x, y: 350 }), false)
})

test('summoner heal is team-only, respects range and interrupts recall', () => {
  const g = training(0, 1)
  const ally = g.units.find(u => u.team === 0 && u.kind === 'hero' && u !== g.player)!
  const far = g.units.find(u => u.team === 0 && u.kind === 'hero' && u !== g.player && u !== ally)!
  for (const u of [g.player, ally, far, g.enemy]) Object.assign(u, { hp: 200, x: 2000, y: 1600 })
  far.x += 280
  assert.ok(g.recall())
  assert.ok(g.summon())
  assert.equal(g.player.recallTime, 0)
  assert.equal(g.player.summonerCd, 38)
  for (const u of [g.player, ally]) assert.equal(u.hp, 200 + Math.round(u.maxHp * 0.2))
  assert.equal(far.hp, 200)
  assert.equal(g.enemy.hp, 200)
  assert.equal(new Game(0, 3).summon(), false)
})

test('cleanse can be used while stunned, unlike the other summoners', () => {
  for (const index of [0, 1, 2, 3]) {
    const g = training(0, index)
    const a = g.player
    a.stunned = 1
    a.slowed = 2
    assert.equal(g.summon(), index === 3)
    if (index !== 3) {
      assert.equal(a.summonerCd, 0)
      continue
    }
    assert.equal(a.stunned + a.slowed, 0)
    assert.equal(a.summonerCd, 34)
    assert.equal(a.shield, Math.round(a.maxHp * 0.15))
    g.tick(3)
    assert.equal(a.shield, 0)
  }
})

test('monster strike spends no cooldown without a target and deals fixed damage at each level', () => {
  const g = training()
  const a = g.player
  const camp = g.units.find(u => u.camp === 'dragon')!
  assert.equal(g.summon(camp), false)
  assert.equal(a.summonerCd, 0)
  Object.assign(a, { x: camp.x - 280, y: camp.y, level: 4, buff: 20, redBuff: 20, bossBuff: 20 })
  assert.ok(g.summon())
  assert.equal(camp.maxHp - camp.hp, 700)
  assert.equal(a.summonerCd, 18)
  assert.equal(camp.focus, a)
  assert.equal(g.summon(camp), false)
})

test('red and blue camps give different personal buffs for 35 seconds', () => {
  for (const type of ['red', 'blue']) {
    const g = training()
    const a = g.player
    const camp = g.units.find(u => u.camp === type)!
    Object.assign(a, { x: camp.x - 90, y: camp.y })
    camp.hp = 250
    g.summon(camp)
    assert.equal(camp.respawn, 25)
    assert.equal(a.gold, 55)
    if (type === 'red') {
      assert.equal(a.redBuff, 35)
      Object.assign(g.enemy, { x: a.x + 95, y: a.y })
      g.attack(g.enemy)
      g.tick(0.01)
      assert.equal(g.enemy.maxHp - g.enemy.hp, Math.round(a.damage * 1.15))
      assert.ok(g.enemy.slowed > 0.95)
      g.move({ x: 370, y: 1600 })
    } else {
      assert.equal(a.blueBuff, 35)
      g.cast(0)
      assert.equal(a.cds[0], heroes[0].skills[0].cd * 0.85)
    }
    g.tick(35)
    assert.equal(a.redBuff! + a.blueBuff!, 0)
  }
})

test('boss rewards the team, persists through hero death and expires before the next spawn', () => {
  const g = training()
  const a = g.player
  const boss = g.units.find(u => u.camp === 'boss')!
  assert.equal(boss.maxHp, 2900)
  Object.assign(a, { x: boss.x - 80, y: boss.y })
  boss.hp = 100
  assert.ok(g.summon(boss))
  assert.equal(a.gold, 120)
  assert.equal(a.xp, 35)
  assert.equal(boss.respawn, 60)
  for (const u of g.units.filter(u => u.kind === 'hero')) assert.equal(u.bossBuff, u.team === 0 ? 40 : 0)
  const camp = g.units.find(u => u.camp === 'blue')!
  Object.assign(a, { x: camp.x - 90, y: camp.y, hp: 58, blueBuff: 35 })
  g.attack(camp)
  g.tick(0.1)
  assert.equal(camp.maxHp - camp.hp, Math.round(a.damage * 1.12))
  g.tick(1.2)
  assert.equal(a.hp, 0)
  assert.equal(a.blueBuff, 0)
  assert.ok(a.bossBuff! > 38)
  g.tick(8)
  assert.ok(a.hp > 0 && a.bossBuff! > 30)
  g.tick(32)
  assert.equal(a.bossBuff, 0)
  assert.equal(boss.hp, 0)
  g.tick(20)
  assert.equal(boss.hp, boss.maxHp)
})

test('an objective rally scouts fog, then helpers attack the visible boss', () => {
  const g = training()
  const boss = g.units.find(u => u.camp === 'boss')!
  const bot = g.units.find(u => u.team === 0 && u.role === 'bot')!
  Object.assign(bot, {x:1500, y:2210, stunned:0})
  g.rally({x:boss.x,y:boss.y})
  g.tick(.1)
  assert.equal(g.visible(boss),false)
  assert.notEqual(bot.focus,boss)
  g.tick(4)
  assert.equal(bot.focus,boss)
  assert.ok(boss.hp < boss.maxHp)
  assert.equal(g.player.cs,0)
})

test('fire warrior dashes, stuns, and carries a moving, multi-hit storm', () => {
  const g = training(8)
  const a = g.player
  Object.assign(a, { x: 1990, y: 1600, cooldown: 4 })
  Object.assign(g.enemy, { x: 2190, y: 1600, stunned: 0 })
  assert.ok(g.cast(0, g.enemy))
  assert.equal(g.enemy.slowed, 1.5)
  assert.ok(g.cast(1, g.enemy))
  assert.equal(g.enemy.stunned, 0.75)
  assert.equal(a.x, 2190)
  g.enemy.stunned = 4
  assert.ok(g.cast(2))
  const hp = g.enemy.hp
  g.tick(1.7)
  assert.equal(hp - g.enemy.hp, 5 * Math.round(a.damage * 0.66))
})

test('water mage slows, shields and stuns after a telegraphed delay', () => {
  const g = training(9)
  const a = g.player
  Object.assign(a, { x: 1990, y: 1600, cooldown: 4 })
  Object.assign(g.enemy, { x: 2190, y: 1600, stunned: 0 })
  assert.ok(g.cast(1, g.enemy))
  assert.equal(g.enemy.slowed, 2)
  assert.equal(a.shield, Math.round(a.maxHp * 0.12))
  assert.ok(g.cast(2, g.enemy))
  assert.ok(g.effects.some(e => e.kind === 'warn' && e.radius === 180))
  g.enemy.stunned = 0.8
  g.tick(0.81)
  assert.ok(g.enemy.stunned > 1.1 && g.enemy.stunned <= 1.2)
})

test('junglers can approach via brush and abandon the ambush when the target disappears', () => {
  const g = training()
  const jungler = g.units.find(u => u.role === 'jungle' && u.team === 0)!
  const towers = [0, 1].map(t => g.units.filter(u => u.team === t && u.kind === 'tower'))
  const bases = g.units.filter(u => u.kind === 'core')
  const bush=brushes.find(p=>p.y===1360)!
  Object.assign(jungler, { x: bush.x-240, y: bush.y+38 })
  Object.assign(g.enemy, { x: bush.x+320, y: bush.y })
  const decide = () => strategy(jungler, g.units.filter(u => g.visible(u)), towers, bases, 26, false, () => true)
  assert.equal(decide().kind, 'ambush')
  g.enemy.x = 3800
  assert.notEqual(decide().kind, 'ambush')
})
