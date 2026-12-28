import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { duelWidth } from '../src/game/map.ts'
import { heroes } from '../src/game/heroes.ts'
import { chooseHero, chooseRole, defaultPlan, rolesFor, validPlan } from '../src/game/plans.ts'

test('1v1 is always mid, uses both selected heroes and keeps duel equipment', () => {
  const plan = defaultPlan(3, 'support', 1)
  assert.deepEqual(rolesFor(1), ['mid'])
  chooseHero(plan[0], 0, 8)
  chooseHero(plan[1], 0, 9)
  assert.ok(validPlan(plan, 1))
  const g = new Game(0, 1, 'duel', 'top', {size: 1, spectator: true, plan, summoner: 2, runes: [1, 1, 0]})
  assert.equal(g.player.hero, 8)
  assert.equal(g.enemy.hero, 9)
  for (const hero of [g.player, g.enemy]) {
    assert.equal(hero.role, 'mid')
    assert.equal(hero.summoner, -1)
    assert.equal(hero.runes, undefined)
    assert.equal(hero.upgrades.length, 3)
  }
  plan[0].picks[0].role = 'top'
  assert.equal(validPlan(plan, 1), false)
  assert.equal(g.plan?.[0].picks[0].role, 'mid')
})

test('duel AI mirrors movement and changes retreat decisions independently for both sides', () => {
  for (const side of [0, 1]) {
    const plan = defaultPlan(0, 'mid', 1)
    plan[1].picks[0].hero = 0
    plan[side].difficulty = 'hard'
    plan[1 - side].difficulty = 'easy'
    const g = new Game(0, 3, 'duel', 'mid', {spectator: true, plan})
    g.tick(2)
    assert.ok(g.player.x > g.player.spawn.x && g.enemy.x < g.enemy.spawn.x)
    assert.ok(Math.abs(g.player.x + g.enemy.x - duelWidth) < 1e-6)
    const pair = [g.player, g.enemy]
    for (const u of pair) u.hp = u.maxHp / 4
    g.tick(0.1)
    assert.equal(pair[side].returning, true)
    assert.equal(pair[1 - side].returning, false)
  }
})

test('10v10 drafts fill two of each role and keep the chosen hero on either side', () => {
  for (const hero of heroes.keys()) for (const role of rolesFor(10)) {
    const plan = defaultPlan(hero, role, 10)
    assert.ok(validPlan(plan, 10))
    assert.equal(validPlan(plan, 5), false)
    assert.deepEqual(plan[0].picks[0], {hero, role})
    for (const side of plan) {
      assert.equal(new Set(side.picks.map(p => p.hero)).size, 10)
      for (const job of rolesFor(10)) assert.equal(side.picks.filter(p => p.role === job).length, 2)
    }
  }
  const plan = defaultPlan(3, 'top', 10)
  chooseHero(plan[0], 0, 0)
  chooseRole(plan[0], 9, 'top')
  chooseRole(plan[1], 9, 'jungle')
  assert.deepEqual(plan[0].picks[0], {hero: 0, role: 'top'})
  assert.deepEqual(plan[0].picks[9], {hero: 3, role: 'top'})
  assert.ok(validPlan(plan, 10))
  plan[0].picks[1].role = 'top'
  assert.equal(validPlan(plan, 10), false)
  plan[0].picks[1].role = 'mid'
  plan[0].picks[1].hero = 0
  assert.equal(validPlan(plan, 10), false)
})

test('10v10 separates spawns and splits both jungle and support pairs across the map', () => {
  const g = new Game(4, 6, 'team', 'jungle', {size: 10, spectator: true})
  for (const team of [0, 1]) {
    const roster = g.units.filter(u => u.team === team && u.kind === 'hero')
    assert.equal(new Set(roster.map(u => [u.x, u.y].join())).size, 10)
    for (const job of ['support', 'jungle'])
      assert.deepEqual(roster.filter(u => u.role === job).map(u => u.lane).sort(), [0, 2])
  }
  g.tick(0.1)
  for (const team of [0, 1]) {
    const pair = g.units.filter(u => u.team === team && u.role === 'jungle')
    assert.ok(pair.every(u => u.plan?.kind === 'hunt'))
    assert.deepEqual(pair.map(u => u.plan!.target.y), [980, 2220])
  }
  const play = new Game(8, 2, 'team', 'top', {size: 10})
  play.tick(0.1)
  assert.equal(play.units.filter(u => u.kind === 'hero' && u.plan).length, 19)
  assert.equal(play.player.hero, 8)
  assert.ok(play.cast(0))
})

for (const size of [1, 10] as const) {
  test(`${size}v${size} custom spectator matches block player actions and finish with gear, damage and kill records`, () => {
    const plan = defaultPlan(0, 'top', size)
    plan[0].tactic = 'hunt'
    plan[1].tactic = 'siege'
    const g = new Game(1, 2, size === 1 ? 'duel' : 'team', 'mid', {size, spectator: true, plan})
    assert.equal(g.size, size)
    assert.deepEqual(g.plan, plan)
    for (const side of [0, 1]) {
      const roster = g.units.filter(u => u.team === side && u.kind === 'hero')
      assert.deepEqual(roster.map(({hero, role}) => ({hero, role})), plan[side].picks)
    }
    g.move({x: 10, y: 10})
    assert.equal(g.destination, undefined)
    assert.equal(g.cast(0), false)
    assert.equal(g.recall(), false)
    g.tick(480)
    assert.notEqual(g.winner, null)
    assert.ok(g.units.some(u => u.kind === 'core' && !u.hp && u.team !== g.winner))
    assert.ok(g.killLog.some(e => e.first))
    assert.equal(g.killLog.length, g.units.reduce((n, u) => n + u.deaths, 0))
    for (const u of g.units.filter(u => u.kind === 'hero')) {
      assert.ok(u.stats.heroDamage > 0)
      assert.ok(u.upgrades.some(rank => rank > 0))
    }
  })
}

test('mirror duel in pursuit mode can break the late double siege stalemate', () => {
  const plan = defaultPlan(7, 'mid', 1)
  plan[1].picks[0].hero = 7
  plan[0].tactic = plan[1].tactic = 'hunt'
  const g = new Game(0, 1, 'duel', 'mid', {spectator: true, plan})
  for (let i = 0; i < 480 * 60 && g.winner === null; i++) g.tick(1 / 60)
  assert.notEqual(g.winner, null)
})
