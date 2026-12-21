import { factions, palette, TAU } from '../art.ts'
import type { Effect, Shot } from '../types.ts'
import type { Batch } from './batch.ts'

// These spells have a solid component as well as a telegraph on the ground.
// Keep the telegraph in both renderers, but draw the solid part just once.
export function replacesParticles(e:Effect) {
  return (e.kind==='ring' && (e.hero===2||e.hero===3)) ||
    (e.kind==='warn' && (e.hero===2||e.hero===7))
}

function missile(b:Batch,s:Shot,time:number,light:boolean) {
  const dx=s.target.x-s.x,dz=s.target.y-s.y
  const yaw=Math.atan2(dz,dx)
  const c=s.hero<0?factions[s.team]:palette[s.hero]
  const spin=time*16+(s.sourceId??0)
  if(s.kind==='tower'||s.kind==='core') {
    // Use the same remaining distance as the homing shot. The crystal dives
    // toward its target without introducing a second clock or impact point.
    const d=Math.hypot(dx,dz)
    const rise=s.kind==='tower'?Math.min(123,.41*d):Math.min(92,.3*d)
    const slope=rise/Math.max(1,d)
    b.pose(s.x,38+rise,s.y,yaw)
    b.beam('cone',c.main,0,0,0,-62,62*slope,0,21)
    b.beam('gem',c.lit,-15,15*slope,0,17,-17*slope,0,23)
    if(!light) {
      const y=12*Math.cos(spin),z=12*Math.sin(spin)
      b.beam('gem','#fffbd5',-24,24*slope+y,z,4,-4*slope+y,z,6)
      b.beam('gem','#fffbd5',-24,24*slope-y,-z,4,-4*slope-y,-z,6)
    }
    return
  }
  b.pose(s.x,s.kind==='ranged'?38:49,s.y,yaw)
  if(s.hero===7) {
    // Crescent blade, rolling about its direction of travel.
    const y=Math.cos(spin)*21,z=Math.sin(spin)*21
    b.beam('cone',c.lit,4,0,0,-16,y,z,10)
    b.beam('cone',c.lit,4,0,0,-16,-y,-z,10)
    b.part('gem',c.main,0,0,0,15,15,15,spin)
  } else if(s.hero===1||s.kind==='ranged') {
    b.beam('taper',c.main,-39,0,0,0,0,0,7)
    b.beam('cone',c.lit,-8,0,0,10,0,0,14)
    if(!light) b.part('gem',c.lit,-33,0,0,16,14,5,spin)
  } else {
    b.beam('cone',c.main,0,0,0,-40,0,0,14)
    b.part(s.hero===9?'ball':'gem',c.lit,0,0,0,s.hero===2?30:18,16,16,spin)
    if(!light) b.part('gem',c.main,-14,0,0,17,24,6,spin)
  }
}

function spell(b:Batch,e:Effect,p:number,light:boolean) {
  const c=palette[e.hero]
  if(e.kind==='warn') {
    // Accelerate down to the marked point over the actual cast delay.
    b.pose(e.x,340*(1-p*p),e.y,p*TAU)
    if(e.hero===2) {
      b.part('gem',c.main,0,72,0,72,144,72)
      if(!light) b.part('gem',c.lit,0,72,0,63,140,63,0,Math.PI/4)
    } else {
      b.part('ring',c.lit,0,33,0,84,9,84,.87)
      b.part('gem',c.main,0,33,0,38,52,38)
      if(!light) b.part('ring',c.main,0,33,0,69,6,69,-.87)
    }
    return
  }
  const r=(e.radius??0)*.69
  const pulse=Math.sin(p*Math.PI)
  const count=light?5:10
  b.pose(e.x,0,e.y,0)
  for(let i=0;i<count;i++) {
    const a=TAU*i/count,x=Math.cos(a),z=Math.sin(a)
    const height=(58+19*Math.cos(i*9))*pulse
    if(e.hero===2) {
      b.beam('cone',i%2?c.main:c.lit,x*r,0,z*r,x*(r+height*.37),height,z*(r+height*.37),22*pulse)
    } else {
      b.part('box',i%2?c.main:c.mid,x*r,height*.31,z*r,22*pulse,height,26*pulse,z*.39,-a,-x*.39)
    }
  }
}

function fragments(b:Batch,e:Effect,p:number,light:boolean) {
  const death=e.kind==='death'
  const c=e.hero<0?factions[e.team]:palette[e.hero]
  const count=death&&!light?6:3
  const radius=e.radius??24
  const d=radius*(.7+p*1.25)
  const size=(death?11:7)*(1-p*p)
  const arc=4*p*(1-p)
  b.pose(e.x,0,e.y,(e.recipient??0)*2.4)
  for(let i=0;i<count;i++) {
    const a=TAU*i/count
    const y=radius*1.5*(1-p)+(death?60:24)*arc*(1+.3*Math.cos(i*5))
    b.part('gem',i%2?c.main:c.lit,d*Math.cos(a),y,d*Math.sin(a),size,size*2.9,size,0,-a,TAU*p+i)
  }
}

export function drawCombat(batch:Batch,shots:readonly Shot[],effects:readonly Effect[],time:number,light:boolean) {
  for(const shot of shots) missile(batch,shot,time,light)
  // Cap only decorative debris during bursts. Never drop an actual projectile
  // or a pending spell even in the light rendering mode.
  let bursts=light?4:12
  for(const e of effects) {
    if(e.age>=e.duration) continue
    if(replacesParticles(e)) spell(batch,e,e.age/e.duration,light)
    else if(bursts && (e.kind==='death'||(!light&&e.kind==='hit'))) {
      fragments(batch,e,e.age/e.duration,light)
      bursts--
    }
  }
}
