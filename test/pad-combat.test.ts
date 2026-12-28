import assert from 'node:assert/strict'
import test from 'node:test'
import { Game } from '../src/game/engine.ts'
import { startStick, stickOffset } from '../src/thumbstick.ts'
import { MovementStats } from '../src/movementStats.ts'

const pad={left:20,top:100,width:140,height:140} as DOMRectReadOnly

test('stick uses the inner thumb contact, recognizes a small nudge and reverses after overtravel',()=>{
  const s=startStick(3,pad,80,170)
  assert.deepEqual(stickOffset(s,80,170),{x:0,y:0})
  assert.deepEqual(stickOffset(s,82,170),{x:0,y:0})
  assert.ok(stickOffset(s,84,170).x>0)
  assert.ok(stickOffset(s,82,170).x>0)
  assert.ok(stickOffset(s,330,170).x>0)
  assert.ok(stickOffset(s,299,170).x<0)
  assert.deepEqual(stickOffset(s,90,170),{x:0,y:0})
  assert.ok(stickOffset(s,90,166).y<0)
  const edgetap=startStick(4,pad,90,211)
  assert.ok(stickOffset(edgetap,90,211).y>0)
})

function duel(index=0) {
  const game=new Game(index,3)
  for(const u of game.units) if(u!==game.player)u.stunned=5
  Object.assign(game.player,{x:1600,y:500})
  return game
}

test('the hit at the retreating range boundary lands once before motion and faces the victim',()=>{
  for(const hz of [30,60,120]) {
    const g=duel(),a=g.player,b=g.enemy
    b.x=a.x+a.range-.25
    g.direction({x:-1,y:0},'joystick')
    g.attackInRange('unit',true)
    g.tick(1/hz)
    assert.equal(a.stats.heroDamage,a.damage)
    assert.equal(b.hp,b.maxHp-a.damage)
    assert.ok(a.x<1600)
    assert.equal(g.destination,undefined)
    g.tick(.12)
    assert.equal(a.facing,0)
    g.tick(.23)
    assert.equal(Math.abs(a.facing),Math.PI)
    assert.equal(a.stats.heroDamage,a.damage)
  }
})

test('explicit attack prefers a visible hero over nearby minions without extra shots during cooldown',()=>{
  const g=duel(1),a=g.player,b=g.enemy
  b.x=a.x+155
  const m=g.units.find(u=>u.team===1&&u.kind==='minion')!
  Object.assign(m,{x:a.x+96,y:a.y})
  for(let i=0;i<12;i++) {
    g.attackInRange('unit',true)
    assert.equal(a.focus,b)
    g.tick(1/30)
  }
  assert.equal(m.hp,m.maxHp)
  assert.equal(a.stats.heroDamage,a.damage)
  assert.equal(b.maxHp-b.hp,a.damage)
  assert.equal(g.shots.length,0)
})

test('press while approaching a neutral target, allow tap buffering, and never chase after release',()=>{
  for(const [distance,pressed,expected] of [[12,false,true],[96,false,false],[96,true,true]] as const) {
    const g=new Game(0,3,'team','jungle')
    const a=g.player,b=g.units.find(u=>u.camp==='red')!
    for(const u of g.units)if(u!==a)u.stunned=5
    Object.assign(a,{x:b.x-a.range-distance,y:b.y})
    g.direction({x:1,y:0},'joystick')
    g.attackInRange('unit',pressed)
    g.tick(.53)
    assert.equal(b.hp<b.maxHp,expected)
    assert.equal(a.stats.totalDamage,b.maxHp-b.hp)
    g.releaseAttack()
    g.direction({x:0,y:0},'joystick')
    const {x,y}=a
    g.tick(.4)
    assert.deepEqual([a.x,a.y],[x,y])
    assert.equal(g.destination,undefined)
  }
})

test('holding siege outside range does not attack troops or move and fires after manually entering range',()=>{
  const g=duel(),a=g.player,b=g.enemy
  const tower=g.units.find(u=>u.kind==='tower'&&u.team===1)!
  Object.assign(a,{x:tower.x-a.range-70,y:tower.y})
  b.x=a.x-77
  const initial=a.x
  g.attackInRange('structure',true)
  g.tick(.55)
  assert.equal(a.stats.totalDamage,0)
  assert.equal(a.x,initial)
  g.direction({x:1,y:0},'joystick')
  g.tick(.45)
  assert.equal(b.hp,b.maxHp)
  assert.ok(tower.hp<tower.maxHp)
  assert.equal(a.stats.towerDamage,tower.maxHp-tower.hp)
})

test('the on-device movement check detects real penetration and bursts, not an isolated turn',()=>{
  const g=duel(),a=g.player,b=g.enemy
  const checks=new MovementStats(g.units,false)
  b.x=a.x+70
  for(let i=0;i<5;i++){a.x+=i%2?-1:1;checks.sample()}
  assert.equal(checks.reversals,0)
  for(let i=5;i<10;i++){a.x+=i%2?-1:1;checks.sample()}
  assert.ok(checks.reversals>0)
  assert.equal(checks.overlaps,0)
  a.x=b.x
  checks.sample()
  assert.equal(checks.overlaps,1)
  assert.equal(checks.nearest,0)
})
