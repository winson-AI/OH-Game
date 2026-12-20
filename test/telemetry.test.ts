import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { chooseHero, chooseRole, defaultPlan, validPlan } from '../src/game/plans.ts'
import { earnedGold } from '../src/game/telemetry.ts'

test('slots swap in place, illegal and malformed drafts do not pass storage validation',()=>{
  const plan=defaultPlan(0,'top',3)
  const mid=plan[0].picks[1].hero
  chooseHero(plan[0],0,mid)
  chooseRole(plan[0],0,'mid')
  assert.deepEqual(plan[0].picks[1],{hero:0,role:'top'})
  assert.equal(validPlan(plan,3),true)
  assert.equal(validPlan(plan,5),false)
  for(const bad of [null, {}, [], [plan[0]], [plan[0],{...plan[1],tactic:'toString'}],
    [plan[0],{...plan[1],difficulty:'x'}], [plan[0],{...plan[1],picks:[null,1,2]}]]) assert.equal(validPlan(bad,3),false)
  plan[0].picks[0].hero=0
  assert.equal(validPlan(plan,3),false)
})

test('total income includes paid ranks and recipe fees exactly once',()=>{
  const game=new Game(0,3,'team')
  const u=game.player
  u.gold=275
  assert.ok(game.buy(0))
  assert.ok(game.buy(2))
  assert.equal(earnedGold(u),275)
  assert.ok(game.craft(1))
  assert.equal(earnedGold(u),275)
  assert.equal(u.gold,25)
  assert.equal(game.craft(1),false)
  game.tick(1.2)
  assert.equal(earnedGold(u),277)
})

test('hero damage and all-source damage taken count only lost HP; assists and deaths do not double count',()=>{
  const game=new Game(0,3,'team','mid',{spectator:true})
  const {player:p,enemy:v}=game
  v.shield=210
  game['hurt'](p,v,150,false,true)
  assert.equal(p.stats.heroDamage,0)
  assert.equal(v.stats.taken,0)
  game['hurt'](p,v,100,false,true)
  assert.equal(p.stats.heroDamage,40)
  const tower=game.units.find(u=>u.team===0 && u.kind==='tower')!
  game['hurt'](tower,v,99)
  assert.equal(v.stats.taken,139)
  game['hurt'](p,v,5000,false,true)
  game['hurt'](p,v,5000,false,true)
  assert.equal(v.stats.taken,v.maxHp)
  assert.equal(p.stats.heroDamage,v.maxHp-99)
  assert.equal(game.killLog.length,1)
  assert.equal(game.killLog[0].killer,p.hero)
  assert.equal(game.killLog[0].victim,v.hero)
  assert.equal(game.killLog[0].first,true)
  assert.equal(game.scores[0],1)
  const minion=game.units.find(u=>u.team===1 && u.kind==='minion')!
  game['hurt'](p,minion,1000)
  assert.equal(p.stats.heroDamage,v.maxHp-99)
  assert.equal(game.killLog.length,1)
})

test('structure damage excludes locked towers, troop damage, mitigation and overkill',()=>{
  const game=new Game(0,3,'team')
  const p=game.player
  const towers=game.units.filter(u=>u.team===1 && u.kind==='tower' && u.lane===0)
  game['hurt'](p,towers[1],800)
  assert.equal(p.stats.towerDamage,0)
  game['hurt'](p,towers[0],100)
  assert.equal(p.stats.towerDamage,35)
  const minion=game.units.find(u=>u.team===0 && u.kind==='minion')!
  game['hurt'](minion,towers[0],100)
  assert.equal(p.stats.towerDamage,35)
  const remaining=towers.reduce((sum,t)=>sum+t.hp,0)
  for(const t of towers) game['hurt'](p,t,10000)
  const core=game.units.find(u=>u.team===1 && u.kind==='core')!
  game['hurt'](p,core,10000)
  assert.equal(p.stats.towerDamage,remaining+35+core.maxHp)
  assert.equal(p.stats.heroDamage,0)
})

test('neutral deaths, tower kills, credited heroes and multikills match score attribution',()=>{
  const game=new Game(0,3,'team','mid',{spectator:true})
  const p=game.player
  const victims=game.units.filter(u=>u.team===1 && u.kind==='hero')
  const mob=game.units.find(u=>u.camp==='boss')!
  const tower=game.units.find(u=>u.team===0 && u.kind==='tower')!
  game['hurt'](mob,victims[0],10000)
  assert.equal(game.killLog[0].team,2)
  assert.equal(game.killLog[0].first,false)
  assert.deepEqual(game.scores,[0,0])
  game['hurt'](tower,victims[1],10000)
  assert.equal(game.killLog[1].first,true)
  assert.equal(game.killLog[1].killer,undefined)
  game['hurt'](p,victims[2],10000)
  game['hurt'](p,victims[3],10000)
  assert.equal(game.killLog[3].multi,2)
  game.time+=9
  Object.assign(victims[4],{x:p.x,y:p.y})
  game['hurt'](tower,victims[4],10000)
  assert.equal(game.killLog[4].killer,p.hero)
  assert.equal(game.killLog[4].multi,1)
  assert.equal(game.killLog.length,5)
  assert.equal(p.kills,3)
  assert.deepEqual(game.scores,[4,0])
})
