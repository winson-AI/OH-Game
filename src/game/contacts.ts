import { clearPath, clipMove } from './navigation.ts'
import type { Point, Unit } from './types.ts'

// Leave enough space for the two foot rings. A small tolerance avoids a new
// correction every frame when several actors are sharing a narrow passage.
const padding = 8
const gap = (a: Unit, b: Unit) => a.radius + b.radius + padding

// An AI moving through an occupied spot goes around the other hero, rather
// than walking into them and relying on the contact solver to push them away.
export type Passing = { unit: Unit, side: number, until: number }

export function passHero(a: Unit & {passing?:Passing}, step: Point, goal: Point, heroes: readonly Unit[], now:number) {
  const dx = step.x - a.x, dy = step.y - a.y
  let blocker: Unit | undefined, nearest = Infinity
  for (const b of heroes) {
    if (a === b || b.hp <= 0) continue
    const limit = gap(a,b) + 1
    const bx = b.x - a.x, by = b.y - a.y
    if (Math.abs(bx-dx) >= limit || Math.abs(by-dy) >= limit || dx*bx+dy*by <= 0) continue
    const d = (bx-dx)**2 + (by-dy)**2
    if (d < limit*limit && d < nearest) {
      blocker = b
      nearest = d
    }
  }
  if (!blocker) return step
  const bx = blocker.x - a.x, by = blocker.y - a.y
  const d = Math.hypot(bx,by)
  if (d < .001 || Math.hypot(goal.x-blocker.x,goal.y-blocker.y) < gap(a,blocker)*.7) return a
  // Head-on pairs both keep to their own right. Commit to a side for the
  // duration of a pass, even if the blocker crosses the line to the goal.
  const cross = bx*dy-by*dx
  if (a.passing?.unit!==blocker || a.passing.until<now)
    a.passing={unit:blocker,side:cross < -0.001 ? -1 : 1,until:now+.4}
  const scale = Math.hypot(dx,dy) / d * a.passing.side
  const tangent = {x:a.x - by*scale, y:a.y + bx*scale}
  // At the back of a wedge, dodging one ally can run straight into the
  // second. Wait for space instead of alternating between the two normals.
  for (const b of heroes) {
    if (b===a || b===blocker || b.hp<=0) continue
    const r=gap(a,b),x=b.x-tangent.x,y=b.y-tangent.y
    if (Math.abs(x)>=r || Math.abs(y)>=r) continue
    const next=x*x+y*y
    if (next<r*r && next<(b.x-a.x)**2+(b.y-a.y)**2) return a
  }
  return tangent
}

type Constrain = (p: Point) => Point

// Project a movement onto legal ground. A wall must not absorb a correction
// and leave both units trapped together. Return the displacement along the
// original normal so the other hero can take up the missing distance.
function separate(u:Unit, nx:number, ny:number, delta:number, structures:readonly Unit[], bounds:Constrain, team:boolean) {
  const p=bounds({x:u.x+nx*delta,y:u.y+ny*delta})
  for(const s of structures) {
    const r=u.radius+s.radius
    if(s.hp<=0||Math.abs(p.x-s.x)>=r||Math.abs(p.y-s.y)>=r) continue
    const x=p.x-s.x,y=p.y-s.y,d=Math.hypot(x,y)
    if (d<r&&d>.001) {
      p.x=s.x+x*r/d
      p.y=s.y+y*r/d
    }
  }
  const q=team?clipMove(u,p,u.radius,true):bounds(p)
  const moved=(q.x-u.x)*nx+(q.y-u.y)*ny
  u.x=q.x
  u.y=q.y
  return moved
}

// A coincident spawn can have its only separation direction pointing straight
// into the coast, a cliff or another pinned body. Find the closest free pocket
// on the contact circle, without crossing a rock or introducing a new overlap.
function freeSide(u:Unit, other:Unit, heroes:readonly Unit[], structures:readonly Unit[], bounds:Constrain, team:boolean) {
  const direction=Math.atan2(u.y-other.y,u.x-other.x)
  for(let ring=1;ring<=3;ring++) {
    const r=(gap(u,other)+.02)*ring
    for(let i=0;i<24;i++) {
      const a=direction+(i%2?(i+1)/2:-i/2)*Math.PI/12
      const p=bounds({x:other.x+Math.cos(a)*r,y:other.y+Math.sin(a)*r})
      if(heroes.some(h=>h!==u&&h.hp>0&&Math.hypot(h.x-p.x,h.y-p.y)<gap(u,h))) continue
      if(structures.some(s=>s.hp>0&&Math.hypot(s.x-p.x,s.y-p.y)<s.radius+u.radius)) continue
      if(team&&!clearPath(u,p,u.radius))continue
      u.x=p.x
      u.y=p.y
      return
    }
  }
}

export function resolveHeroes(heroes:readonly Unit[], structures:readonly Unit[], pinned:Unit|undefined, bounds:Constrain, team:boolean) {
  // Dashes and simultaneous respawns can place heroes at exactly the same
  // coordinates. Iterate the whole contact island, with deterministic normals.
  // A correction must propagate along a longer chain when twenty heroes
  // share the gap behind a core. Ordinary pairs stop as soon as they clear.
  const maxPasses=Math.max(40,4*heroes.length)
  for(let pass=0;pass<maxPasses;pass++) {
    let changed=false
    for(let i=0;i<heroes.length;i++) {
      const a=heroes[i]
      if(a.hp<=0) continue
      for(let j=i+1;j<heroes.length;j++) {
        const b=heroes[j]
        if(b.hp<=0) continue
        const r=gap(a,b),dx=b.x-a.x,dy=b.y-a.y
        if(Math.abs(dx)>=r || Math.abs(dy)>=r || dx*dx+dy*dy>=r*r) continue
        const d=Math.hypot(dx,dy), depth=r-d
        if(depth<.01) continue
        changed=true
        const angle=(a.id*13+b.id*7)*2.399963
        const nx=d>.001?dx/d:Math.cos(angle), ny=d>.001?dy/d:Math.sin(angle)
        let left=depth+.02
        if(a!==pinned) left-=separate(a,-nx,-ny,b===pinned?left:left*.5,structures,bounds,team)
        if(b!==pinned&&left>0) left-=separate(b,nx,ny,left,structures,bounds,team)
        if(left>.01&&a!==pinned&&b!==pinned) separate(a,-nx,-ny,left,structures,bounds,team)
      }
    }
    if(!changed) return
  }
  // Only exceptional piles reach this pass. The eight-unit buffer handles
  // minor residual error without relocating a hero during ordinary walking.
  for(let i=0;i<heroes.length;i++) {
    const a=heroes[i]
    if(a.hp<=0)continue
    for(let j=i+1;j<heroes.length;j++) {
      const b=heroes[j]
      if(b.hp<=0||Math.hypot(b.x-a.x,b.y-a.y)>=a.radius+b.radius)continue
      if(b===pinned)freeSide(a,b,heroes,structures,bounds,team)
      else freeSide(b,a,heroes,structures,bounds,team)
    }
  }
}
