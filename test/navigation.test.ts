import test from 'node:test'
import assert from 'node:assert/strict'
import { board } from '../src/game/art.ts'
import { boardPoint, coastRadius, obstacles, paths, bases, brushes, camps, teamBounds, towerSpots, width, height } from '../src/game/map.ts'
import { clearPath, clipMove, nearestWalkable, nextWaypoint, pathTo, walkable } from '../src/game/navigation.ts'
import type { Point } from '../src/game/types.ts'

test('the four jungle quarters mirror each other and leave all lanes, objectives and brush centers open',()=>{
  for(const o of obstacles) {
    assert.ok(obstacles.some(k=>k.x===width-o.x-o.w&&k.y===o.y&&k.w===o.w&&k.h===o.h))
    assert.ok(obstacles.some(k=>k.x===o.x&&k.y===height-o.y-o.h&&k.w===o.w&&k.h===o.h))
  }
  for(const lane of paths) {
    for(let i=1;i<lane.length;i++)assert.ok(clearPath(lane[i-1],lane[i],64))
  }
  for(const p of [...bases,...towerSpots.flat(),...camps,...brushes])assert.ok(walkable(p,58))
  assert.deepEqual(camps.map(c=>c.camp),['blue','dragon','blue','red','boss','red'])
})

test('diagonal lanes connect the lower-left and upper-right bases, with camps between lanes',()=>{
  const [blue,red]=bases.map(p=>board.team.project(p.x,p.y))
  assert.ok(blue.x<red.x && blue.y>red.y)
  const laneY=(lane:Point[],x:number)=>{
    const i=lane.findIndex(p=>p.x>=x)
    assert.ok(i>0)
    const a=lane[i-1],b=lane[i]
    return a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x)
  }
  for(const lane of paths) {
    assert.deepEqual(lane[0],bases[0])
    assert.deepEqual(lane.at(-1),bases[1])
    for(let i=1;i<lane.length;i++) assert.ok(lane[i].x>lane[i-1].x)
  }
  for(const tower of towerSpots.flat()) {
    assert.ok(Math.abs(tower.y-laneY(paths[tower.lane],tower.x))<1e-6)
  }
  for(const camp of camps) {
    const side=camp.camp==='blue'||camp.camp==='dragon'?0:1
    assert.ok(laneY(paths[side],camp.x)<camp.y && camp.y<laneY(paths[side+1],camp.x))
    assert.equal(camp.elite,camp.x===width/2)
  }
})

test('taps, paths and dashes respect all four clipped coasts and the straight map edges',()=>{
  const {left,right,top,bottom}=teamBounds
  const center={x:width/2,y:height/2}
  for(const x of [left,right])for(const y of [top,bottom]) {
    const corner={x,y}
    const outside={x:x===left?-1:width+1,y:y===top?-1:height+1}
    assert.equal(walkable(corner),false)
    const edge=boardPoint(corner)
    assert.equal(Math.abs(edge.x-center.x)+Math.abs(edge.y-center.y),coastRadius)
    assert.equal(Math.abs(x-edge.x),Math.abs(y-edge.y))
    assert.ok(walkable(edge))
    assert.deepEqual(boardPoint(edge),edge)
    assert.deepEqual(nearestWalkable(outside),edge)
    assert.equal(clearPath(edge,corner),false)
    assert.deepEqual(clipMove(edge,outside),edge)
    const path=pathTo(center,outside)
    assert.deepEqual(path.at(-1),edge)
    for(const [i,next] of path.entries()) assert.ok(clearPath(i?path[i-1]:center,next))
  }
  for(const x of [left,right])assert.deepEqual(boardPoint({x:x===left?0:width,y:center.y}),{x,y:center.y})
  for(const y of [top,bottom])assert.deepEqual(boardPoint({x:center.x,y:y===top?0:height}),{x:center.x,y})
})

test('rock outlines are convex and leave their empty bounding-box corners open',()=>{
  for(const {x,y,w,h,outline} of obstacles) {
    assert.ok(outline.length>=7)
    for(const [i,p] of outline.entries()) {
      const q=outline[(i+1)%outline.length],r=outline[(i+2)%outline.length]
      assert.ok((q.x-p.x)*(r.y-q.y)>(q.y-p.y)*(r.x-q.x))
    }
    for(const dx of [1,w-1]) for(const dy of [1,h-1])
      assert.ok(walkable({x:x+dx,y:y+dy},0))
    const tap={x:x+w/2,y:y+h/2}
    assert.equal(walkable(tap),false)
    const p=nearestWalkable(tap)
    assert.ok(walkable(p))
    assert.ok(!walkable({x:p.x+(tap.x-p.x)*.01,y:p.y+(tap.y-p.y)*.01}))
    assert.deepEqual(nearestWalkable(p),p)
    assert.ok(clearPath({x:x-28,y:y-28},{x:x+w+28,y:y-28}))
    assert.equal(clearPath({x:x-28,y:y-28},tap),false)
    assert.ok(walkable(clipMove(tap,{x:x+150,y:y+180})))
  }
})

test('swept moves cannot tunnel through any rock, even with both endpoints outside',()=>{
  for(const {x,y,w,h} of obstacles) {
    const from={x:x+w/2-20,y:y-52}
    const to={x:x+w/2+20,y:y+h+52}
    assert.ok(walkable(from)&&walkable(to))
    assert.equal(clearPath(from,to),false)
    const stopped=clipMove(from,to)
    assert.ok(stopped.y<y+h/2 && stopped.x<to.x && walkable(stopped))
    assert.equal(clearPath(stopped,to),false)
    assert.deepEqual(clipMove(stopped,from),from)
  }
})

test('ground movement keeps the tangent to each slanted face and exactly one radius of clearance',()=>{
  for(const {outline} of obstacles) for(const [i,p] of outline.entries()) {
    const q=outline[(i+1)%outline.length], length=Math.hypot(q.x-p.x,q.y-p.y)
    const dx=(q.x-p.x)/length,dy=(q.y-p.y)/length
    const rx=(p.x+q.x)/2,ry=(p.y+q.y)/2
    const point=(d:number,t:number)=>({x:rx+dy*d+dx*t,y:ry-dx*d+dy*t})
    const a=point(46,-5),b=point(6,5),edge=point(28,5)
    assert.ok(walkable(a)&&!walkable(b))
    const stop=clipMove(a,b,28,true)
    assert.ok(Math.hypot(edge.x-stop.x,edge.y-stop.y)<.001&&walkable(stop))
    assert.ok(clearPath(point(28,-8),point(28,8)))
    assert.ok(!clearPath(point(27,-8),point(27,8)))
  }
})

function verifyRoute(start:Point,dest:Point,r:number) {
  let pos=start
  const end=nearestWalkable(dest,r)
  for(let i=0;i<24;i++) {
    const next=nextWaypoint(pos,dest,r)
    assert.ok(walkable(next,r)&&clearPath(pos,next,r))
    if(next.x===end.x&&next.y===end.y)return
    pos=next
  }
  assert.fail('trapped while routing '+JSON.stringify({start,dest,pos,r}))
}

test('paths between all camps, towers, spawn points and grass remain connected at unit sizes',()=>{
  const stops=[...camps,...bases,...brushes,...towerSpots.flat()]
  for(const r of [17,19,28,29,41,50]) {
    for(const a of stops)for(const b of stops)verifyRoute(a,b,r)
  }
})

test('repeated short steps go around outcrops without corner oscillation or penetration',()=>{
  const target={x:3470,y:1020}
  let p:Point={x:930,y:1020}
  assert.equal(clearPath(p,target),false)
  const path=pathTo(p,target)
  assert.ok(path.length>2)
  assert.deepEqual(path.at(-1),target)
  assert.deepEqual(pathTo(target,target),[])
  for(let i=0;i<1000&&Math.hypot(target.x-p.x,target.y-p.y)>.1;i++) {
    const v=nextWaypoint(p,target)
    const dx=v.x-p.x,dy=v.y-p.y,k=Math.min(1,5/Math.hypot(dx,dy))
    p=clipMove(p,{x:p.x+dx*k,y:p.y+dy*k})
    assert.ok(walkable(p))
  }
  assert.ok(Math.hypot(target.x-p.x,target.y-p.y)<.1)
})
