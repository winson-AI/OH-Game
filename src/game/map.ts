import type { MatchPlan } from './plans.ts'
import type { Point } from './types.ts'

export type Mode = 'duel' | 'team'
export type TeamSize = 1 | 3 | 5 | 10
export type MatchOptions = { size?: TeamSize, spectator?: boolean, plan?: MatchPlan }
export type Lane = 0 | 1 | 2
export type Role = 'top' | 'mid' | 'bot' | 'jungle' | 'support'
export const roleNames: Record<Role,string> = {top:'上路',mid:'中路',bot:'下路',jungle:'打野',support:'辅助'}
export const width = 4400, height = 3200
export const teamBounds = {left:100,right:width-100,top:165,bottom:height-165}
export const bases: Point[] = [{x:230,y:1600},{x:4170,y:1600}]

// The engine, minimap and terrain share every waypoint, camp and structure.
const lane = (y:number):Point[] => [
  bases[0], {x:580,y:1600+(y-1600)*.56}, {x:1000,y}, {x:2200,y},
  {x:3400,y}, {x:3820,y:1600+(y-1600)*.56}, bases[1],
]
export const paths:Point[][] = [lane(410),lane(1600),lane(2790)]
export type Tier = 0 | 1 | 2
export const towerNames = ['外塔','二塔','高地塔'] as const
export const recallDuration = 4
export type TowerSpot = Point & {lane:Lane,tier:Tier}
const blueTowers:TowerSpot[] = ([0,1,2] as const).flatMap(tier=>
  ([0,1,2] as const).map(lane=>{
    const x=lane===1 ? [1640,1140,650][tier] : [1630,1010,580][tier]
    const y=paths[lane][tier===2?1:3].y
    return {x,y,lane,tier}
  })
)
export const towerSpots:TowerSpot[][]=[blueTowers,blueTowers.map(p=>({...p,x:width-p.x}))]
export type Brush=Point & {rx:number,ry:number}
export const brushes:Brush[]=[930,1840,2560,3470].flatMap(x=>
  (x===930||x===3470 ? [1020,2180]:[670,1360,1840,2530]).map(y=>({x,y,rx:147,ry:91}))
)
brushes.push({x:2200,y:236,rx:187,ry:72},{x:2200,y:2964,rx:187,ry:72})
export type Camp='red'|'blue'|'dragon'|'boss'
export const campNames:Record<Camp,string>={red:'炎麒麟',blue:'霜麒麟',dragon:'赤金龙',boss:'玄渊龙王'}
export const camps = [980,2220].flatMap(y => [1330,2200,3070].map(x=>{
  const elite=x===width/2
  const camp:Camp=elite?(y<height/2?'dragon':'boss'):(y<height/2?'blue':'red')
  return {x,y,elite,camp}
}))

// Axis-aligned stone outcrops, expressed by their upper-left corner and size.
// Mirror the jungle so both bases have identical passages around their camps.
export type Obstacle=Point & {w:number,h:number}
const quarter:Obstacle[]=[
  {x:1080,y:627,w:356,h:96},
  {x:995,y:1269,w:364,h:99},
  {x:1616,y:851,w:122,h:238},
  {x:652,y:1205,w:157,h:97},
]
export const obstacles:Obstacle[] = quarter.flatMap(({x,y,w,h})=>
  [x,width-x-w].flatMap(left=>[y,height-y-h].map(top=>({x:left,y:top,w,h}))))

