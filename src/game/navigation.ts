import { boardPoint, coastRadius, height, width, obstacles, teamBounds } from './map.ts'
import type { Point } from './types.ts'

// A rock is a convex outline. Every edge provides an outward unit normal.
// Offset its half-planes by the actor radius, then clip the entire movement
// segment against that hull (including dashes which end beyond the rock).
const epsilon=1e-6
const {left,right,top,bottom}=teamBounds
const withinBounds=(p:Point)=>p.x>=left&&p.x<=right&&p.y>=top&&p.y<=bottom&&
  Math.abs(p.x-width/2)+Math.abs(p.y-height/2)<=coastRadius+epsilon

type Face=Point & {limit:number}
const rocks=obstacles.map(({outline})=>{
  const faces=outline.map((p,i)=>{
    const q=outline[(i+1)%outline.length]
    const length=Math.hypot(q.x-p.x,q.y-p.y)
    const x=(q.y-p.y)/length,y=(p.x-q.x)/length
    return {x,y,limit:x*p.x+y*p.y}
  })
  // Add axis-aligned supporting tangents at the four extrema, so a route
  // exactly one radius above a rock stays open. Bisect wide corners too.
  const axes=[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]
  const edges:{point:Point,normal:Face}[]=[]
  for(let i=0;i<faces.length;i++) {
    const p=outline[i],a=faces[(i+faces.length-1)%faces.length],b=faces[i]
    const between=axes.filter(n=>a.x*n.y-a.y*n.x>epsilon && n.x*b.y-n.y*b.x>epsilon)
      .sort((v,w)=>a.x*(w.x-v.x)+a.y*(w.y-v.y))
    let prev:Point=a
    for(const next of [...between,b]) {
      if(prev.x*next.x+prev.y*next.y<.65) {
        const len=Math.hypot(prev.x+next.x,prev.y+next.y)
        const x=(prev.x+next.x)/len,y=(prev.y+next.y)/len
        edges.push({point:p,normal:{x,y,limit:p.x*x+p.y*y}})
      }
      edges.push({point:p,normal:{...next,limit:next.x*p.x+next.y*p.y}})
      prev=next
    }
  }
  const vertices=edges.map(({point,normal:b},i)=>{
    const a=edges[(i+edges.length-1)%edges.length].normal
    const k=1/(1+a.x*b.x+a.y*b.y)
    return {point,dx:(a.x+b.x)*k,dy:(a.y+b.y)*k}
  })
  return {vertices,faces:edges.map(e=>e.normal)}
})

function offset(radius:number) {
  return rocks.map(({vertices,faces})=>{
    const points=vertices.map(({point,dx,dy})=>({x:point.x+dx*radius,y:point.y+dy*radius}))
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
    return {points,faces,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...ys),bottom:Math.max(...ys)}
  })
}
const hulls=new Map<number,ReturnType<typeof offset>>()
function walls(radius:number) {
  let value=hulls.get(radius)
  if(!value) {value=offset(radius);hulls.set(radius,value)}
  return value
}

export function walkable(p:Point,radius=28):boolean {
  if(!withinBounds(p))return false
  for(const b of walls(radius)) {
    if(p.x<=b.left || p.x>=b.right || p.y<=b.top || p.y>=b.bottom) continue
    if(b.faces.every(n=>n.x*p.x+n.y*p.y<n.limit+radius-epsilon))return false
  }
  return true
}

export function nearestWalkable(p:Point,radius=28):Point {
  let {x,y}=boardPoint(p)
  for(const b of walls(radius)) {
    if(x<=b.left || x>=b.right || y<=b.top || y>=b.bottom) continue
    let depth=Infinity,face=b.faces[0]
    for(const n of b.faces) {
      const d=n.limit+radius-(n.x*x+n.y*y)
      if(d<depth) {depth=d;face=n}
      if(d<=epsilon) break
    }
    if(depth>epsilon) {
      x+=face.x*depth
      y+=face.y*depth
    }
  }
  return {x,y}
}

function travel(a:Point,b:Point,radius:number,hit?:Point) {
  const minX=Math.min(a.x,b.x),maxX=Math.max(a.x,b.x)
  const minY=Math.min(a.y,b.y),maxY=Math.max(a.y,b.y)
  let fraction=1
  wall: for(const rock of walls(radius)) {
    if(maxX<=rock.left||minX>=rock.right||maxY<=rock.top||minY>=rock.bottom) continue
    let enter=0,leave=1,face:Face|undefined
    for(const n of rock.faces) {
      const d0=n.x*a.x+n.y*a.y-n.limit-radius
      const d1=n.x*b.x+n.y*b.y-n.limit-radius
      if(d0>=-epsilon) {
        if(d1>=-epsilon) continue wall
        const t=Math.max(0,d0/(d0-d1))
        if(t>=enter) {enter=t;face=n}
      } else if(d1>=-epsilon) leave=Math.min(leave,d0/(d0-d1))
      if(enter>=fraction||enter>=leave)continue wall
    }
    if(!face)continue
    fraction=enter
    if(hit) {hit.x=face.x;hit.y=face.y}
  }
  return fraction
}

export function clearPath(a:Point,b:Point,radius=28):boolean {
  return walkable(a,radius)&&walkable(b,radius)&&travel(a,b,radius)===1
}

export function clipMove(from:Point,dest:Point,radius=28,slide=false):Point {
  const a=walkable(from,radius)?from:nearestWalkable(from,radius)
  const b=boardPoint(dest)
  const hit={x:0,y:0}
  const fraction=travel(a,b,radius,hit)
  if(fraction===1)return b
  const f=Math.max(0,fraction-epsilon)
  const stop={x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f}
  if(!slide)return stop
  const inward=(b.x-stop.x)*hit.x+(b.y-stop.y)*hit.y
  const along={x:b.x-hit.x*inward,y:b.y-hit.y*inward}
  return clipMove(stop,along,radius)
}

// A* on the static corners of the radius-expanded rocks. Calculate a
// visibility edge the first time it is needed. No all-pairs work is done
// on the first frame of a fight, and no moving endpoint enters the cache.
function makeGraph(radius:number) {
  const corners=walls(radius+2).flatMap(b=>b.points.filter(p=>walkable(p,radius)))
  const n=corners.length
  return {corners,edges:corners.map(()=>new Float64Array(n)),
    cost:new Float64Array(n),tail:new Float64Array(n),estimate:new Float64Array(n),first:new Int32Array(n)}
}
const graphs=new Map<number,ReturnType<typeof makeGraph>>()
const distance=(a:Point,b:Point)=>Math.sqrt((b.x-a.x)**2+(b.y-a.y)**2)

export function nextWaypoint(from:Point,dest:Point,radius=28):Point {
  const goal=walkable(dest,radius)?dest:nearestWalkable(dest,radius)
  if(!walkable(from,radius))return nearestWalkable(from,radius)
  if(travel(from,goal,radius)===1)return goal
  let graph=graphs.get(radius)
  if(!graph) {graph=makeGraph(radius);graphs.set(radius,graph)}
  const {corners,edges,cost,tail,estimate,first}=graph
  const closed:number[]=[]
  const blocked=new Set<number>()
  // The straight segment to a corner is a lower bound on every detour
  // to it. Only test that segment when the corner reaches the front.
  for(let i=0;i<corners.length;i++) {
    first[i]=i
    cost[i]=distance(from,corners[i])
    tail[i]=distance(corners[i],goal)
    estimate[i]=cost[i]+tail[i]
  }
  function relax(i:number,j:number) {
    let edge=edges[i][j]
    if(!edge) {
      edge=travel(corners[i],corners[j],radius)===1?distance(corners[i],corners[j]):Infinity
      edges[i][j]=edges[j][i]=edge
    }
    const d=cost[i]+edge
    if(d<cost[j]-epsilon) {
      cost[j]=d
      estimate[j]=d+tail[j]
      first[j]=first[i]
    }
  }
  for(;;) {
    let best=Infinity,i=-1
    for(let j=0;j<corners.length;j++) {
      if(estimate[j]<best-epsilon) {best=estimate[j];i=j}
    }
    if(i<0)return clipMove(from,goal,radius)
    const v=corners[i]
    if(!blocked.has(i)&&(cost[i]<.25||travel(from,v,radius)!==1)) {
      blocked.add(i)
      estimate[i]=cost[i]=Infinity
      for(const k of closed)relax(k,i)
      continue
    }
    if(travel(v,goal,radius)===1)return {...corners[first[i]]}
    estimate[i]=Infinity
    blocked.delete(i)
    closed.push(i)
    // Unchecked direct segments still have their best possible estimate.
    // Only the corners behind an obstruction can improve via this one.
    for(const j of blocked)relax(i,j)
  }
}

/** Polyline to a reachable destination for the battlefield and minimap. */
export function pathTo(from:Point,dest:Point,radius=28):Point[] {
  const goal=nearestWalkable(dest,radius)
  const path:Point[]=[]
  let pos=from
  const limit=walls(radius).reduce((n,b)=>n+b.points.length,1)
  for(let i=0;i<limit;i++) {
    if(pos.x===goal.x&&pos.y===goal.y)break
    const next=nextWaypoint(pos,goal,radius)
    if(next.x===pos.x&&next.y===pos.y)break
    path.push(next)
    pos=next
  }
  return path
}
