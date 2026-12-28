import { leafColors } from '../landscape.ts'
import { coastInset, duelWidth, height, obstacles, width, type Mode } from '../map.ts'
import type { Batch } from './batch.ts'

type Tree = { x:number, z:number, y:number, yaw:number, size:number, tone:number }
type Visible = (x:number,z:number,margin:number)=>boolean

// Fixed islands of foliage along the non-playable shores. Leave gaps for
// the river and the two base terraces. The near bank gets shorter trees
// because the camera looks across their crowns toward the last lane.
function plant(mode:Mode) {
  const team=mode==='team', span=team?width:duelWidth
  const coast=team?[1375,1530,1850]:[171,426,759,867,1197]
  const sides=team?[243,587,709,1066,1215,1940,2209,2307,2664,2951]:[267,733]
  const trees:Tree[]=[]
  const tones=[2,1,3,0,1,2,4,0,2,1]
  function add(x:number,z:number,scale:number) {
    const i=trees.length
    trees.push({x,z,y:0,size:scale*(.94+.14*Math.sin(i*2.5)),
      yaw:.24+.46*Math.sin(i*3.9)+(i%2?0:Math.PI),tone:tones[i%tones.length]})
  }
  for(const left of [true,false]) {
    for(const x of coast) {
      const offset=Math.sin(x)*11
      add(left?x:span-x,(team?91:103)+offset*.5,1.13)
      add(left?x+29:span-x-29,(team?height:1000)-19-offset,.83)
    }
    for(const z of sides) {
      const inset=team?coastInset(z)-67:5
      add(left?inset:span-inset,z,.92)
    }
  }
  // Dwarf pines in the stone recesses of the deep jungle walls. The entire
  // trunk sits on the elevated crown of the vertical rock formation.
  if(team) for(const wall of obstacles) {
    if(wall.h<=wall.w) continue
    trees.push({x:wall.x+wall.w*.48,z:wall.y+wall.h*.56,y:54,
      yaw:1.26,size:.51,tone:wall.y<height/2?0:2})
  }
  return trees
}

const trees={duel:plant('duel'),team:plant('team')}

export function drawGrove(b:Batch,mode:Mode,visible:Visible,t:number,light:boolean) {
  for(const {x,z,y,yaw,size,tone} of trees[mode]) {
    if(!visible(x,z,124*size)) continue
    const foliage=leafColors[tone], autumn=tone>=3
    const wind=light?0:Math.sin(t*1.65+x*.023+z*.005)*2.4
    b.pose(x,y,z,yaw,size)
    b.part('taper','#526666',-7,7,5,46,25,39,.13,.24,.21)
    if(!light) {
      b.part('taper','#899587',21,4,8,28,17,22,-.27,.38,-.35)
      b.part('ball','#729456',-10,19,7,32,9,24,.13,0,.21)
    }
    // A bent trunk and three staggered pads give the pines a wind-swept
    // silhouette. The scarlet and gold trees have rounder, fuller crowns.
    b.beam('taper','#554438',0,4,0,-12,53,0,21)
    b.beam('taper','#694c36',-12,50,0,13+wind,104,-6,14)
    for(let i=0;i<3;i++) {
      const cx=(i===0?-38:i===1?32:10)+wind
      const cy=58+i*24,cz=i===0?8:i===1?14:-10
      const w=i===2?84:68
      if(!light) b.beam('taper','#694c36',-11+i*6,37+i*19,0,cx,cy,cz,10)
      b.part(autumn?'ball':'taper',foliage[i+2],cx,cy,cz,w,autumn?39:18,w*.82,.07,i,-.09)
      if(light)continue
      if(autumn) b.part('ball',foliage[i+3],cx-10,cy+12,cz-6,w*.79,28,w*.64,-.14,i,.08)
      else b.part('cone',foliage[i+3],cx-3,cy+22,cz-2,w*.93,34,w*.78,.07,i,-.09)
    }
  }
}
