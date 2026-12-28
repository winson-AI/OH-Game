import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { heroes } from '../src/game/heroes.ts'
import { duelBounds } from '../src/game/map.ts'
import { reticle } from '../src/game/effects.ts'

test('a duel reticle and the actual area spell reach the same expanded red-side limit',()=>{
  const game=new Game(2,3)
  const player=game.player
  player.x=duelBounds.right-265
  const target={x:duelBounds.right+50,y:player.y}
  let circle=0
  const ctx=new Proxy({
    ellipse(x:number,_y:number,r:number){if(r===123)circle=player.x+x}
  },{get:(object,key)=>Reflect.get(object,key)??(()=>{})}) as unknown as CanvasRenderingContext2D
  reticle(ctx,player,target,1,'duel')
  assert.equal(circle,duelBounds.right)
  assert.ok(game.cast(1,target))
  assert.equal(game.effects.find(e=>e.kind==='ring')?.x,circle)
})

function duel(hero: number) {
  const game = new Game(hero, 3)
  game.units = game.units.filter(a => a.kind !== 'minion' && a.kind !== 'ranged')
  game.player.x = 1350
  game.enemy.x = 1480
  game.enemy.stunned = 6
  game.player.cooldown = 6
  return game
}

test('subpixel pursuit corrections do not restart walking, but small joystick inputs still do',()=>{
  const g=duel(1)
  const p=g.player
  const start=p.x
  g.enemy.x=start+p.range-4+.18
  g.attack(g.enemy)
  g.tick(1/60)
  assert.ok(Math.abs(p.x-start-.18)<.001)
  assert.equal(p.moving,false)
  const y=p.y
  g.direction({x:0,y:1},'joystick')
  g.tick(.001)
  assert.ok(p.y>y&&p.y-y<.5)
  assert.equal(p.moving,true)
})

test('the stick takes over a route or chase at its center without cancelling recall', () => {
  const g = duel(0)
  const zero = { x: 0, y: 0 }
  const x = g.player.x
  g.enemy.x = x + 490
  g.move({ x: x + 300, y: 500 })
  g.direction(zero) // Releasing a keyboard key should not clear a mouse order.
  assert.ok(g.destination)
  g.direction(zero, 'joystick')
  assert.equal(g.destination, undefined)
  g.tick(0.1)
  assert.equal(g.player.x, x)
  g.attack(g.enemy)
  assert.equal(g.player.focus, g.enemy)
  g.direction(zero, 'joystick')
  g.tick(0.1)
  assert.equal(g.player.focus, null)
  assert.equal(g.player.x, x)
  assert.ok(g.recall())
  g.direction(zero, 'joystick')
  assert.ok(g.player.recallTime > 0)
  g.direction({ x: 1, y: 0 }, 'joystick')
  assert.equal(g.player.recallTime, 0)
})

test('allied heroes can pass a player who released the stick without pushing them down the lane', () => {
  for (const size of [3, 10] as const) {
    const g = new Game(9, 2, 'team', 'mid', { size })
    g.tick(4)
    const player = g.player
    const ally = g.units.find(u => u.kind === 'hero' && u.team === 0 && u !== player)!
    Object.assign(player, { x: 885, y: 1600 })
    Object.assign(ally, { x: 825, y: 1600, role: 'mid', lane: 1, plan: undefined, decisionAt: 0 })
    g.direction({ x: 0, y: 0 }, 'joystick')
    g.tick(1)
    assert.deepEqual([player.x, player.y], [885, 1600])
    assert.ok(ally.x > player.x + player.radius + ally.radius)
  }
})

test('an enemy dash deals damage without shoving a stationary joystick player', () => {
  const g = new Game(0, 4)
  const player = g.player
  Object.assign(player, { x: 705, y: 535 })
  g.attackInRange('structure')
  g.direction({ x: 0, y: 0 }, 'joystick')
  for (let i = 0; i < 320; i++) {
    g.tick(.05)
    assert.deepEqual([player.x, player.y], [705, 535])
  }
  assert.ok(g.enemy.cds[1]>0, 'The assassin actually dashed')
  assert.ok(player.stats.taken > 0)
  assert.ok(Math.hypot(g.enemy.x-player.x,g.enemy.y-player.y) >= player.radius+g.enemy.radius-3.01)
})

test('a touch attack hits at the edge of range but never follows a retreating target', () => {
  const g = duel(0)
  const a = g.player
  const x = a.x
  a.cooldown = 0
  g.enemy.x = x + a.range - 1
  g.attackInRange()
  g.tick(0.05)
  assert.ok(a.cooldown > 0)
  assert.equal(a.x, x)
  g.enemy.x += 200
  assert.equal(g.destination, undefined)
  g.tick(0.1)
  assert.equal(a.focus, null)
  assert.equal(a.x, x)
  g.attack(g.enemy)
  g.tick(0.1)
  assert.ok(a.x > x)
})

test('attack and siege can switch targets under a tower while steering', () => {
  const g = duel(0)
  const tower = g.units.find(u => u.kind === 'tower' && u.team === 1)!
  const a = g.player
  a.x = tower.x - 80
  g.enemy.x = a.x - 100
  a.cooldown = 0
  g.attackInRange('unit')
  assert.equal(a.focus, g.enemy)
  g.tick(0.05)
  assert.ok(g.enemy.hp < g.enemy.maxHp)
  assert.equal(tower.hp, tower.maxHp)
  const hp = g.enemy.hp
  g.enemy.x = a.x - 65
  a.cooldown = 0
  const y = a.y
  g.attackInRange('structure')
  g.direction({ x: 0, y: 1 }, 'joystick')
  g.tick(0.05)
  assert.ok(a.y > y)
  assert.equal(a.focus, tower)
  assert.ok(tower.hp < tower.maxHp)
  assert.equal(g.enemy.hp, hp)
  g.direction({ x: 0, y: 0 }, 'joystick')
  tower.hp = 0
  a.cooldown = 0
  g.tick(0.1)
  assert.equal(g.enemy.hp, hp)
  assert.equal(a.focus, null)
  assert.equal(g.destination, undefined)
  g.attackInRange('unit')
  g.tick(0.05)
  assert.ok(g.enemy.hp < hp)
})

test('an empty attack or siege tap never falls back to the other class or chases', () => {
  for (const kind of ['unit', 'structure'] as const) {
    const g = duel(0)
    const tower = g.units.find(u => u.kind === 'tower' && u.team === 1)!
    const a = g.player
    const x = a.x = tower.x - (kind === 'unit' ? 95 : a.range + 10)
    g.enemy.x = x - (kind === 'unit' ? a.range + 10 : 95)
    g.move(g.enemy)
    a.cooldown = 0
    g.attackInRange(kind)
    g.tick(0.15)
    assert.equal(a.cooldown, 0)
    assert.equal(a.focus, null)
    assert.equal(g.destination, undefined)
    assert.equal(a.x, x)
    // Leaving the fight must restore automatic defense for the next encounter.
    a.x = 1350
    g.tick(0.05)
    g.enemy.x = a.x + 95
    g.tick(0.05)
    assert.ok(g.enemy.hp < g.enemy.maxHp)
  }
})

test('siege respects tower order and only targets the enemy core after it unlocks', () => {
  const g = new Game(1, 3, 'team')
  const a = g.player
  const lane = g.units.filter(u => u.team === 1 && u.kind === 'tower' && u.lane === 1)
  const inner = lane.find(t => t.tier === 1)!
  const core = g.units.find(u => u.team === 1 && u.kind === 'core')!
  Object.assign(a, { x: inner.x - 100, y: inner.y })
  g.attackInRange('structure')
  assert.equal(a.focus, null)
  lane.find(t => t.tier === 0)!.hp = 0
  g.attackInRange('structure')
  assert.equal(a.focus, inner)
  Object.assign(a, { x: core.x - 100, y: core.y })
  g.attackInRange('structure')
  assert.equal(a.focus, null)
  for (const t of lane) t.hp = 0
  g.attackInRange('structure')
  assert.equal(a.focus, core)
})

test('attack can target both types of minion and siege ignores them', () => {
  const g = new Game(0, 3)
  for (const minion of g.units.filter(u => u.team === 1 && (u.kind === 'minion' || u.kind === 'ranged'))) {
    Object.assign(g.player, { x: minion.x, y: minion.y })
    g.attackInRange('structure')
    assert.equal(g.player.focus, null)
    g.attackInRange('unit')
    assert.equal(g.player.focus, minion)
  }
})

test('steering between an attack tap and the next tick preserves a neutral camp hit', () => {
  const g = new Game(0, 3, 'team', 'jungle')
  const a = g.player
  const monster = g.units.find(u => u.kind === 'monster')!
  Object.assign(a, { x: monster.x - a.range + 20, y: monster.y, cooldown: 0 })
  const hp = monster.hp
  g.attackInRange('structure')
  assert.equal(a.focus, null)
  g.attackInRange()
  assert.equal(a.focus?.id, monster.id)
  g.direction({ x: 1, y: 0 }, 'joystick')
  g.direction({ x: 0, y: 0 }, 'joystick')
  g.tick(0.05)
  assert.ok(monster.hp < hp)
})

test('touch attacks cannot resume lane or jungle navigation after steering stops', () => {
  for (const role of ['mid', 'jungle'] as const) {
    const g = new Game(0, 3, 'team', role)
    g.attack()
    assert.ok(g.destination)
    g.direction({ x: 0, y: 0 }, 'joystick')
    assert.deepEqual(g.route, [])
    g.direction({ x: 1, y: 0 }, 'joystick')
    g.attackInRange()
    g.tick(0.1)
    g.direction({ x: 0, y: 0 })
    const {x, y} = g.player
    g.tick(0.1)
    assert.equal(g.destination, undefined)
    assert.deepEqual([g.player.x, g.player.y], [x, y])
  }
})

test('all thirty skills can fire and respect their individual cooldowns', () => {
  assert.equal(heroes.length, 10)
  for (const [index, hero] of heroes.entries()) {
    for (const [slot, skill] of hero.skills.entries()) {
      const g = duel(index)
      assert.equal(g.cast(slot), true, skill.name)
      assert.equal(g.cast(slot), false, skill.name)
      assert.equal(g.player.cds[slot], skill.cd)
      g.tick(0.9)
      assert.ok(g.player.cds[slot] < skill.cd)
      if (slot === 0 || (index !== 5 && (slot !== 1 || ![1, 3, 7].includes(index)))) assert.ok(g.enemy.hp < g.enemy.maxHp, skill.name)
    }
  }
})

test('sword storm follows its caster and stops on death', () => {
  const g = duel(0)
  g.cast(1)
  assert.ok(g.player.shield > 0)
  g.cast(2)
  g.tick(0.1)
  const hp = g.enemy.hp
  g.player.x = 1150
  g.tick(0.5)
  assert.equal(g.enemy.hp, hp)
  g.player.x = 1350
  g.tick(0.5)
  assert.equal(g.enemy.hp, hp - 65)
  g.enemy.stunned = 0
  g.player.shield = 0
  g.player.hp = 1
  g.tick(0.35)
  assert.equal(g.player.hp, 0)
  const afterDeath = g.enemy.hp
  g.tick(1)
  assert.equal(g.enemy.hp, afterDeath)
})

test('fire arrows count a single hit per target and the leap reverses aim', () => {
  const g = duel(1)
  g.cast(0)
  assert.equal(g.enemy.maxHp - g.enemy.hp, Math.round(g.player.damage * 1.55))
  const before = g.player.x
  g.cast(1, g.enemy)
  assert.equal(g.player.x, before - 190)
  assert.ok(g.player.rapid > 0)
  g.tick(4)
  assert.equal(g.player.rapid, 0)
})

test('frost crowd control, delayed blast and escaping its radius', () => {
  const g = duel(2)
  g.enemy.stunned = 0
  g.cast(0)
  assert.equal(g.enemy.slowed, 2)
  g.cast(1)
  assert.equal(g.enemy.stunned, 1.2)
  g.cast(2)
  const hp = g.enemy.hp
  g.tick(0.79)
  assert.equal(g.enemy.hp, hp)
  g.tick(0.01)
  assert.equal(g.enemy.hp, hp - Math.round(g.player.damage * 3.65))
  const escaped = duel(2)
  escaped.cast(2, escaped.enemy)
  escaped.enemy.x += 300
  escaped.tick(1)
  assert.equal(escaped.enemy.hp, escaped.enemy.maxHp)
})

test('guardian recovers, gains a temporary shield and stuns on landing', () => {
  const g = duel(3)
  g.player.hp -= 300
  g.cast(1)
  assert.equal(g.player.hp, g.player.maxHp - 145)
  assert.equal(g.player.shield, 248)
  g.enemy.stunned = 0
  g.cast(2)
  assert.equal(g.enemy.stunned, 1.5)
  g.enemy.stunned = 5
  g.tick(4)
  assert.equal(g.player.shield, 0)
})

test('assassin lifesteal, execution, rewards and respawn', () => {
  const g = duel(4)
  g.player.hp -= 180
  const hp = g.player.hp
  g.cast(0)
  assert.ok(g.player.hp > hp)
  g.enemy.hp = 410
  g.cast(2)
  assert.equal(g.enemy.hp, 0)
  assert.equal(g.player.kills, 1)
  assert.equal(g.enemy.deaths, 1)
  assert.equal(g.player.gold, 100)
  g.tick(g.enemy.respawn)
  assert.equal(g.enemy.hp, g.enemy.maxHp)
  assert.equal(g.enemy.respawn, 0)
})

test('movement goes around allied towers and stays inside the map', () => {
  const g = new Game(0, 4)
  g.direction({ x: 1, y: 0 })
  g.tick(4)
  assert.ok(g.player.x > 1100)
  g.direction({ x: 0, y: 0 })
  g.move({ x: -1, y: 1200 })
  g.tick(6)
  assert.equal(g.player.x, 100)
  assert.equal(g.player.y, 830)
  g.attack()
  g.tick(0.5)
  assert.ok(g.player.x > 100)
})

test('gold spending, stat changes, caps and cooldown reduction', () => {
  const g = new Game(0, 4)
  const a = g.player
  assert.equal(g.buy(0), false)
  g.tick(1)
  assert.equal(a.gold, 2)
  a.gold = 1000
  const oldDamage = a.damage
  for (let i = 0; i < 5; i++) assert.ok(g.buy(0))
  assert.equal(g.buy(0), false)
  assert.equal(a.damage, oldDamage + 70)
  assert.equal(a.gold, 500)
  const oldHp = a.hp
  g.buy(1)
  assert.equal(a.hp, oldHp + 150)
  g.buy(2)
  g.cast(0)
  assert.equal(a.cds[0], 4 * 0.94)
  g.tick(a.cds[0])
  assert.ok(g.cast(0))
})

test('towers reduce damage without a wave and prioritize creeps on first contact', () => {
  for (const withWave of [false, true]) {
    const g = new Game(0, 1)
    const tower = g.units.find(a => a.team === 1 && a.kind === 'tower')!
    g.player.x = tower.x - 94
    const creep = g.units.find(a => a.team === 0 && a.kind === 'minion')!
    if (withWave) creep.x = tower.x - 180
    g.attack(tower)
    g.tick(0.01)
    assert.equal(tower.focus, withWave ? creep : g.player)
    assert.equal(tower.maxHp - tower.hp, withWave ? 100 : 35)
    g.cast(0, tower)
    assert.equal(tower.maxHp - tower.hp, withWave ? 100 : 35)
  }
})

test('a core cannot be attacked until the tower falls, and victory freezes play', () => {
  const g = duel(0)
  const core = g.units.find(a => a.team === 1 && a.kind === 'core')!
  const tower = g.units.find(a => a.team === 1 && a.kind === 'tower')!
  g.player.cooldown = 0
  g.player.x = core.x - 92
  g.attack(core)
  g.tick(0.1)
  assert.equal(core.hp, core.maxHp)
  tower.hp = 0
  core.hp = 1
  g.attack(core)
  g.tick(0.1)
  assert.equal(g.winner, 0)
  const end = g.time
  g.tick(30)
  assert.equal(g.time, end)
  assert.equal(g.cast(0), false)
  assert.equal(g.buy(0), false)
})

test('each computer opponent can finish a game against an idle defender', () => {
  for (const i of heroes.keys()) {
    const g = new Game(0, i)
    g.tick(180)
    assert.equal(g.winner, 1)
    assert.ok(g.enemy.level > 1)
    assert.ok(g.units.length < 40)
    assert.ok(g.effects.length < 100)
  }
})

test('a full game can be won with ordinary move, attack, skill and shop inputs', () => {
  const g = new Game(0, 4)
  const a = g.player
  const distance = (b: typeof a, c = a) => Math.hypot(b.x - c.x, b.y - c.y)
  while (g.time < 300 && g.winner === null) {
    const tower = g.units.find(b => b.team === 1 && b.kind === 'tower')!
    const core = g.units.find(b => b.team === 1 && b.kind === 'core')!
    const objective = tower.hp ? tower : core
    const covered = g.units.some(b => b.team === 0 && (b.kind === 'minion' || b.kind === 'ranged')
      && distance(b, objective) < objective.range)
    if (!covered && a.x > objective.x - objective.range - 50)
      g.move({ x: objective.x - objective.range - 90, y: 500 })
    else if (g.enemy.hp && distance(g.enemy) < 425) g.attack(g.enemy)
    else g.attack()
    if (a.gold >= 100 && !g.buy(0) && !g.buy(1)) g.buy(2)
    const skills = heroes[a.hero].skills
    if (g.units.some(b => b.team === 1 && b.hp && b.kind !== 'tower' && b.kind !== 'core'
      && distance(b) < skills[0].range)) g.cast(0)
    for (const slot of [1, 2]) if (g.enemy.hp && distance(g.enemy) < skills[slot].range) g.cast(slot)
    g.tick(0.25)
  }
  assert.equal(g.winner, 0)
  assert.ok(a.cs > 0)
  assert.ok(a.kills > 0)
  assert.ok(a.level > 1)
})
