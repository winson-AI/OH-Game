import { campColors, factions, palette } from '../art.ts'
import type { Unit } from '../types.ts'
import type { Batch } from './batch.ts'

const gold = '#ecad50'
const gilt = '#ffedaa'
const ink = '#14142a'
const skin = '#ffcb9b'
const sides = [-1,1]
const ivory = '#edf4e9'
const bronze = '#ac7650'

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
  const armored=heavy||id===6
  const x=hit*5+Math.abs(step)
  const y=1.3*Math.sin(t*3)+2.5*Math.abs(step)-hit*3
  const flutter=Math.sin(t*4)*3+step*5
  const shoulder=heavy?26:id===6?23:18
  for(const s of sides) {
    const foot=s*(11*step-4)
    const lift=9*Math.max(s*stride,0)
    b.beam('taper',p.dark,x-5,32+y,s*8,foot,9+lift,s*10,12)
    b.part('box',ink,foot+3,5+lift,s*10,20,10,12,0,-s*.13)
    if(!light) b.part('box',gold,foot+7,10+lift,s*10,8,3,12)

    // Each split coat panel has its own free hem. Armored heroes get shorter
    // tabards so their legs remain legible from the high camera.
    const tail=armored?-25:-43-6*Math.abs(step)
    const hem=(armored?25:17)+y+s*flutter
    b.beam('ribbon',id===5?ivory:id===9?p.main:p.mid,x-10,54+y,s*7,tail,hem,s*(armored?14:18),armored?25:32,11)
    if(!light) b.beam('ribbon',id===9?ivory:p.main,x-13,52+y,s*13,tail-3,hem+2,s*(armored?16:21),7,4)
  }
  // Narrow waist and raised chest replace the original equal-sized head and
  // torso spheres. The shoulder line carries the character silhouette.
  b.part('taper',p.dark,x-2,36+y,0,29,25,heavy?37:31,0,0,-.12)
  b.part('ball',p.mid,x,53+y,0,heavy?34:28,34,shoulder*2)
  b.part('cylinder',gold,x,39+y,0,29,5,shoulder*2)
  b.part('gem',p.lit,x+13,54+y,0,7,13,9,0,0,-.38)
  b.beam('cylinder',skin,x+1,67+y,0,x+3,75+y,0,11)
  if(!light) {
    for(const s of sides) b.beam('taper',gilt,x+7,63+y,s*12,x+11,46+y,s*9,3)
  }

  costume(b,id,x,y,t,flutter,light)
  for(const s of sides) {
    const armed=s===1||id===4
    const handX=x+(armed?24+9*hit:4)-s*step*5
    const handY=y+(armed?42+9*hit:36)
    const handZ=s*(shoulder+8)
    b.beam('taper',armored?p.dark:p.mid,x,60+y,s*shoulder,handX,handY,handZ,armored?13:11)
    // Sleeves and armor plates project out of the torso in profile.
    b.part('taper',armored?gold:id===5||id===9?ivory:p.main,x-1,59+y,s*(shoulder+1),armored?24:19,14,armored?24:19,s*.26)
    if(!light) b.part('cylinder',gold,handX-2,handY+7,handZ,13,3,12)
    if(armed) weapon(b,id,t,handX,handY,handZ,hit,s,light)
    b.part('ball',heavy?p.mid:skin,handX,handY,handZ,10,11,10)
  }
  head(b,id,x+2,y+81,flutter)
}

function costume(b:Batch,id:number,x:number,y:number,t:number,wave:number,light:boolean) {
  const p=palette[id]
  const flutter=Math.sin(t*4)*4+wave
  switch(id) {
    case 0:
      // Layered navy mantle and a pale diagonal lapel.
      for(const s of sides) b.beam('ribbon',p.dark,x-6,63+y,s*12,x-49,27+y+flutter,s*25,31,10)
      b.beam('ribbon',ivory,x+9,65+y,-9,x-5,40+y,8,10,4)
      break
    case 1:
      // The archer's two flame feathers flare from the upper back.
      for(const s of sides) {
        b.beam('ribbon',p.main,x-11,63+y,s*10,x-61,32+y+flutter,s*35,25,8)
        if(!light) b.beam('gem',gilt,x-16,62+y,s*17,x-44,39+y+flutter,s*29,5)
      }
      break
    case 2:
      // Frost pauldrons form a faceted star behind the casting hand.
      for(const s of sides) {
        b.beam('gem',p.lit,x-3,62+y,s*19,x-30,69+y+flutter,s*34,16,9)
        if(!light) b.beam('cone',ivory,x-17,66+y,s*27,x-27,84+y,s*29,7)
      }
      break
    case 3:
      b.part('taper',bronze,x-13,64+y,0,34,17,64,0,0,.22)
      for(const s of sides) b.beam('cone',gold,x-2,67+y,s*19,x-31,57+y,s*37,23,15)
      break
    case 4:
      // An assassin is recognized by crossed back ribbons and twin blades.
      for(const s of sides) b.beam('ribbon',p.main,x-11,69+y,s*10,x-57,31+y+flutter,s*33,13,5)
      break
    case 5:
      for(const s of sides) {
        b.beam('ribbon',ivory,x-7,61+y,s*19,x-42,34+y+flutter,s*45,32,10)
        if(!light) b.part('gem',p.lit,x-25,46+y+flutter,s*34,10,4,14)
      }
      break
    case 6:
      for(const s of sides) {
        b.beam('ribbon',p.dark,x-12,62+y,s*13,x-53,31+y+flutter,s*20,25,10)
        b.beam('gem',p.lit,x-4,63+y,s*20,x-23,79+y,s*34,9)
      }
      break
    case 7:
      // Pink sleeves, pale trailing hair and a crescent collar.
      for(const s of sides) b.beam('ribbon',p.main,x-6,62+y,s*17,x-55,20+y+flutter,s*39,27,10)
      b.part('ring',gilt,x-5,67+y,0,38,3,38,.52,0,-.16)
      break
    case 8:
      for(const s of sides) {
        b.beam('ribbon',p.dark,x-9,64+y,s*13,x-48,23+y+flutter,s*34,35,12)
        b.beam('gem',gold,x-6,63+y,s*22,x-30,61+y,s*39,17,10)
      }
      break
    case 9:
      for(const s of sides) {
        b.beam('ribbon',p.dark,x-7,63+y,s*16,x-49,27+y+flutter,s*39,32,11)
        if(!light) b.beam('ribbon',ivory,x-10,61+y,s*18,x-41,31+y+flutter,s*35,12,5)
      }
      b.part('ring',p.lit,x-19,55+y,0,39,3,39,Math.PI/2)
      break
  }
}

function head(b:Batch,id:number,x:number,y:number,wave:number) {
  const p=palette[id]
  const stern=id===3||id===8
  const tone=stern?bronze:id===7||id===9?'#fbe1cd':skin
  const hair=id===9?'#7fc9c9':p.hair
  // The hair cap sits behind the smaller face. Its forward edge leaves the
  // eyes unobstructed, even when viewed across the isometric battlefield.
  b.part('ball',hair,x-5,y+3,0,29,25,30)
  b.part('ball',tone,x+6,y-3,0,stern?27:25,stern?30:28,stern?26:24)
  b.beam('ball',hair,x-2,y+15,0,x+13,y+4,0,11,8)
  b.part('ball',tone,x+16,y-7,0,2.6,3.4,3.2)
  for(const s of sides) {
    // Flush eye and brow read as expression rather than raised black beads.
    b.part('box',ink,x+15.2,y+2,s*8,1.2,2.4,3.5,0,0,.12)
    b.part('box',p.dark,x+14.5,y+7,s*8,1.4,1.6,5,0,0,-.08)
    b.beam('ball',hair,x-1,y+11,s*11,x+8,y-7,s*14,9,7)
  }
  if(stern) {
    b.beam('taper',p.hair,x+8,y-14,-7,x+17,y-22,0,12)
    b.beam('taper',p.hair,x+8,y-14,7,x+17,y-22,0,12)
    b.part('cylinder',gold,x-3,y+12,0,31,4,33)
  } else if(id===9) {
    // The lantern keeper wears an aqua bob and low circlet, unlike the
    // swordsman's high silver knot and long navy mantle.
    b.part('box',gold,x+7,y+9,0,4,2.5,25,0,0,-.08)
    b.part('gem',p.lit,x+10,y+12,0,7,8,8)
    for(const s of sides) b.beam('ribbon',hair,x-9,y+7,s*9,x-28,y-17+wave,s*20,16,8)
  } else if(id===0||id===1||id===5||id===7) {
    const long=id===0||id===7
    b.part('ball',gold,x-13,y+12,0,11,11,12)
    b.beam('ball',hair,x-15,y+12,0,x-31,y+13,wave,13,10)
    b.beam('ribbon',hair,x-29,y+13,wave,x-(long?62:45),y-(long?28:18)+wave,wave,21,9)
    if(long) for(const s of sides) b.beam('ribbon',hair,x-7,y+5,s*10,x-42,y-23+wave,s*22,13,7)
  } else {
    for(const s of sides) b.beam('gem',p.main,x-7,y+13,s*10,x-28,y+22,s*24,9)
    if(id===4) b.beam('taper',p.hair,x-12,y+9,0,x-51,y-10+wave,0,18)
  }
  if(id===2||id===6||id===7)
    b.part('gem',p.lit,x+13,y+13,0,8,13,8,0,0,-.52)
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
