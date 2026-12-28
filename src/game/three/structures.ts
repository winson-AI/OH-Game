import { factions, TAU } from '../art.ts'
import { brushes, duelMiddle, obstacles, paths, width, type Mode } from '../map.ts'
import type { Unit } from '../types.ts'
import type { Batch } from './batch.ts'

type Enamel = typeof factions[number]
const gold='#e4ae52', edge='#ffe7a2', slate='#344b61', stone='#819596'

// Swept corners stand proud of the octagonal tiled roof. Keep the lowest
// tier broad so the silhouette still reads from a high camera angle.
function roof(b:Batch,f:Enamel,y:number,r:number,light:boolean) {
  b.part('cylinder',slate,0,y-4,0,r*2,9,r*2)
  b.part('cylinder',gold,0,y+1,0,r*2.05,4,r*2.05)
  b.part('taper',f.dark,0,y+12,0,r*2,20,r*2)
  for(let i=0;i<4;i++) {
    const a=i*TAU/4+Math.PI/4, c=Math.cos(a),s=Math.sin(a)
    b.beam('taper',gold,c*r*.93,y+2,s*r*.93,c*(r+11),y+17,s*(r+11),11)
    if(!light) {
      b.beam('box',edge,c*r*.61,y+22,s*r*.61,c*r,y+3,s*r,3)
      b.part('gem',edge,c*(r+11),y+18,s*(r+11),8,14,8)
    }
  }
}

function tower(b:Batch,f:Enamel,tier:number,t:number,light:boolean) {
  b.part('taper',stone,0,48,0,74,62,74)
  for(let i=0;i<4;i++) {
    const a=i*TAU/4, c=Math.cos(a),s=Math.sin(a)
    b.beam('box',f.deep,c*35,19,s*35,c*26,66,s*26,18)
    b.part('gem',f.main,c*42,40,s*42,14,34,14)
  }
  roof(b,f,62,49,light)
  b.part('cylinder',f.deep,0,92,0,52,23,52)
  b.part('cylinder',f.lit,0,90,0,53,6,53)
  roof(b,f,102,38,light)
  b.part('cylinder',gold,0,125,0,48,6,48)
  b.part('cylinder',f.lit,0,129,0,39,5,39)
  for(const side of [-1,1]) {
    if(tier===1) {
      const sway=Math.sin(3*t+side)*6
      b.beam('cylinder',gold,side*33,20,0,side*64,139,0,5)
      b.part('gem',edge,side*64,140,0,12,20,12)
      b.beam('box',f.dark,side*69+sway,52,0,side*67,127,0,22,5)
      b.part('gem',f.lit,side*68+sway*.5,90,4,15,32,6)
      b.part('box',edge,side*67,127,0,27,4,7)
    } else if(tier===2) {
      // Outer blades frame the suspended jewel of a high-ground tower.
      b.beam('taper',f.deep,side*36,16,0,side*63,131,0,33)
      b.beam('cone',gold,side*62,115,0,side*56,180,0,27)
      b.beam('cone',edge,side*40,48,14,side*84,111,14,14)
      b.part('gem',f.lit,side*62,133,11,14,40,13)
    }
  }
}

function sanctuary(b:Batch,f:Enamel,t:number,light:boolean) {
  b.part('taper',f.deep,0,34,0,108,36,108)
  b.part('cylinder',gold,0,52,0,87,8,87)
  b.part('cylinder',f.main,0,57,0,76,5,76)
  b.part('ring',f.lit,0,62,0,62,4,62)
  for(let i=0;i<6;i++) {
    const a=i*TAU/6, c=Math.cos(a),s=Math.sin(a)
    const h=i%3===0?101:42
    b.beam('taper',slate,c*52,18,s*52,c*66,h,s*66,34)
    b.beam('cone',gold,c*66,h,s*66,c*63,h+40,s*63,25)
    b.part('gem',f.lit,c*75,h,s*75,13,31,13)
  }
  const tilt=.6*Math.sin(t*.8)
  b.part('ring',gold,0,122,0,141,5,141,.94,0,tilt)
  if(!light) b.part('ring',edge,0,122,0,149,3,149,-.84,0,-tilt)
  for(let i=0;i<3;i++) {
    const a=t*1.2+i*TAU/3
    b.part('gem',f.lit,60*Math.cos(a),131+22*Math.sin(a),60*Math.sin(a),15,32,15,0,a)
  }
}

export function drawStructure(b:Batch,u:Unit,time:number,light:boolean,occluded:boolean) {
  const core=u.kind==='core', tier=u.tier??0, f=factions[u.team]
  const t=time+u.id, d=core?158:106+tier*5
  b.pose(u.x,0,u.y,.24)
  b.part('cylinder',slate,0,5,0,d,11,d)
  b.part('cylinder',u.hp>0?gold:stone,0,11,0,d*.99,4,d*.99)
  b.part('cylinder',stone,0,16,0,d*.88,8,d*.88)
  b.part('cylinder',u.hp>0?f.deep:slate,0,21,0,d*.8,4,d*.8)
  if(u.hp<=0) {
    for(let i=0;i<7;i++) {
      const a=i*2.4, r=d*(.09+i*.046)
      b.part('taper',i%2?stone:slate,r*Math.cos(a),22,r*Math.sin(a),29,35-3*i,25,a*.36,a,.56)
    }
    return
  }
  // Cut down to the plinth while a hero passes behind. Do not hide the
  // faction, shot animation, or intact/destroyed state with the tower.
  const flash=Math.min(1,u.attackAnim/.26)
  if(!occluded) {
    if(core) sanctuary(b,f,t,light)
    else tower(b,f,tier,t,light)
  }
  const y=(occluded?40:core?130:163)+Math.sin(t*2.5)*4-6*flash
  const w=(occluded?25:core?86:50)*(1+.19*flash)
  const h=occluded?36:core?137:74
  const spin=t*1.16
  b.part('gem',flash>.6?f.lit:f.main,0,y,0,w,h,w,0,spin)
  b.part('gem',flash>.6?f.pale:f.lit,0,y+5,0,w*.81,h*.93,w*.81,0,spin+.785)
  b.part('ring',f.pale,0,y,0,w*1.18,3,w*1.18,.34*Math.cos(spin),0,.34*Math.sin(spin))
  if(flash>0) {
    const reach=w*(2.4-1.35*flash)
    b.part('ring',flash>.45?f.pale:f.main,0,y+8,0,reach,9*flash,reach)
  }
}

// The lantern roots and their pools of light are baked into the ground.
// Raise the bridge lanterns in place, leaving the playable crossing open.
function beacon(b:Batch,x:number,z:number,red:boolean,banner:boolean,t:number) {
  const f=factions[red?1:0]
  b.pose(x,0,z,.24)
  b.part('cylinder',slate,0,7,0,34,14,34)
  b.part('taper',stone,0,30,0,23,40,23)
  b.part('cylinder',slate,0,51,0,34,7,34)
  b.part('cylinder',f.lit,0,70,0,24,32,24)
  b.part('cylinder',gold,0,86,0,43,6,43)
  b.part('cone',slate,0,102,0,39,28,39)
  b.part('gem',edge,0,115,0,9,16,9)
  if(!banner)return
  const side=red?1:-1
  b.part('cylinder',gold,0,141,0,4,60,4)
  b.part('gem',edge,0,171,0,10,20,10)
  let dx=0,dy=0
  for(let i=1;i<=4;i++) {
    const wave=7*Math.sin(t*3.2-i)*i/4
    b.beam('box',i===1?gold:f.dark,dx,141+dy,0,side*i*16,141+wave,0,4,44-i*4)
    if(i===2)b.part('gem',f.lit,side*25,144+wave,0,15,5,24)
    dx=side*i*16
    dy=wave
  }
}

type Visible=(x:number,z:number,margin:number)=>boolean
export function drawLandscape(b:Batch,mode:Mode,visible:Visible,time:number,light:boolean) {
  const team=mode==='team', mid=team?width/2:duelMiddle
  for(let i=0;i<(team?paths.length:1);i++) {
    const lane=team?paths[i][3].y:500
    for(const side of [-1,1]) for(const bank of [-1,1]) {
      const x=mid+side*(team?220:140), z=lane+bank*(team?163:204)
      if(visible(x,z,146))beacon(b,x,z,side===1,bank===-1&&!light,time)
    }
  }
  if(!team)return
  for(const [i,rock] of obstacles.entries()) {
    const {x,y,w,h}=rock
    const cx=x+w/2,cz=y+h/2
    if(!visible(cx,cz,Math.hypot(w,h)/2+75))continue
    b.pose(cx,0,cz,0)
    const profile=`ridge:${i}` as const
    b.part(profile,'#304957',0,0,0,w,33,h)
    b.part(profile,'#668787',0,14,0,w*.91,32,h*.91)
    b.part(profile,'#98ab86',0,31,0,w*.75,17,h*.73)
    // Hand-sized capstones, moss and veins break up the larger outcrops.
    const length=Math.max(w,h), span=Math.min(w,h)
    const n=Math.max(2,Math.round(length/91))
    for(let j=0;j<n;j++) {
      const along=((j+.5)/n-.5)*length*.73
      const offset=span*.09*Math.sin(i+j*2.2)
      const px=w>h?along:offset,pz=w>h?offset:along
      const rise=18+8*Math.cos(j*3.2+i)
      b.part('taper',j%2?'#758d80':'#90a292',px,42,pz,55,rise,52,.06,j*.72,-.12)
      if(!light) {
        b.part('ball','#719449',px+5,44+rise*.43,pz-7,38,13,29,0,j,0)
        b.beam('gem','#bdce70',px+8,42,pz+9,px+14,56+rise*.6,pz+6,9)
      }
    }
    const band=Math.min(30,span*.24)
    b.part('gem','#234853',0,57,0,band*1.52,14,band*1.52)
    b.part('gem','#f2cf78',0,62,0,band,12,band)
    b.part('gem','#4fd5c2',0,68,0,band*.56,15,band*.56)
  }
  for(const patch of brushes) {
    if(!visible(patch.x,patch.y,patch.rx+60))continue
    b.pose(patch.x,0,patch.y,0)
    const sway=6*Math.sin(time*2.1+patch.y)
    for(let i=0;i<16;i+=light?2:1) {
      const a=i*2.4, x=patch.rx*.85*Math.cos(a), z=patch.ry*.79*Math.sin(a)
      const h=36+i%5*5
      b.beam('gem',i%3?'#76a946':'#bbd969',x,0,z,x+sway+14,h,z-6,14,8)
      if(!light&&i%5===0)b.part('gem','#ffe2a2',x+sway+14,h,z-6,6,14,6,0,0,-.45)
    }
  }
}
