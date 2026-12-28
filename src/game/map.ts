import type { MatchPlan } from './plans.ts'
import type { Point } from './types.ts'

export type Mode = 'duel' | 'team'
export type TeamSize = 1 | 3 | 5 | 10
export type MatchOptions = { size?: TeamSize, spectator?: boolean, plan?: MatchPlan }
export type Lane = 0 | 1 | 2
export type Role = 'top' | 'mid' | 'bot' | 'jungle' | 'support'
export const roleNames: Record<Role,string> = {top:'上路',mid:'中路',bot:'下路',jungle:'打野',support:'辅助'}
// Both maps extend along the lane axis, leaving room for the jungle and
// keeping the two halves mirror images. Movement and cast ranges stay in
// world units, independent of the minimap's display size.
export const width = 5000, height = 3200
export const duelWidth = 3300, duelMiddle = duelWidth/2
export const duelCore = 200, duelTower = 1050, duelSpawn = 385
export const duelBounds = {left:100,right:duelWidth-100,top:170,bottom:830}
export function duelPoint(p:Point):Point {
  const {left,right,top,bottom}=duelBounds
  return {x:Math.max(left,Math.min(right,p.x)),y:Math.max(top,Math.min(bottom,p.y))}
}

export const teamBounds = {left:100,right:width-100,top:165,bottom:height-165}
// In lane coordinates the diagonal board has four clipped corners. Because
// this boundary is convex, a clear segment between any two legal points is legal.
export const coastRadius=width/2+150
export function coastInset(z:number) {
  return Math.max(teamBounds.left,width/2-coastRadius+Math.abs(z-height/2))
}

export function boardPoint(p:Point):Point {
  const {left,right,top,bottom}=teamBounds
  const x=Math.max(left,Math.min(right,p.x)),y=Math.max(top,Math.min(bottom,p.y))
  const dx=x-width/2,dy=y-height/2
  const excess=Math.abs(dx)+Math.abs(dy)-coastRadius
  if(excess<=0) return {x,y}
  return {x:x-Math.sign(dx)*excess/2,y:y-Math.sign(dy)*excess/2}
}
export const bases: Point[] = [{x:230,y:1600},{x:width-230,y:1600}]

// The engine, minimap and terrain share every waypoint, camp and structure.
const lane = (y:number):Point[] => [
  bases[0], {x:630,y:1600+(y-1600)*.37}, {x:1280,y:1600+(y-1600)*.84}, {x:width/2,y},
  {x:width-1280,y:1600+(y-1600)*.84}, {x:width-630,y:1600+(y-1600)*.37}, bases[1],
]
export const paths:Point[][] = [lane(410),lane(1600),lane(2790)]
export function laneY(lane:Lane,x:number) {
  const path=paths[lane]
  if(x<=path[0].x||x>=path[6].x) return height/2
  const segment=path.findIndex(p=>p.x>=x)
  const a=path[segment-1],b=path[segment]
  return a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x)
}
export type Tier = 0 | 1 | 2
export const towerNames = ['外塔','二塔','高地塔'] as const
export const recallDuration = 4
export type TowerSpot = Point & {lane:Lane,tier:Tier}
const blueTowers:TowerSpot[] = ([0,1,2] as const).flatMap(tier=>
  ([0,1,2] as const).map(lane=>{
    const x=lane===1 ? [1850,1240,680][tier] : [1870,1280,630][tier]
    return {x,y:laneY(lane,x),lane,tier}
  })
)
export const towerSpots:TowerSpot[][]=[blueTowers,blueTowers.map(p=>({...p,x:width-p.x}))]
export type Brush=Point & {rx:number,ry:number}
export const brushes:Brush[]=[1030,2070,width-2070,width-1030].flatMap(x=>
  (x===1030||x===width-1030 ? [1020,2180]:[670,1360,1840,2530]).map(y=>({x,y,rx:147,ry:91}))
)
brushes.push({x:width/2,y:236,rx:187,ry:72},{x:width/2,y:2964,rx:187,ry:72})
export type Camp='red'|'blue'|'dragon'|'boss'
export const campNames:Record<Camp,string>={red:'炎麒麟',blue:'霜麒麟',dragon:'赤金龙',boss:'玄渊龙王'}
export const camps = [980,2220].flatMap(y => [1450,width/2,width-1450].map(x=>{
  const elite=x===width/2
  const camp:Camp=elite?(y<height/2?'dragon':'boss'):(y<height/2?'blue':'red')
  return {x,y,elite,camp}
}))

// The bounds are only a broad-phase test. The same convex footprint drives
// terrain painting, mesh generation, minimap and swept movement.
export type Obstacle=Point & {w:number,h:number,outline:Point[]}
const quarter=[
  {x:1260,y:742,w:363,h:111,shape:[[0,56],[8,22],[36,0],[66,3],[91,38],[100,71],[83,92],[42,100],[15,88]]},
  {x:1048,y:1254,w:480,h:119,shape:[[0,36],[14,11],[48,0],[85,22],[100,58],[91,86],[57,100],[19,85],[4,63]]},
  {x:1778,y:789,w:169,h:333,shape:[[30,0],[72,9],[100,44],[94,72],[58,100],[22,90],[1,61],[0,31]]},
  {x:774,y:1226,w:156,h:119,shape:[[0,47],[21,6],[65,0],[100,31],[88,73],[47,100],[10,84]]},
]
export const obstacles:Obstacle[] = quarter.flatMap(({x,y,w,h,shape})=>
  [false,true].flatMap(flipX=>[false,true].map(flipY=>{
    const left=flipX?width-x-w:x,top=flipY?height-y-h:y
    const vertices=shape.map(([u,v])=>({
      x:left+w*(flipX?100-u:u)/100,
      y:top+h*(flipY?100-v:v)/100,
    }))
    // Keep the same positive winding in every quadrant.
    return {x:left,y:top,w,h,outline:flipX===flipY?vertices:vertices.reverse()}
  })))
