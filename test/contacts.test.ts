import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { passHero } from '../src/game/contacts.ts'
import { defaultPlan } from '../src/game/plans.ts'
import { approach } from '../src/game/strategy.ts'
import { bases, obstacles, teamBounds, width } from '../src/game/map.ts'
import { nearestWalkable, walkable } from '../src/game/navigation.ts'
import type { Point } from '../src/game/types.ts'

const distance=(p:Point,q:Point)=>Math.hypot(p.x-q.x,p.y-q.y)

test('chasing an intruder across the base perimeter does not alternate with a lane waypoint',()=>{
  const g=new Game(5,3,'team','support',{size:10})
  for(const hero of [g.player,g.enemy])for(const lane of [0,2] as const) {
    const mirror=(x:number)=>hero.team===0?x:width-x
    const target={x:mirror(980),y:1600}
    for(const y of [760,765,764,761]) {
      Object.assign(hero,{x:mirror(1220),y:1600+(lane===0?-y:y)})
      assert.equal(approach(hero,{kind:'push',lane,target}),target)
    }
  }
})

test('a trailing hero waits when both passing lines are occupied, then resumes immediately',()=>{
  const g=new Game(0,4,'team','mid')
  const [a,b,c]=g.units.filter(u=>u.kind==='hero'&&u.team===0)
  Object.assign(a,{x:2500,y:1600})
  Object.assign(b,{x:2449,y:1561})
  Object.assign(c,{x:2551,y:1561})
  const step={x:a.x+2,y:a.y-3.5},goal={x:a.x+270,y:a.y-460}
  for(let i=0;i<15;i++) {
    const next=passHero(a,step,goal,[a,b,c],i/60)
    assert.equal(distance(a,next),0)
  }
  b.y-=10
  const next=passHero(a,step,goal,[a,b,c],.25)
  assert.ok(next.y<a.y&&distance(b,next)>=64&&distance(c,next)>=64)
})

test('twenty coincident heroes separate inside the playable area, without dislodging the idle player',()=>{
  const rock=obstacles[0]
  const base=bases[0]
  for(const origin of [
    {x:width/2,y:1600},nearestWalkable({x:rock.x+143,y:rock.y+1}),
    {x:teamBounds.left,y:1800},nearestWalkable({x:0,y:0}),
    // The narrow pocket between the rear of the core and the coast.
    {x:base.x-78.1*Math.cos(Math.PI/6),y:base.y-78.1/2},
  ]) {
    const g=new Game(0,4,'team','mid',{size:10})
    const roster=g.units.filter(u=>u.kind==='hero')
    for(const u of g.units)u.stunned=3
    for(const u of roster)Object.assign(u,origin)
    g.tick(1/60)
    for(const [i,u] of roster.entries()) {
      assert.ok(walkable(u))
      for(const b of roster.slice(i+1))assert.ok(distance(u,b)>=u.radius+b.radius)
    }
    g.tick(.25)
    const settled=roster.map(({x,y})=>({x,y}))
    g.tick(1)
    assert.equal(distance(g.player,origin),0)
    for(const [i,u] of roster.entries())assert.ok(distance(u,settled[i])<.05)
  }
})

test('a hero trapped against the edge separates sideways from a pinned player',()=>{
  for(const y of [teamBounds.top,teamBounds.bottom]) {
    const g=new Game(0,4,'team','mid')
    for(const u of g.units)u.stunned=3
    const origin={x:width/2,y:y===teamBounds.top?y+1:y-1}
    Object.assign(g.player,origin)
    Object.assign(g.enemy,{x:origin.x,y})
    g.tick(1/60)
    assert.ok(distance(g.enemy,g.player)>60)
    assert.equal(distance(g.player,origin),0)
    assert.ok(walkable(g.enemy))
    const rest={x:g.enemy.x,y:g.enemy.y}
    g.tick(.2)
    assert.ok(distance(g.enemy,rest)<.05)
  }
})

test('heroes hold a formation outside an uncovered tower instead of reversing at the detection radius',()=>{
  const g=new Game(0,4,'team','mid',{size:10,spectator:true})
  const tower=g.units.find(u=>u.kind==='tower'&&u.team===1&&u.lane===1&&u.tier===0)!
  const heroes=g.units.filter(u=>u.kind==='hero'&&u.team===0).slice(0,3)
  for(const u of g.units)if(!heroes.includes(u))u.stunned=10
  for(const [i,u] of heroes.entries()) {
    Object.assign(u,{x:tower.x-tower.range-30,y:tower.y+[0,-65,65][i],
      plan:{kind:'push',lane:1,target:tower},decisionAt:10,summonerCd:10})
  }
  g.tick(1.5)
  const start=heroes.map(({x,y})=>({x,y}))
  for(let i=0;i<90;i++) {
    g.tick(1/60)
    for(const [j,u] of heroes.entries()) {
      assert.ok(distance(u,tower)>tower.range)
      assert.ok(distance(u,start[j])<.1)
    }
  }
})

test('10v10 grouped AI does not overlap or repeatedly reverse while in close contact',()=>{
  const plan=defaultPlan(0,'top',10)
  for(const side of plan){side.difficulty='hard';side.tactic='group'}
  const g=new Game(0,3,'team','top',{size:10,spectator:true,plan})
  const roster=g.units.filter(u=>u.kind==='hero')
  const prev=roster.map(u=>({x:u.x,y:u.y,dx:0,dy:0,flips:[] as number[]}))
  let close=0
  for(let step=0;step<60*90&&g.winner===null;step++) {
    g.tick(1/60)
    for(const [i,u] of roster.entries()) {
      const last=prev[i]
      if(u.hp<=0) {last.dx=last.dy=0;last.flips=[];continue}
      assert.ok(walkable(u))
      const dx=u.x-last.x,dy=u.y-last.y
      const a=Math.hypot(dx,dy),b=Math.hypot(last.dx,last.dy)
      let near=false
      for(const v of roster) {
        if(v===u||v.hp<=0||Math.abs(v.x-u.x)>110||Math.abs(v.y-u.y)>110)continue
        const d=distance(u,v)
        assert.ok(d>=u.radius+v.radius)
        if(d<110){near=true;close++}
      }
      if(near&&a>.35&&b>.35&&a<16&&b<16&&dx*last.dx+dy*last.dy<-.74*a*b) last.flips.push(step)
      while(last.flips[0]<=step-12) last.flips.shift()
      assert.ok(last.flips.length<6,`hero ${u.id} jitter at tick ${step}`)
      Object.assign(last,{x:u.x,y:u.y,dx,dy})
    }
  }
  assert.ok(close>1000&&g.scores[0]+g.scores[1]>0)
})
