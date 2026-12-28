import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { assistWindow, heroSnapshot, validSummaries } from '../src/game/telemetry.ts'
import { combatPower, defense } from '../src/game/progression.ts'

function match() {
  const game=new Game(5,3,'team','support',{summoner:1})
  const allies=game.units.filter(u=>u.kind==='hero'&&u.team===0)
  const enemies=game.units.filter(u=>u.kind==='hero'&&u.team===1)
  return {game,allies,enemies}
}

test('assist credit is deduplicated, belongs to the supporting team and expires per victim life',()=>{
  const {game,allies:[a,b,c,late,killer],enemies:[victim,other]}=match()
  const hit=(source:typeof a,v= victim,power=10)=>game['hurt'](source,v,power,true,true)
  hit(late)
  game.time=1
  hit(a)
  hit(a)
  hit(b)
  hit(b,other)
  hit(c,other)
  game.time=1+assistWindow
  hit(killer,victim,5000)
  assert.deepEqual([a,b,c,late,killer].map(u=>u.assists),[1,1,0,0,0])
  assert.equal(killer.kills,1)
  assert.equal(victim.deaths,1)
  assert.deepEqual(game.killLog[0].assistants,[a.hero,b.hero])
  // A hit in the previous life, even in the same time window, cannot
  // contribute a second time. Other victims retain independent credit.
  victim.hp=victim.maxHp
  hit(killer,victim,5000)
  assert.deepEqual(game.killLog[1].assistants,[])
  hit(killer,other,5000)
  assert.deepEqual(game.killLog[2].assistants,[b.hero,c.hero])
  assert.deepEqual([a,b,c,late,killer].map(u=>u.assists),[1,2,1,0,0])
})

test('a real heal or an ally shield that absorbed damage helps the killer, proximity alone does not',()=>{
  const {game,allies:[healer,killer,guard,nearby],enemies:[v,w]}=match()
  for(const u of [killer,guard,nearby])Object.assign(u,{x:healer.x+40,y:healer.y})
  killer.hp-=200
  assert.ok(game.summon())
  assert.ok(killer.hp>killer.maxHp-200)
  game['protect'](killer,.2,4,guard)
  game['hurt'](v,killer,42,false,true)
  assert.equal(killer.stats.absorbed,42)
  assert.equal(killer.stats.taken,0)
  game['hurt'](healer,v,23,false,true)
  game['hurt'](killer,v,5000,false,true)
  assert.equal(healer.assists,1)
  assert.equal(guard.assists,1)
  assert.equal(nearby.assists,0)
  assert.equal(killer.assists,0)
  game['hurt'](nearby,w,20)
  const boss=game.units.find(u=>u.camp==='boss')!
  game['hurt'](boss,w,5000)
  w.hp=w.maxHp
  // The previous life's contributor must be gone even though eight seconds
  // have not elapsed. The healer's still-active support of the killer remains.
  game['hurt'](killer,w,5000)
  assert.equal(nearby.assists,0)
  assert.equal(guard.assists,2)
  assert.equal(healer.assists,2)
  assert.equal(game.killLog[1].team,2)
  assert.equal(game.killLog[1].assistants,undefined)
  game.time+=assistWindow+.1
  w.hp=w.maxHp
  game['hurt'](killer,w,5000)
  assert.equal(guard.assists,2)
  assert.equal(healer.assists,2)
})

test('personal damage counts actual HP lost by target type, and the defensive breakdown matches combat',()=>{
  const {game,allies:[source],enemies:[target]}=match()
  const creep=game.units.find(a=>a.team===1&&a.kind==='minion')!
  const tower=game.units.find(a=>a.team===1&&a.kind==='tower'&&a.tier===0)!
  target.upgrades[4]=2
  target.crafted=[false,false,true,false]
  target.hp=Math.floor(target.maxHp*.25)
  target.shield=35
  assert.equal(target.hero,3)
  for(const basic of [true,false]) {
    assert.equal(Math.round(defense(target,basic)*10000),2948)
    assert.equal(combatPower(source,target,100,basic),71)
  }
  game['hurt'](source,target,100)
  game['hurt'](source,creep,10000,true,true)
  game['hurt'](source,tower,100)
  const row=heroSnapshot(source,game.mode)
  assert.equal(row.heroDamage,36)
  assert.equal(row.towerDamage,35)
  assert.equal(row.totalDamage,36+creep.maxHp+35)
  assert.equal(target.stats.absorbed,35)
  assert.equal(target.stats.taken,36)
  assert.equal(heroSnapshot(target,game.mode).basicDefense,29.48)
  source.gold=275
  assert.ok(game.buy(0))
  const bought=heroSnapshot(source,game.mode)
  assert.equal(bought.earned,275)
  assert.ok(bought.gold<275)
  assert.equal(row.gold,30)
  const rows=game.units.filter(u=>u.kind==='hero').map(u=>heroSnapshot(u,game.mode))
  assert.ok(validSummaries(JSON.parse(JSON.stringify(rows))))
  assert.equal(validSummaries(rows.slice(1)),false)
  assert.equal(validSummaries(rows.map(u=>({...u,gold:NaN}))),false)
  assert.equal(validSummaries(undefined),false)
})
