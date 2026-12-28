// Optional long regression. Use fixed simulation steps, independent of GPU FPS.
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { walkable } from '../src/game/navigation.ts'
import { defaultPlan } from '../src/game/plans.ts'

const totals = { matches:0, ticks:0, pairs:0, near:0, minDistance:Infinity }
const tactics = ['balanced','group','hunt','siege']
const matchups = [
  ['group','hunt'], ['hunt','balanced'], ['balanced','siege'], ['siege','group'],
  ['hunt','group'], ['group','siege'], ['siege','hunt'], ['group','group'],
]

function play(game) {
  const hero=game.player
  game.attack()
  if (game.units.some(u=>u.team===1 && u.kind==='hero' && u.hp>0 && game.visible(u)
      && Math.hypot(hero.x-u.x,hero.y-u.y)<350)) {
    for (const i of [0,1,2]) game.cast(i)
    game.summon()
  }
  if (hero.gold>=100) for (const i of [0,1,2,3,4,5]) game.buy(i)
}

function check(game,hz,label) {
  const roster=game.units.filter(u=>u.kind==='hero')
  const previous=new Map()
  const where=(u)=>`${game.size}v${game.size} ${label}, ${hz} Hz, t=${game.time.toFixed(3)}, hero ${u.id}`
  for (let tick=1; game.winner===null; tick++) {
    assert.ok(tick<=900*hz,`Unfinished match: ${label} ${game.size}v${game.size}`)
    if (!game.spectator && tick%12===1) play(game)
    game.tick(1/hz)
    totals.ticks++
    for (const a of roster) {
      if (a.hp<=0) { previous.delete(a); continue }
      if (game.mode==='team' && !walkable(a,a.radius)) assert.fail('Inside rock: '+where(a))
      for (const b of roster) {
        if (b.id<=a.id || b.hp<=0) continue
        const d=Math.hypot(b.x-a.x,b.y-a.y)
        if (d<a.radius+b.radius) assert.fail(`Contact with ${b.id}: `+where(a))
        totals.pairs++
        if (d<110) totals.near++
        totals.minDistance=Math.min(totals.minDistance,d)
      }
      const p=previous.get(a)
      if (!p) {
        previous.set(a,{x:a.x,y:a.y,angle:a.facing,moving:a.moving,speed:0,events:[[],[],[]]})
        continue
      }
      const dx=a.x-p.x,dy=a.y-p.y,speed=Math.hypot(dx,dy)
      // Exclude teleports and tiny position corrections. Six reversals or
      // animation toggles in twelve ticks indicate a sustained oscillation.
      const reversed=speed>.35 && speed<16 && p.speed>.35 && p.speed<16 &&
        dx*p.dx+dy*p.dy<-.74*speed*p.speed
      const events=[reversed,Math.cos(a.facing-p.angle)<-.6,p.moving!==a.moving]
      for (let i=0;i<events.length;i++) {
        const recent=p.events[i]
        if (events[i]) recent.push(tick)
        while (recent[0]<=tick-12) recent.shift()
        if (recent.length>=6) assert.fail(['Position','Facing','Animation'][i]+' jitter: '+where(a))
      }
      Object.assign(p,{x:a.x,y:a.y,dx,dy,speed,angle:a.facing,moving:a.moving})
    }
  }
  totals.matches++
  console.log(`${game.size}v${game.size} ${hz} Hz ${label}: ${game.time.toFixed(1)}s, ${game.scores.join('-')}`)
}

for (const size of [1,3,5,10]) {
  const mode=size===1?'duel':'team'
  function watch(plan,hz,label) {
    const game=new Game(0,3,mode,'top',{size,spectator:true,plan})
    assert.ok(game.plan)
    check(game,hz,label)
  }
  for (const tactic of tactics) {
    const plan=defaultPlan(0,'top',size)
    for (const team of plan) Object.assign(team,{tactic,difficulty:'hard'})
    for (const hz of [30,60]) watch(plan,hz,tactic)
  }
  for (const [k,pair] of matchups.entries()) {
    const plan=defaultPlan(0,'top',size)
    for (const [i,team] of plan.entries()) {
      const variation=(k+i)%4
      team.difficulty=['hard','easy','normal','hard'][variation]
      team.tactic=pair[i]
      // Coprime multipliers permute the ten heroes without duplicate picks.
      for (const p of team.picks) p.hero=(p.hero*[3,7,9,1][variation]+k+i*3)%10
    }
    watch(plan,60,pair.join('/'))
  }
  for (const [role,id] of Object.entries({top:0,jungle:6,bot:7,support:5})) {
    check(new Game(id,3,mode,role,{size}),60,'player '+id)
  }
}
console.log(JSON.stringify(totals))
