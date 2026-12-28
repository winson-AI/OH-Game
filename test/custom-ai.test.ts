import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { width } from '../src/game/map.ts'
import { chooseHero, chooseRole, defaultPlan, type Tactic } from '../src/game/plans.ts'
import { recommendedRunes } from '../src/game/loadout.ts'
import { recommendedSummoner } from '../src/game/summoners.ts'
import { laneOf, strategy } from '../src/game/strategy.ts'

for (const size of [3, 5] as const) {
  test(`${size}v${size} starts an independent snapshot of both drafts with the captain's loadout`, () => {
    const plan = defaultPlan(0, 'top', size)
    chooseHero(plan[0], 0, 9)
    chooseRole(plan[0], 0, 'mid')
    chooseHero(plan[1], 0, 8)
    chooseRole(plan[1], 0, size === 5 ? 'support' : 'bot')
    const game = new Game(0, 3, 'team', 'top', {size, spectator: true, plan, runes: [1,1,0], summoner: 1})
    assert.equal(game.player.hero, 9)
    assert.equal(game.enemy.hero, 8)
    for (const team of [0, 1] as const) {
      const lineup = game.units.filter(u => u.team === team && u.kind === 'hero')
      assert.deepEqual(lineup.map(({hero,role}) => ({hero,role})), plan[team].picks)
      for (const u of lineup) {
        assert.equal(u.lane, laneOf[u.role!])
        assert.equal(u.summoner, u === game.player ? 1 : recommendedSummoner(u.role!))
        assert.deepEqual(u.runes, u === game.player ? [1,1,0] : recommendedRunes(u.hero))
      }
    }
    plan[0].difficulty = 'easy'
    chooseHero(plan[1], 0, 0)
    assert.equal(game.plan![0].difficulty, 'normal')
    assert.equal(game.plan![1].picks[0].hero, 8)
  })

  test(`${size}v${size} custom sides make different opening decisions and can finish unattended`, () => {
    const plan = defaultPlan(0, 'top', size)
    plan[0].tactic = 'hunt'
    plan[1].tactic = 'siege'
    const game = new Game(0, 3, 'team', 'top', {size, spectator: true, plan})
    game.tick(0.1)
    const roster = game.units.filter(u => u.kind === 'hero')
    assert.ok(roster.some(u => u.team === 0 && u.plan?.kind === 'hunt'))
    assert.ok(roster.filter(u => u.team === 1).every(u => u.plan?.kind === 'push'))
    game.tick(480)
    assert.notEqual(game.winner, null)
    assert.ok(game.units.some(u => u.kind === 'core' && u.hp === 0))
  })
}

test('invalid plans or non-spectator games use the ordinary draft for both sides', () => {
  const plan = defaultPlan(8, 'top', 5)
  const play = new Game(0, 3, 'team', 'mid', {plan})
  assert.equal(play.plan, undefined)
  assert.equal(play.player.hero, 0)
  plan[1].picks[1].role = plan[1].picks[0].role
  const watch = new Game(0, 3, 'team', 'mid', {plan, spectator: true})
  assert.equal(watch.plan, undefined)
  assert.equal(watch.player.hero, 0)
  assert.equal(watch.enemy.role, 'mid')
})

test('difficulty changes decisions and follow-up casts on either side without stat bonuses', () => {
  for (const side of [0, 1] as const) {
    const plan = defaultPlan(0, 'top', 3)
    plan[1].picks = structuredClone(plan[0].picks)
    plan[side].difficulty = 'hard'
    plan[1-side].difficulty = 'easy'
    const game = new Game(0, 3, 'team', 'top', {size: 3, plan, spectator: true})
    const pair = [game.player, game.enemy]
    const hard = pair[side], easy = pair[1-side]
    assert.deepEqual([hard.hp, hard.damage, hard.speed], [easy.hp, easy.damage, easy.speed])
    Object.assign(game.player, {x:2120, y:410})
    Object.assign(game.enemy, {x:2310, y:410})
    game.tick(1/60)
    assert.ok(hard.decisionAt < easy.decisionAt)
    assert.deepEqual(hard.cds, easy.cds)
    game.tick(0.65)
    assert.ok(hard.cds[2] > 0)
    assert.equal(easy.cds[2], 0)
  }
})

test('group rallies on a visible fight, siege escorts the wave, both protect the core', () => {
  const game = new Game(0, 3, 'team', 'top', {size: 3, spectator: true})
  const towers = [0,1].map(team => game.units.filter(u => u.kind === 'tower' && u.team === team))
  const cores = game.units.filter(u => u.kind === 'core')
  const bot = game.units.find(u => u.team === 0 && u.role === 'bot')!
  Object.assign(game.player, {x:width/2, y:410})
  Object.assign(game.enemy, {x:width/2, y:236})
  const decide = (tactic:Tactic) => strategy(bot, game.units.filter(u => game.visible(u)), towers, cores,
    25, true, () => true, 3, tactic)
  assert.equal(decide('group').kind, 'push')
  game.enemy.revealed = 1.8
  assert.equal(decide('group').target, game.enemy)
  assert.equal(decide('siege').kind, 'push')
  Object.assign(game.enemy, {x:390, y:1600})
  for (const tactic of ['group', 'siege', 'hunt', 'balanced'] as const)
    assert.equal(decide(tactic).kind, 'defend')
})
