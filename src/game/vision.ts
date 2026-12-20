import { brushes, type Brush } from './map.ts'
import type { Point, Team, Unit } from './types.ts'

export function brushAt(p:Point):Brush|undefined {
  for (const b of brushes) {
    const dx = p.x-b.x
    if (Math.abs(dx)>b.rx) continue
    const dy = p.y-b.y
    if (Math.abs(dy)<=b.ry && (dx/b.rx)**2+(dy/b.ry)**2<=1) return b
  }
}
export const inBrush = (p:Point) => brushAt(p)!==undefined

export function sightRadius(u:Unit):number {
  if (u.hp<=0 || u.team===2) return 0
  switch (u.kind) {
    case 'hero': return 590
    case 'core': return 490
    case 'tower': return 430
    default: return 335
  }
}

export function canSeePoint(units:Unit[],p:Point,team:Team):boolean {
  for (const eye of units) {
    if(eye.team!==team || eye.hp<=0) continue
    const r=sightRadius(eye)
    const dx=p.x-eye.x,dy=p.y-eye.y
    if (dx*dx+dy*dy <= r*r) return true
  }
  return false
}

// A scout must physically enter the same patch to spot a hidden hero.
// Tower detection and revealing an attack still require shared vision.
export function visibleTo(units:Unit[],u:Unit,team:Team):boolean {
  if(u.team===team) return true
  if(!canSeePoint(units,u,team)) return false
  if(u.kind!=='hero'||u.revealed>0) return true
  const bush=brushAt(u)
  if(!bush) return true
  for(const eye of units) {
    if(eye.team!==team || eye.hp<=0) continue
    if(eye.kind==='hero' && brushAt(eye)===bush) return true
    if(eye.kind==='tower'||eye.kind==='core') {
      const dx=eye.x-u.x,dy=eye.y-u.y
      if(dx*dx+dy*dy<=eye.range**2) return true
    }
  }
  return false
}

