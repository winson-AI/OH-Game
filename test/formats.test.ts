import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { heroes } from '../src/game/heroes.ts'
import { width, roleNames, type Role } from '../src/game/map.ts'
import { lineup } from '../src/game/strategy.ts'

test('trios draft one unique hero per lane on both sides, including role fallback', () => {
  for (const role of Object.keys(roleNames) as Role[]) {
    const lane = role === 'support' ? 'bot' : role === 'jungle' ? 'mid' : role
    for (const hero of heroes.keys()) {
      const game = new Game(hero, 2, 'team', role, {size: 3, summoner: 1, runes: [1, 1, 1]})
      assert.equal(game.size, 3)
      assert.equal(game.spectator, false)
      assert.equal(game.player.hero, hero)
      assert.equal(game.player.summoner, 1)
      assert.deepEqual(game.player.runes, [1, 1, 1])
      assert.equal(game.player.role, lane)
      assert.equal(game.enemy.role, lane)
      for (const team of [0, 1] as const) {
        const roster = game.units.filter(u => u.kind === 'hero' && u.team === team)
        assert.deepEqual(roster.map(u => u.lane).sort(), [0, 1, 2])
        assert.equal(new Set(roster.map(u => u.hero)).size, 3)
        assert.deepEqual(roster.map(({hero, role}) => ({hero, role})), lineup(team ? 2 : hero, role, team, 3))
      }
    }
  }
})

test('3v3 retains the three lanes, jungle and human controls, while default and duel keep their formats', () => {
  const game = new Game(0, 3, 'team', 'mid', {size: 3})
  assert.equal(game.units.filter(u => u.kind === 'tower').length, 18)
  assert.equal(game.units.filter(u => u.kind === 'monster').length, 6)
  game.tick(1)
  assert.equal(game.player.x, game.player.spawn.x)
  assert.equal(game.units.filter(u => u.plan).length, 5)
  game.move({x: 950, y: 1600})
  game.tick(0.5)
  assert.ok(game.player.x > game.player.spawn.x)
  assert.ok(game.cast(0))
  game.rally({x: 1450, y: 1600})
  assert.equal(game.effects.filter(e => e.text === '支援').length, 2)
  const standard = new Game(0, 3, 'team')
  assert.equal(standard.size, 5)
  assert.equal(standard.spectator, false)
  const duel = new Game(0, 3, 'duel', 'top', {size: 3})
  assert.equal(duel.size, 1)
  assert.equal(duel.units.filter(u => u.kind === 'hero').length, 2)
  assert.equal(duel.spectator, false)
  assert.ok(duel.cast(0))
  const watchDuel = new Game(0, 3, 'duel', 'top', {size: 3, spectator: true})
  assert.equal(watchDuel.size, 1)
  assert.equal(watchDuel.spectator, true)
  assert.equal(watchDuel.cast(0), false)
})

for (const size of [3, 5] as const) {
  test(`${size}v${size} observers cannot direct, cast, rally, interrupt recalls or purchase on behalf of bots`, () => {
    const game = new Game(0, 3, 'team', 'mid', {size, spectator: true})
    const blue = game.player
    blue.gold = 500
    blue.upgrades[0] = blue.upgrades[5] = 1
    assert.equal(game.buy(1), false)
    assert.equal(game.craft(0), false)
    assert.equal(blue.gold, 500)
    assert.equal(game.recall(), false)
    blue.recallTime = 2
    const dest = {x: 900, y: 1400}
    game.move(dest)
    game.direction({x: 1, y: 0})
    game.attack()
    game.rally(dest)
    assert.equal(game.cast(0, dest), false)
    assert.equal(game.summon(dest), false)
    assert.equal(game.destination, undefined)
    assert.equal(game.rallyPoint, undefined)
    assert.equal(blue.recallTime, 2)
    assert.equal(blue.focus, null)
    assert.equal(game.effects.length, 0)
  })

  test(`${size}v${size} blue captain uses AI cleansing and sees only its own team's shared vision`, () => {
    const game = new Game(0, 3, 'team', 'top', {size, spectator: true})
    Object.assign(game.player, {x: width/2, y: 405, stunned: 1, hitAt: 0})
    Object.assign(game.enemy, {x: width/2, y: 236, stunned: 2, summonerCd: 10})
    game.tick(0.05)
    assert.ok(game.player.summonerCd > 0)
    assert.equal(game.player.stunned, 0)
    assert.equal(game.visible(game.enemy, 0), false)
    assert.equal(game.visible(game.enemy, 1), true)
    assert.notEqual(game.player.plan?.target, game.enemy)
    assert.ok(game.player.cds.every(cd => cd === 0))
    game.enemy.revealed = 1.8
    game.tick(0.1)
    assert.ok(game.player.cds.some(cd => cd > 0))
  })

  test(`${size}v${size} autonomous matches draft, farm, rotate, gear up and destroy a core without input`, () => {
    const game = new Game(0, 3, 'team', 'top', {size, spectator: true})
    const roster = game.units.filter(u => u.kind === 'hero')
    assert.equal(roster.length, size * 2)
    game.tick(1)
    assert.ok(roster.every(u => u.plan && u.moving))
    const plans = new Set<string>()
    while (game.winner === null && game.time < 480) {
      game.tick(1)
      for (const hero of roster) if (hero.plan) plans.add(hero.plan.kind)
    }
    for (const plan of ['push', 'defend', 'hunt', 'gank']) assert.ok(plans.has(plan), plan)
    assert.ok(roster.every(u => u.upgrades.some(n => n > 0)))
    assert.ok(game.player.crafted?.some(Boolean))
    assert.ok(game.scores.every(kills => kills > 0))
    assert.notEqual(game.winner, null)
    const destroyed = game.units.find(u => u.kind === 'core' && u.hp === 0)!
    assert.notEqual(destroyed.team, game.winner)
    assert.ok(game.unlocked(destroyed))
    const end = game.time
    game.tick(1)
    assert.equal(game.time, end)
  })
}
