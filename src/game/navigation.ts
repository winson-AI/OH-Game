import { obstacles, teamBounds } from './map.ts'
import type { Point } from './types.ts'

// Team map only. Inflate the rock bounds by the moving actor's clearance.
// Contact along an edge is legal; entering the open interior is not.
const epsilon = 1e-6
const { left, right, top, bottom } = teamBounds
const withinBounds = (p:Point) => p.x>=left && p.x<=right && p.y>=top && p.y<=bottom

export function walkable(p:Point, radius=28):boolean {
  if (!withinBounds(p)) return false
  for (const b of obstacles) {
    if (p.x>b.x-radius && p.x<b.x+b.w+radius && p.y>b.y-radius && p.y<b.y+b.h+radius) return false
  }
  return true
}

export function nearestWalkable(p:Point, radius=28):Point {
  let x=Math.min(right,Math.max(left,p.x)), y=Math.min(bottom,Math.max(top,p.y))
  for (const b of obstacles) {
    const l=b.x-radius, r=b.x+b.w+radius, t=b.y-radius, d=b.y+b.h+radius
    if (x<=l || x>=r || y<=t || y>=d) continue
    const nearest=Math.min(x-l,r-x,y-t,d-y)
    if (nearest===x-l) x=l
    else if (nearest===r-x) x=r
    else if (nearest===y-t) y=t
    else y=d
  }
  return {x,y}
}

// Segment versus expanded rectangles. A single swept check handles even a
// dash that starts and ends on opposite sides of a narrow outcrop.
function travel(a:Point,b:Point,radius:number,hit?:{vertical:boolean}):number {
  const dx=b.x-a.x,dy=b.y-a.y
  const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x)
  const minY=Math.min(a.y,b.y),maxY=Math.max(a.y,b.y)
  let fraction=1
  for (const wall of obstacles) {
    const l=wall.x-radius,r=wall.x+wall.w+radius
    if (maxX<=l || minX>=r) continue
    const t=wall.y-radius,d=wall.y+wall.h+radius
    if (maxY<=t || minY>=d) continue
    const enterX=dx===0?-Infinity:((dx>0?l:r)-a.x)/dx
    const leaveX=dx===0?Infinity:((dx>0?r:l)-a.x)/dx
    const enterY=dy===0?-Infinity:((dy>0?t:d)-a.y)/dy
    const leaveY=dy===0?Infinity:((dy>0?d:t)-a.y)/dy
    const enter=Math.max(0,enterX,enterY)
    if (enter>=fraction || enter>=Math.min(leaveX,leaveY)) continue
    fraction=enter
    if (hit) hit.vertical=enterX>=enterY
  }
  return fraction
}

export function clearPath(a:Point,b:Point,radius=28):boolean {
  return withinBounds(a)&&withinBounds(b)&&travel(a,b,radius)===1
}

export function clipMove(from:Point,dest:Point,radius=28,slide=false):Point {
  const a=walkable(from,radius)?from:nearestWalkable(from,radius)
  const b={x:Math.max(left,Math.min(right,dest.x)),y:Math.max(top,Math.min(bottom,dest.y))}
  const hit={vertical:false}
  const fraction=travel(a,b,radius,hit)
  if (fraction===1) return b
  const f=Math.max(0,fraction-epsilon)
  const stop={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}
  if (!slide) return stop
  // Keep the tangential part of a joystick movement without cutting corners.
  const along=hit.vertical?{x:stop.x,y:b.y}:{x:b.x,y:stop.y}
  return clipMove(stop,along,radius)
}

// All static shortest paths bend only at visible corners. Cache their costs
// once per unit radius; moving units never become stale nodes in this graph.
interface Graph {
  corners:Point[]
  cost:Float64Array[]
  tails:Float64Array
}
const graphs=new Map<number,Graph>()

function graph(radius:number):Graph {
  const cached=graphs.get(radius)
  if(cached)return cached
  const corners:Point[]=[]
  const gap=radius+2
  for(const b of obstacles) {
    for(const x of [b.x-gap,b.x+b.w+gap]) {
      for(const y of [b.y-gap,b.y+b.h+gap]) {
        if(walkable({x,y},radius))corners.push({x,y})
      }
    }
  }
  const n=corners.length
  const cost=corners.map(a=>Float64Array.from(corners,b=>
    travel(a,b,radius)===1?Math.hypot(b.x-a.x,b.y-a.y):Infinity))
  for(let k=0;k<n;k++) for(let i=0;i<n;i++) {
    const toK=cost[i][k]
    if(!Number.isFinite(toK))continue
    for(let j=0;j<n;j++) {
      const dist=toK+cost[k][j]
      if(dist<cost[i][j])cost[i][j]=dist
    }
  }
  const built={corners,cost,tails:new Float64Array(n)}
  graphs.set(radius,built)
  return built
}

// Most lane and chase steps return at the first line-of-sight check.
// For a blocked route, join the two endpoints to the precomputed graph
// and head toward the first corner on the shortest traversable path.
export function nextWaypoint(from:Point,dest:Point,radius=28):Point {
  const goal=walkable(dest,radius)?dest:nearestWalkable(dest,radius)
  if(clearPath(from,goal,radius))return goal
  if(!walkable(from,radius))return nearestWalkable(from,radius)
  const {corners,cost,tails}=graph(radius)
  for(let i=0;i<corners.length;i++) {
    const v=corners[i]
    tails[i]=travel(v,goal,radius)===1?Math.hypot(goal.x-v.x,goal.y-v.y):Infinity
  }
  let length=Infinity
  let first:Point|undefined
  for(let i=0;i<corners.length;i++) {
    const v=corners[i]
    if(travel(from,v,radius)!==1)continue
    const head=Math.hypot(from.x-v.x,from.y-v.y)
    if(head<.25 || head>=length)continue
    for(let j=0;j<corners.length;j++) {
      const d=head+cost[i][j]+tails[j]
      if(d<length-epsilon) {
        length=d
        first=v
      }
    }
  }
  return first?{...first}:clipMove(from,goal,radius)
}

/** Polyline to a reachable destination for the battlefield and minimap. */
export function pathTo(from:Point,dest:Point,radius=28):Point[] {
  const goal=nearestWalkable(dest,radius)
  const path:Point[]=[]
  let pos=from
  for(let i=0;i<=obstacles.length*4;i++) {
    if(pos.x===goal.x&&pos.y===goal.y)break
    const next=nextWaypoint(pos,goal,radius)
    if(next.x===pos.x&&next.y===pos.y)break
    path.push(next)
    pos=next
  }
  return path
}
