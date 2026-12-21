import { campColors, factions, palette } from '../art.ts'
import type { Unit } from '../types.ts'
import type { Batch } from './batch.ts'

const gold = '#ecad50'
const gilt = '#ffedaa'
const ink = '#14142a'
const skin = '#ffcb9b'
const sides = [-1,1]

// Local +X is forward, +Y is up. All pieces use the same pose, including
// accessories, so turning and attacking never detach a weapon from its grip.
export function drawActor(b:Batch,u:Unit,time:number,light:boolean) {
  const t=time+u.id*1.31
  const step=u.moving?Math.sin(t*15):0
  const stride=u.moving?Math.cos(t*15):0
  const strike=Math.sin(Math.PI*Math.min(1,u.attackAnim/.26))
  if(u.kind==='hero') {
    b.pose(u.x,0,u.y,u.facing,u.hero===3||u.hero===8?1.08:1)
    hero(b,u.hero,t,step,stride,strike,light)
  } else if(u.kind==='monster') {
    b.pose(u.x,0,u.y,u.facing,u.camp==='boss'?1.63:u.elite?1.23:1)
    beast(b,u,t,step,stride,strike,light)
  } else {
    b.pose(u.x,0,u.y,u.facing)
    soldier(b,u,step,stride,strike,light)
  }
}

function hero(b:Batch,id:number,t:number,step:number,stride:number,hit:number,light:boolean) {
  const p=palette[id]
  const heavy=id===3||id===8
  const x=hit*6+Math.abs(step)*2
  const y=1.6*Math.sin(t*3)+3*Math.abs(step)-hit*4
  const flutter=Math.sin(t*4)*3+step*6
  const shoulder=heavy?22:18
  for(const s of sides) {
    const foot=s*(13*step-4)
    const lift=9*Math.max(s*stride,0)
    b.beam('taper',p.dark,foot,7+lift,s*10,x,33+y,s*7,13)
    b.part('box',ink,foot+2,6+lift,s*10,18,11,13,0,-s*.1)

    // Split silk coat and embroidered trailing edges.
    const tail=-42-7*Math.abs(step)
    const hem=24+y+s*flutter
    b.beam('taper',p.mid,tail,hem,s*15,x-8,60+y,s*7,11,23)
    if(!light) b.beam('taper',p.main,tail-4,hem+3,s*19,x-11,61+y,s*12,6,8)
  }
  b.part('taper',p.dark,x-2,27+y,0,34,22,heavy?48:39,0,0,-.15)
  b.part('ball',p.mid,x,49+y,0,heavy?37:29,39,shoulder*2)
  b.part('cylinder',gold,x,37+y,0,31,6,shoulder*2)
  if(!light) b.part('gem',p.lit,x+16,37+y,0,6,12,12)
  for(const s of sides) {
    const armed=s===1||id===4
    const handX=x+(armed?20+13*hit:3)-s*step*6
    const handY=y+(armed?44+8*hit:35)
    const handZ=s*(shoulder+6)
    b.beam('cylinder',p.dark,x,55+y,s*shoulder,handX,handY,handZ,heavy?17:12)
    b.part('taper',heavy?gold:p.main,x,57+y,s*shoulder,heavy?27:19,16,heavy?24:16,s*.28)
    if(!light) b.beam('taper',gilt,x+6,63+y,s*16,x+15,45+y,0,4)
    if(armed) weapon(b,id,t,handX,handY,handZ,hit,s,light)
    b.part('ball',heavy?p.mid:skin,handX,handY,handZ,12,13,12)
  }
  head(b,id,x+2,y+77,flutter,light)
}

function head(b:Batch,id:number,x:number,y:number,wave:number,light:boolean) {
  const p=palette[id]
  // Brow, tilted face and hairline are readable from the high battle camera.
  b.part('ball',skin,x+5,y,0,34,35,38)
  b.part('ball',p.hair,x-4,y+6,0,40,38,46)
  b.beam('cone',p.hair,x+4,y+20,-4,x+20,y+7,-1,13)
  for(const s of sides) {
    b.part('ball',ink,x+18.4,y+4,s*8,5.8,9,6,0,0,.24)
    if(!light) b.part('ball','#ffffff',x+20.2,y+6,s*9,2.4,2.6,2.4)
    b.beam('cone',p.hair,x+3,y+15,s*11,x+14,y-3,s*16,16)
  }
  if(id===0||id===1||id===5) {
    // High tail with a golden knot, flame feathers or jade leaves.
    b.part('ball',gold,x-17,y+15,0,15,15,16)
    b.beam('taper',p.hair,x-20,y+15,0,x-42,y+14,wave,16)
    b.beam('cone',p.hair,x-39,y+15,wave,x-58,y-14+wave,wave,17)
    for(const s of sides) {
      b.beam('gem',id===1?gilt:p.main,x-6,y+12,s*16,x-25,y+26,s*22,9)
    }
  } else if(id===3||id===8||id===6) {
    // Gilded horned helm, flame crest or lightning fin.
    b.part('cylinder',id===8?p.mid:gold,x-3,y+13,0,39,6,43)
    for(const s of sides) {
      b.beam('cone',id===3?gold:id===8?p.main:p.lit,x,y+13,s*14,x-21,y+29,s*25,13)
    }
    if(id===3) b.beam('cone',p.hair,x+12,y-9,0,x+15,y-28,0,21)
  } else {
    b.beam('taper',p.accent,x-14,y+6,0,x-39,y-33+wave,wave,20,32)
    for(const s of sides) {
      if(id===7) b.part('ring',gilt,x-5,y+8,s*20,22,4,22,Math.PI/2)
      else b.beam('gem',p.main,x,y+5,s*17,x-19,y+22,s*29,14)
    }
    if(id===4) b.part('ball',p.dark,x+10,y-8,0,26,18,36)
  }
  b.part('gem',p.lit,x+10,y+18,0,10,14,10,0,0,-.58)
}

// Elevation falls as the swing lands. The grip, cross-guard and blade share
// one axis. Staff heads hover independently of the grounded shaft.
function weapon(b:Batch,id:number,t:number,x:number,y:number,z:number,hit:number,s:number,light:boolean) {
  const p=palette[id]
  if(id===1||id===7) {
    // Recurved bow or a crescent moon, tilted out of the handle plane.
    const reach=id===1?38:32
    for(const dir of sides) {
      const dy=dir*reach, dz=dir*2
      b.beam('taper',id===1?gold:p.main,x,y,z,x+6,y+dy*.56,z+dz*.56,id===1?8:14)
      b.beam('cone',p.lit,x+6,y+dy*.54,z+dz*.54,x-14,y+dy,z+dz,id===1?8:13)
      if(id===1&&!light) b.beam('cylinder',gilt,x-14,y+dy,z+dz,x-26+12*hit,y,z,1.5)
    }
    if(id===1) {
      b.beam('cylinder',gilt,x-26+12*hit,y,z,x+21,y,z,3)
      b.beam('cone',p.main,x+14,y,z,x+32,y,z,10)
    }
    return
  }
  const staff=id===2||id===5||id===9
  const a=staff?1.32-hit*.65:id===6?.48-hit*.5:id===4&&s<0?2.6-hit*2:.91-hit*1.18
  const dx=Math.cos(a),dy=Math.sin(a)
  const length=staff?42:id===6?40:id===8?44:id===3?34:10
  const grip=staff?27:id===6?38:id===8?23:12
  const tipX=x+length*dx,tipY=y+length*dy
  b.beam('cylinder',gold,x-grip*dx,y-grip*dy,z,tipX,tipY,z,staff?4:6)
  switch(id) {
    case 0: case 4: case 6: {
      const blade=id===0?56:id===4?34:42
      const w=id===6?16:11
      const flare=s*(1-hit)*(id===6?10:18)
      b.beam('gem',gilt,tipX-11*dy,tipY+11*dx,z,tipX+11*dy,tipY-11*dx,z,9)
      b.beam('taper',p.main,tipX,tipY,z,tipX+blade*.71*dx,tipY+blade*.71*dy,z+flare*.71,w,7)
      b.beam('cone',p.lit,tipX+blade*.62*dx,tipY+blade*.62*dy,z+flare*.62,tipX+blade*dx,tipY+blade*dy,z+flare,w*.85,6)
      if(!light) b.beam('gem',p.lit,tipX,tipY,z+s*3,tipX+blade*.8*dx,tipY+blade*.8*dy,z+s*3+flare*.8,4)
      break
    }
    case 3: case 8:
      for(const side of sides) {
        const r=side*(id===8?17:13)
        b.part(id===8?'gem':'box',id===8?p.mid:'#5a6477',tipX-dy*r*.6,tipY+dx*r*.6,z,24,22,18,0,0,a)
        b.part(id===8?'gem':'box',id===8?p.main:gold,tipX-dy*r,tipY+dx*r,z,id===8?42:29,10,22,0,0,a)
      }
      b.part('gem',gilt,tipX,tipY,z,34,26,31,0,0,a)
      break
    case 2: case 5:
      for(const side of sides)
        b.beam('gem',p.main,tipX-dx*12,tipY-dy*12,z,tipX+side*15,tipY+12,z,11)
      b.part('gem',p.lit,tipX,tipY+6+Math.sin(t*4)*3,z,14,27,14,0,t)
      break
    case 9: {
      const hook=tipX+18,drop=hook+Math.sin(t*3)*4-9*hit
      b.beam('taper',gilt,tipX,tipY,z,hook,tipY-4,z,4)
      b.beam('cylinder',gold,hook,tipY-4,z,drop,tipY-17,z,2)
      b.part('taper',p.dark,drop,tipY-16,z,25,8,25)
      b.part('ball',p.main,drop,tipY-28,z,21,25,21)
      b.part('cylinder',gold,drop,tipY-39,z,17,5,17)
      b.part('gem',p.lit,drop,tipY-46,z,6,11,6)
    }
  }
}

function soldier(b:Batch,u:Unit,step:number,stride:number,hit:number,light:boolean) {
  const f=factions[u.team],caster=u.kind==='ranged'
  const x=hit*5,y=Math.abs(step)*3
  for(const s of sides) b.part('box',ink,s*step*7,5+Math.max(0,s*stride)*6,s*6,13,10,10)
  b.part('taper',f.dark,x,18+y,0,27,23,28)
  b.part('ball',ink,x+2,35+y,0,29,28,30)
  b.part('taper',f.main,x-1,42+y,0,36,16,36)
  if(!light) b.part('cylinder',gold,x,35+y,0,35,3,36)
  for(const s of sides) b.part('ball',f.lit,x+15,32+y,s*6,5,6,5)
  const grip=16+x
  if(caster) {
    b.beam('cone',f.dark,x,46+y,0,x-21,58+y,0,24)
    b.beam('cylinder',gold,grip-5,10+y,14,grip+8+hit*8,41+y-hit*9,14,4)
    b.part('gem',f.lit,grip+8+hit*8,41+y-hit*9,14,13,21,13,0,0,-.45-hit*.4)
  } else {
    b.beam('cone',f.lit,x+5,53+y,0,x-19,50+y,0,12)
    b.part('taper',f.main,x+8,21+y,-15,21,9,23,0,0,-1.15)
    b.beam('taper','#e6f3ff',grip,20+y,14,grip+14+hit*14,46+y-hit*26,14,8)
    if(!light) b.part('box',gold,grip+2,23+y,14,5,5,16)
  }
  b.part('ball',f.dark,grip,21+y,14,11,11,11)
}

function beast(b:Batch,u:Unit,t:number,step:number,stride:number,hit:number,light:boolean) {
  const boss=u.camp==='boss'
  const p=campColors[u.camp??'blue']
  const y=35+Math.sin(t*3)*2+3*Math.abs(step)
  const x=26+hit*13,headY=y+25-14*hit
  for(const s of sides) for(const leg of sides) {
    const hip=leg*19
    const foot=hip+12*step*s*leg,lift=Math.max(0,stride*s*leg)*10
    b.beam('taper',p.main,hip,y,s*14,foot,9+lift,s*16,16)
    b.part('cylinder',gold,foot,6+lift,s*16,13,11,13)
  }
  b.part('ball',p.dark,0,y,0,70,40,44)
  b.part('ball',p.main,0,y+6,0,65,36,40)
  for(let i=0;i<3;i++) {
    const spine=i*12-17
    b.beam('cone',i===1?p.lit:p.gem,spine,y+16,0,spine-13,y+(i===1?42:35),0,17)
  }
  const swish=Math.sin(t*4)*13
  b.beam('taper',p.main,-22,y+1,0,-51,y+10,swish,16)
  b.beam('gem',p.lit,-48,y+7,swish,-63,y+39,swish*1.5,20)
  b.beam('taper',p.mane,12,y+3,0,x,headY,0,53)
  b.part('ball',p.main,x,headY,0,42,39,41)
  b.part('taper',p.lit,x+18,headY-7,0,28,20,26)
  b.part('gem',p.gem,x+12,headY+19,0,15,26,14,0,0,-.43)
  for(const s of sides) {
    b.beam('cone',p.mane,x-3,headY+6,s*13,x-24,headY+3,s*30,20)
    b.beam('cone',gilt,x-4,headY+9,s*10,x-20,headY+39,s*23,11)
    if(!light) b.beam('cone',gold,x-13,headY+23,s*17,x-5,headY+32,s*22,7)
    b.part('ball',ink,x+14,headY+6,s*12,9,10,9)
    b.part('ball',gilt,x+16,headY+8,s*13,6,5,6)
    if(!light) b.part('ball',p.dark,x+26,headY-2,s*6,5,6,5)
    if(!u.elite) continue
    // Dragon whiskers and paired wing spars. The outer tips lag behind
    // the wing joint, keeping the wing folded on the downstroke.
    const flap=Math.sin(t*5)*13,tip=Math.sin(t*5-.8)*16
    const span=boss?67:55
    b.beam('taper',gilt,x+21,headY-9,s*9,x-13,headY-19,s*40,3)
    b.beam('taper',gold,0,y+10,s*14,-12,y+38+flap,s*span,6)
    b.part('gem',p.mane,-22,y+24+flap*.54,s*span*.68,50,12,span+17,-s*(.48+flap*.016),s*.5)
    b.beam('cone',p.mane,-10,y+19,s*25,-45,y+9+tip,s*(span-4),24,12)
    b.beam('cone',p.mane,-12,y+34+flap,s*span,-48,y+22+tip,s*(span+14),24,10)
    b.beam('cone',p.gem,-12,y+38+flap,s*span,-51,y+21+tip,s*(span+14),10)
    if(boss) b.beam('gem',p.lit,x-10,headY+12,s*9,x-4,headY+45,s*14,9)
  }
}
