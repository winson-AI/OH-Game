import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { heroes } from '../src/game/heroes.ts'
import { width, laneY, camps, paths, roleNames, towerSpots, recallDuration, type Role } from '../src/game/map.ts'
import { lineup } from '../src/game/strategy.ts'
import type { Point } from '../src/game/types.ts'

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const setup = (hero = 0, role: Role = 'top') => new Game(hero, 3, 'team', role)
const isolated = (hero = 0) => {
  const g = setup(hero)
  for (const u of g.units) if (u !== g.player && u.kind !== 'monster') {
    u.stunned = 100
    u.summonerCd = 100 // Disable AI cleanse while isolating ability and fog behavior.
  }
  return g
}

test('every hero and role can lead a distinct five-person team on either side', () => {
  for (const role of Object.keys(roleNames) as Role[]) {
    for (const lead of heroes.keys()) {
      const g = setup(lead, role)
      assert.equal(g.mode, 'team')
      assert.equal(g.player.role, role)
      assert.equal(g.enemy.role, role)
      assert.equal(g.enemy.lane, g.player.lane)
      assert.equal(g.enemy.hero, 3)
      for (const team of [0, 1] as const) {
        const players = g.units.filter(u => u.kind === 'hero' && u.team === team)
        assert.equal(players.length, 5)
        assert.equal(new Set(players.map(u => u.hero)).size, 5)
        assert.equal(new Set(players.map(u => u.role)).size, 5)
        assert.deepEqual(players.map(u => u.hero), lineup(team === 0 ? lead : 3, role, team).map(u => u.hero))
        assert.ok(players.every(u => u.hp > 0 && u.damage > 0 && heroes[u.hero]))
      }
    }
  }
})

test('three mirrored lanes advance independently, guard towers and receive reinforcements', () => {
  const g = setup()
  assert.equal(g.units.filter(u => u.kind === 'monster' && u.team === 2).length, camps.length)
  assert.equal(g.units.filter(u => u.kind === 'monster' && u.elite).length, 2)
  assert.equal(g.units.filter(u => u.kind === 'tower').length, 18)
  const first = g.units.filter(u => u.kind === 'minion' || u.kind === 'ranged')
  assert.equal(first.length, 18)
  g.tick(4)
  for (const [lane, path] of paths.entries()) {
    for (const team of [0, 1]) {
      const towers = g.units.filter(u => u.kind === 'tower' && u.lane === lane && u.team === team)
      assert.deepEqual(towers.map(t => t.tier), [0, 1, 2])
      for (const t of towers) {
        assert.equal(distance(t, towerSpots[team][lane + t.tier! * 3]), 0)
        assert.equal(g.unlocked(t), t.tier === 0)
      }
      const wave = first.filter(u => u.team === team && u.lane === lane)
      assert.equal(wave.length, 3)
      for (const u of wave) {
        assert.ok(Math.abs(u.y - laneY(u.lane, u.x)) < 75)
        assert.ok(team === 0 ? u.x > 1400 : u.x < width - 1400)
      }
    }
  }
  g.tick(9)
  const second = g.units.filter(u => !first.includes(u) && (u.kind === 'minion' || u.kind === 'ranged'))
  assert.equal(second.length, 18)
  assert.ok(second.every(u => u.lane === 1 || Math.abs(u.y - 1600) > 500))
})

test('only a fully cleared lane exposes the core, with stronger waves in the breached lane', () => {
  const g = isolated()
  const core = g.units.find(u => u.kind === 'core' && u.team === 1)!
  for (const u of g.units) if (u.team === 1 && u.kind === 'hero') u.x -= 525
  const towers = g.units.filter(u => u.kind === 'tower' && u.team === 1 && u.lane === 0)
  const strike = (target: typeof g.player) => {
    Object.assign(g.player, { x: target.x - 90, y: target.y, cooldown: 0 })
    g.attack(target)
    g.tick(0.1)
  }
  for (const target of [core, towers[2], towers[1]]) {
    strike(target)
    assert.equal(target.hp, target.maxHp)
    assert.ok(!g.unlocked(target))
  }
  for (const tower of towers) {
    assert.ok(g.unlocked(tower))
    assert.ok(!g.unlocked(core))
    tower.hp = 1
    strike(tower)
    assert.equal(tower.hp, 0)
  }
  assert.ok(g.unlocked(core))
  assert.ok(g.units.filter(u => u.kind === 'hero' && u.team === 0).every(u => u.gold > 0))
  assert.ok(g.units.filter(u => u.kind === 'tower' && u.team === 1 && u.lane !== 0).every(u => u.hp === u.maxHp))
  g.tick(13)
  const maxHp = (lane: number) => Math.max(...g.units.filter(u => u.team === 0 && u.kind === 'minion' && u.lane === lane)
    .map(u => u.maxHp))
  assert.ok(maxHp(0) > maxHp(1))
  assert.equal(maxHp(1), maxHp(2))
  core.hp = 1
  strike(core)
  assert.equal(g.winner, 0)
})

test('losing towers in different lanes never bypasses a remaining high ground tower', () => {
  const g = setup()
  for (const tower of g.units.filter(u => u.kind === 'tower' && u.team === 1 && u.tier !== 2)) tower.hp = 0
  assert.equal(g.unlocked(g.units.find(u => u.kind === 'core' && u.team === 1)!), false)
})

test('brush breaks lock, prevents auto-aim, but a manually aimed ground cast still connects', () => {
  const g = isolated(2)
  Object.assign(g.player, { x: width/2, y: 460 })
  Object.assign(g.enemy, { x: width/2, y: 355 })
  assert.equal(g.visible(g.enemy), true)
  g.attack(g.enemy)
  assert.equal(g.player.focus, g.enemy)
  g.enemy.y = 236
  assert.equal(g.visible(g.enemy), false)
  g.tick(0.05)
  assert.equal(g.player.focus, null)
  assert.equal(g.shots.length, 0)
  g.attack(g.enemy)
  assert.equal(g.player.focus, null)
  assert.ok(g.cast(0, g.enemy))
  assert.ok(g.enemy.hp < g.enemy.maxHp)
  assert.equal(g.visible(g.enemy), false)
  const scout = g.units.find(u => u.kind === 'hero' && u.team === 0 && u !== g.player)!
  Object.assign(scout, { x: width/2, y: 242 })
  assert.equal(g.visible(g.enemy), true)
})

test('attacks and skills expose a concealed hero briefly, but not to a distant team', () => {
  for (const cast of [false, true]) {
    const g = isolated()
    Object.assign(g.player, { x: width/2, y: 236 })
    Object.assign(g.enemy, { x: width/2, y: cast ? 435 : 336 })
    assert.equal(g.visible(g.player, 1), false)
    if (cast) assert.ok(g.cast(0, g.enemy))
    else g.tick(0.01)
    assert.equal(g.visible(g.player, 1), true)
    assert.ok(g.player.revealed > 1.75)
    g.enemy.y = 1000
    assert.equal(g.visible(g.player, 1), false)
    g.enemy.y = 435
    g.tick(1.81)
    assert.equal(g.visible(g.player, 1), false)
  }
})

test('both sides plan from shared vision, and bots cannot target unseen heroes in brush', () => {
  const g = isolated()
  Object.assign(g.player, { x: width/2, y: 236, cooldown: 10 })
  Object.assign(g.enemy, { x: width/2, y: 408, stunned: 0 })
  g.tick(0.2)
  assert.ok(g.enemy.cds.every(cd => cd === 0))
  assert.notEqual(g.enemy.plan?.target, g.player)
  g.cast(0, g.enemy)
  g.tick(0.2)
  assert.ok(g.enemy.cds.some(cd => cd > 0))
})

test('recall requires four uninterrupted seconds and resets the destination', () => {
  const g = isolated()
  Object.assign(g.player, { x: 2250, y: 730 })
  g.move({ x: 3200, y: 1500 })
  assert.equal(g.recall(), true)
  assert.equal(g.recall(), false)
  assert.equal(g.destination, undefined)
  g.tick(recallDuration - 0.05)
  assert.ok(distance(g.player, g.player.spawn) > 1100 && g.player.recallTime > 0)
  g.tick(0.05)
  assert.equal(g.player.recallTime, 0)
  assert.equal(g.completedRecalls, 1)
  assert.equal(distance(g.player, g.player.spawn), 0)
})

test('move, direction, attack, cast and incoming damage each interrupt recall', () => {
  for (const interrupt of ['move', 'direction', 'attack', 'cast', 'damage']) {
    const g = isolated()
    Object.assign(g.player, { x: camps[0].x - 90, y: camps[0].y })
    const camp = g.units.find(u => u.kind === 'monster')!
    if (interrupt === 'damage') {
      g.attack(camp)
      g.tick(0.1)
      g.player.shield = 400
      g.player.shieldTime = 5
    }
    assert.equal(g.recall(), true)
    if (interrupt === 'move') g.move({ x: 2020, y: 980 })
    if (interrupt === 'direction') g.direction({ x: -1, y: 0 })
    if (interrupt === 'attack') g.attack()
    if (interrupt === 'cast') g.cast(0, camp)
    if (interrupt === 'damage') g.tick(1.5)
    assert.equal(g.player.recallTime, 0, interrupt)
    assert.equal(g.completedRecalls, 0)
    assert.ok(g.effects.some(e => e.text === '回城中断'), interrupt)
  }
})

test('a low health bot recalls from a safe position', () => {
  const g = isolated()
  Object.assign(g.enemy, { x: 2150, y: 835, hp: 100, stunned: 0 })
  g.tick(0.05)
  assert.ok(g.enemy.recallTime > 0)
  g.tick(4)
  assert.ok(distance(g.enemy, g.enemy.spawn) < 30)
})

test('camps remain neutral until attacked, chase, then return to full health on a leash', () => {
  const g = isolated()
  const a = g.player
  const camp = g.units.find(u => u.kind === 'monster' && !u.elite)!
  Object.assign(a, { x: camp.x - 90, y: camp.y })
  g.tick(1)
  assert.equal(camp.hp, camp.maxHp)
  assert.equal(a.hp, a.maxHp)
  g.attack(camp)
  g.tick(0.2)
  assert.equal(camp.focus, a)
  assert.ok(camp.hp < camp.maxHp && a.hp < a.maxHp)
  g.move({ x: 810, y: 1760 })
  g.tick(1)
  assert.ok(camp.y > camp.spawn.y)
  g.tick(5)
  assert.equal(camp.focus, null)
  assert.equal(camp.hp, camp.maxHp)
  assert.ok(distance(camp, camp.spawn) < 1)
})

test('camp rewards, independent respawn timers, elite damage and expiration', () => {
  const g = isolated()
  const a = g.player
  const camp = g.units.find(u => u.kind === 'monster' && !u.elite)!
  const elite = g.units.find(u => u.kind === 'monster' && u.elite)!
  a.hp = 610
  for (const target of [camp, elite]) {
    target.hp = 1
    Object.assign(a, { x: target.x - 100, y: target.y, cooldown: 0 })
    g.attack(target)
    g.tick(0.02)
    assert.equal(target.hp, 0)
    assert.ok(distance(target.spawn, target) < 1)
    if (target === camp) {
      assert.equal(a.hp, 610 + Math.round(a.maxHp * 0.12))
      assert.equal(a.gold, 55)
      assert.equal(a.xp, 14)
    }
  }
  assert.equal(a.cs, 2)
  assert.equal(a.gold, 155)
  assert.equal(a.xp, 39)
  assert.ok(a.buff! > 34)
  const other = g.units.find(u => u.kind === 'monster' && u.hp > 0)!
  Object.assign(a, { x: other.x - 100, y: other.y, cooldown: 0 })
  g.attack(other)
  g.tick(0.1)
  assert.equal(other.maxHp - other.hp, Math.round(a.damage * 1.2))
  g.move({ x: 100, y: 200 })
  g.tick(25)
  assert.equal(camp.hp, camp.maxHp)
  assert.equal(elite.hp, 0)
  g.tick(11)
  assert.equal(a.buff, 0)
  g.tick(10)
  assert.equal(elite.hp, elite.maxHp)
  assert.equal(elite.respawn, 0)
})

test('support skills affect only friendly, living heroes inside each radius', () => {
  const g = isolated(5)
  const allies = g.units.filter(u => u.kind === 'hero' && u.team === 0 && u !== g.player)
  const near = allies[0], far = allies[1], fringe = allies[2]
  const creep = g.units.find(u => u.kind === 'minion' && u.team === 0)!
  const crowd = [g.player, near, far, fringe, g.enemy, creep]
  for (const u of crowd) Object.assign(u, { x: 2000, y: 1250, hp: 100 })
  far.x += 385
  fringe.x += 315
  g.cast(1)
  g.cast(2)
  for (const u of crowd) {
    const inRange = u === g.player || u === near
    assert.equal(u.hp, inRange ? 100 + Math.round(u.maxHp * 0.14) : 100)
    assert.equal(u.shield, inRange || u === fringe ? Math.round(u.maxHp * 0.18) : 0)
  }
})

test('lightning dash and delayed moon strike apply distinct stuns', () => {
  for (const hero of [6, 7]) {
    const g = isolated(hero)
    Object.assign(g.enemy, { x: g.player.x + 185, y: g.player.y, stunned: 0 })
    g.cast(hero === 6 ? 1 : 2, g.enemy)
    if (hero === 6) assert.equal(g.enemy.stunned, 0.6)
    else {
      assert.equal(g.enemy.stunned, 0)
      g.tick(0.81)
      assert.ok(g.enemy.stunned > 0.9)
    }
  }
})

test('rally recruits two healthy allies, supports cancellation, and expires in 12 s', () => {
  const g = setup()
  const point = { x: 870, y: 1300 }
  g.rally(point)
  const crew = g.units.filter(u => g.effects.some(e => e.recipient === u.id && e.text === '支援'))
  assert.equal(crew.length, 2)
  assert.ok(crew.every(u => u.team === 0 && u !== g.player))
  g.tick(5)
  assert.ok(crew.every(u => distance(u, point) < 160))
  g.rally(null)
  g.tick(2)
  assert.ok(crew.every(u => distance(u, point) > 210))
  g.rally(point)
  g.tick(15)
  assert.ok(crew.some(u => distance(u, point) > 300))
})

test('AI jungles on both sides, joins fights, buys upgrades, defends and wins against inactivity', () => {
  const g = setup()
  const junglers = g.units.filter(u => u.role === 'jungle')
  g.tick(2)
  assert.equal(junglers.length, 2)
  assert.ok(junglers.every(u => u.plan?.kind === 'hunt'))
  g.tick(3)
  assert.ok(junglers.every(u => u.cs > 0 && u.summonerCd > 0))
  const plans = new Set<string>(['hunt'])
  let retreat = false
  for (let i = 0; i < 420 && g.winner === null; i++) {
    g.tick(1)
    for (const u of g.units) {
      if (u.plan) plans.add(u.plan.kind)
      if (u.kind === 'hero' && u.returning) retreat = true
    }
    assert.ok(g.units.length < 140 && g.effects.length < 250)
  }
  for (const plan of ['push', 'hunt', 'gank', 'defend']) assert.ok(plans.has(plan), plan)
  assert.ok(retreat)
  assert.ok(junglers.every(u => u.cs && u.level > 1 && u.upgrades.some(n => n > 0)))
  assert.equal(g.winner, 1)
  assert.ok(g.scores.every(n => n > 0))
})

test('a player can win a complete 5v5 match through public combat and shop commands', () => {
  const g = setup()
  while (g.time < 450 && g.winner === null) {
    g.attack()
    const inRange = g.units.some(u => u.team === 1 && u.kind === 'hero' && u.hp > 0 && g.visible(u) && distance(u, g.player) < 300)
    if (inRange) for (const slot of [0, 1, 2]) g.cast(slot)
    if (g.player.gold >= 100) for (const slot of [0, 1, 2]) g.buy(slot)
    g.tick(0.5)
  }
  assert.equal(g.winner, 0)
  assert.ok(g.player.kills > 0 && g.player.cs > 0 && g.player.deaths > 0)
  assert.ok(g.units.some(u => u.kind === 'tower' && u.team === 1 && !u.hp))
  assert.ok(g.units.some(u => u.kind === 'core' && u.team === 1 && !u.hp))
})

test('clicking a friendly structure stops at its edge instead of orbiting', () => {
  for (const kind of ['core','tower']) {
    const g=setup(0,'mid')
    const structure=g.units.find(u=>u.kind===kind && u.team===0 && u.lane===1)!
    g.move(structure)
    g.tick(7)
    assert.ok(distance(g.player,structure)<g.player.radius+structure.radius+7)
    assert.ok(distance(g.player,structure)>=g.player.radius+structure.radius)
    assert.equal(g.destination,undefined)
    assert.equal(g.player.moving,false)
  }
})
