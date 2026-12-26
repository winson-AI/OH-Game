import { loft, jewel, sweep, surface, mix, shade, sides, rad } from './sculpt.mjs'

// Ground, silk, accent, lining, metal, inlay. Values are authored in sRGB.
const dyes=[
  [0x0d172f,0x1b3760,0x138788,0xdef6f1,0xd9a251,0x4cfbec],
  [0x231524,0x871629,0xef3a23,0x361528,0xf4ab48,0xffc34c],
  [0x222458,0x345bb3,0x75cfff,0xdeeaff,0xb5d7ff,0x67f5ff],
  [0x261921,0x65251e,0xad3923,0x604031,0xc08a46,0xffad3f],
  [0x160f26,0x3d205d,0x8b32b1,0x241436,0xc29ad8,0xff73ee],
  [0x143429,0x216653,0x64bd78,0xfff1c8,0xe6ae46,0x9df47e],
  [0x121536,0x202e80,0x475cca,0x243156,0xd8a15c,0x83bfff],
  [0x6a283f,0xc04a7d,0xff93ac,0xffe2dd,0xffc383,0xffdae9],
  [0x251522,0x62151c,0xc42b1a,0x4a2f2c,0xe09943,0xff541f],
  [0x124255,0x158185,0x84d5c5,0xfff8e3,0xeac078,0x35ffdc],
]

export function cut(id) {
  const [ink,main,accent,pale,gold,gem]=dyes[id]
  const heavy=id===3||id===8, armor=heavy||id===6, male=armor||id===0
  const silk=[0,2,5,7,9].includes(id), robe=silk&&id!==0
  const size=[1.04,.92,.87,1.38,.87,.88,1.12,.86,1.24,.89][id]
  return {id,ink,main,accent,pale,gold,gem,heavy,armor,male,silk,robe,size,
    shoulder:size*19,waist:size*13.3,hip:size*9.4,leg:heavy?1.18:male?1:.91}
}

function drop(p,c,x,y,z,width,height) {
  loft(p,c.gold,[[y-height,.08,.1,x,z],[y,width,2,x,z],[y+height,.08,.1,x,z]],true,5)
  loft(p,c.gem,[[y-height*.62,.1,.1,x,z+1],[y,width*.59,1.8,x,z+1.7],[y+height*.7,.1,.1,x,z+1]],true,5)
}

function bodice(c,b,skin) {
  const {ink,pale,main,accent,gold,size:q,armor,male,id,waist:w}=c
  const breast=armor?mix(ink,gold,.14):[5,7,9].includes(id)?pale:main
  const depth=male?12*q:11.5
  loft(b,skin,[[140,6,6],[147,5.1,5.4],[155,4.9,5,0,1,.72]])
  loft(b,breast,[[95,w+2,10*q],[106,w,9*q,0,0,.58],[114,w+.8,9.8*q],
    [123,16*q,10.4*q],[132,19*q,depth,0,male?0:1.4],[139,20*q,10*q],[144,16*q,8*q],[147,6.3,6.3]],armor,16)
  // High folded collar, a diagonal silk overlap or metal gorget.
  loft(b,id===4?accent:ink,[[136,13*q,9.8*q],[143,11*q,9*q],[id===4?155:150,id===4?15:8,7,0,-2]],false,14)
  loft(b,gold,[[id===4?153:148,id===4?14:8.5,7.4,0,-2],[id===4?155:150,id===4?15.4:8,7.3,0,-2]],true)
  for(const s of sides) {
    const lip=[[s*6,149,3],[s*9,144,7*q],[s*7,138,depth*.97],
      [s*3,131,depth+(male?.3:1.9)],[-s*1,124,11*q],[-s*8,112,8.8*q]]
    if(!armor) {
      const stripe=s>0?(id===0||id===2?pale:main):accent
      sweep(b,stripe,lip,[[1.5,1],[3,1.4],[3.1,1.3],[3.2,1.3],[3,1.2],[2.2,.5]])
      sweep(b,gold,lip.map(([x,y,z])=>[x+s*2.4,y,z+1]),.55,true,4)
    } else {
      for(let i=0;i<3;i++) {
        const y=137-i*8,z=depth-i*.65
        const arc=[[0,y-7,z+.4],[s*8*q,y-2,z-.3],[s*14*q,y,z-3],[s*17*q,y+1,z-7]]
        sweep(b,i===0?gold:mix(gold,ink,.38),arc,[1,2.1,1.3,.4],true)
      }
    }
    const underarm=[[s*17*q,139,6*q],[s*15*q,130,7.6*q],[s*9*q,118,8*q],[s*4,111,10*q]]
    sweep(b,ink,underarm,[2.4,3.1,2.3,1])
    sweep(b,gold,underarm.map(([x,y,z])=>[x,y,z+1.6]),[1,.95,.7,.16],true,5)
  }
  drop(b,c,0,132,depth+(male?1:3.5),armor?4.7:3.3,armor?7:5.6)
  // A folded scarf for the axe fighter, a fur ruff for the guardian.
  if(id===8) {
    for(let i=0;i<3;i++) {
      const y=143+i*3
      sweep(b,i===1?main:mix(main,accent,.3),[[-20,y,-5],[-12,y+1,9],[2,y-4,14],[13,y,10],[18,y,-6]],
        [2.4,3.8,3.2,3,1.2],false,8)
    }
  } else if(id===3) {
    for(const s of sides)for(let j=0;j<8;j++) {
      const x=s*(9+j*1.55),z=3-1.5*j
      sweep(b,mix(0x634033,0xf6c090,.12+(j%3)*.15),[[x,142,z],[x+s*1.5,148,z],[x+s*5,154-j*.5,z-2]],
        [3.6,4,.05],false,6)
    }
  } else if(!armor) {
    const collar=[2,5,7,9].includes(id)?pale:id===0?accent:main
    loft(b,collar,[[142,8.9,8.4,0,.5],[148,6.9,6.9,0,.5],[149,5.6,6,0,.4]],false)
    drop(b,c,0,143,8.2,2.1,3.6)
  }
  // Sash and cinch.
  loft(b,ink,[[98,w+3,11*q],[104,w+1,10.4*q],[112,w+1.6,10.4*q]],false,16)
  for(const y of [99,109]) loft(b,gold,[[y,w+2,11*q],[y+1.3,w+2.2,11.1*q]],true,16)
  loft(b,armor?main:accent,[[102,w+2,10.9*q],[107,w+2,10.9*q]],false,16)
  for(const s of sides) {
    sweep(b,gold,[[0,103,12*q],[s*5,106,11*q],[s*13*q,111,7*q],[s*9,104,10*q],[s*5,101,11*q]], [.6,1.7,.2,1,.4],true)
    sweep(b,gold,[[s*5,103,11*q],[s*10,96,12*q],[s*16*q,93,8*q]], [.9,.7,.4],true,5)
    if(c.silk) {
      const x=s*9,h=id===5?85:81
      sweep(b,gold,[[s*5,105,12*q],[x,94,18],[x,h,22]],.48,true,4)
      jewel(b,c.gem,[x,h,22],[1.6,2.2,1.6],false,6)
      loft(b,id===5?gold:pale,[[h-12,1.7,1,x,23],[h-4,2.1,1.4,x,22],[h,.9,1,x,22]],id===5,7)
    }
  }
  drop(b,c,0,104,12*q,6,8)
}


// A curved panel sweeps around the hips. Use the same parametric cut for
// the facing, edge piping, chevron embroidery, and its moving train.
function panel(p,c,dye,at,span,length,flare,layer,tip,decorate=true) {
  const top=102+layer*.6
  const sample=(u,t,offset=0)=>{
    const a=(at+span*(u-.5))*rad,fold=Math.cos(u*4*Math.PI)
    const hem=tip*(.92-Math.abs(2*u-1))+2*fold
    const r=layer*(.65+.9*t)+Math.sin(t*Math.PI*.9)*2+t*flare+offset+t*fold*1.25
    const x=(c.waist+1+r)*Math.sin(a)
    const z=(11*c.size+r*(Math.cos(a)>0?.67:1))*Math.cos(a)-t*t*(Math.cos(a)<0?13:3)
    return [x,top-(length+hem)*t,z]
  }
  surface(p,0xffffff,8,13,false,(i,u)=>{
    const t=i/7
    const base=mix(dye,c.accent,.23*t*t)
    const tone=.69+.27*Math.cos(u*4*Math.PI)+.19*t
    return [...sample(u,t),shade(base,tone*(i===0?.55:1))]
  },false,true)
  if(!decorate)return
  const hem=Array.from({length:13},(_,j)=>sample(j/12,.98,.28))
  sweep(p,c.gold,hem,.56,true,4)
  for(const u of [0,1]) {
    const path=Array.from({length:7},(_,j)=>sample(u,j/6,.17))
    sweep(p,c.gold,path,.43,true,4)
    const motif=[[.5,.62],[.36,.79],[.22,.76],[.5,.94]].map(([a,t])=>sample(u?a:1-a,t,.68))
    sweep(p,c.gold,motif,[.12,.86,.38,.15],true,4)
  }
}

function train(c,rig) {
  const {id,main,ink,pale,accent,gold,armor,heavy,robe}=c
  const root=rig('Skirt','Pelvis',[0,101,0])
  const long=robe?81:id===0?65:id===4?31:52
  panel(root,c,robe?pale:ink,180,216,long,robe?19:14,1,9,false)
  panel(root,c,id===9||armor?main:robe||id===0?pale:ink,0,armor?45:35,armor?47:long-10,11,2.4,8)
  for(const s of sides) {
    const side=rig('Panel'+s,'Pelvis',[s*13,101,0])
    if(armor) {
      // Overlapping scalloped lamellae with gilded edges.
      for(let i=0;i<4;i++)panel(side,c,i%2?ink:mix(ink,gold,.13),s*67,87,43-i*10,14-i*2,2+i*1.2,4,i%2===0)
    } else {
      panel(side,c,id===9?pale:main,s*71,107,long-4,robe?22:16,2.5,id===1?16:10)
      if(robe) panel(side,c,id===9?main:accent,s*91,67,long*.76,21,4.7,10)
      panel(side,c,id===0?accent:main,s*42,53,long*.53,14,6.3,9)
    }
    // A wind-swept split cape. Alternate lit ridges and deep folds so the
    // character remains recognizable from the elevated battlefield camera.
    const cape=rig('Cape'+s,'Spine',[s*12,142,-8])
    const len=[98,76,110,113,62,80,108,100,97,93][id]+(id===8||id===0?-s*18:0)
    const fabric=id===4?accent:id===9?pale:id===0&&s===1?accent:main
    const width=[.83,.69,.84,1.18,.52,.66,1.12,.8,.98,.69][id]
    const spikes=id===2||id===1||id===4
    const trace=(u,t,offset=0)=>{
      const wave=Math.cos(u*Math.PI*4)
      const x=s*(11+t*(id===4?29:14)+(u-.5)*width*(21+t*32)+6*Math.sin(t*Math.PI))
      const y=143-t*(len-18*u+(spikes?10:3)*wave)+4*Math.sin(Math.PI*t)
      const z=-8*c.size-t*(id===4?54:37)-11*Math.sin(t*Math.PI)-4*t*wave-offset
      return [x,y,z]
    }
    surface(cape,0xffffff,9,13,false,(i,u)=>{
      const t=i/8
      return [...trace(u,t),shade(mix(fabric,accent,.33*t*t),.72+.32*Math.cos(u*Math.PI*4))]
    },false,s===-1)
    const edge=Array.from({length:13},(_,j)=>trace(j/12,.976,.32))
    sweep(cape,gold,edge,.72,true,4)
    sweep(cape,gold,Array.from({length:9},(_,j)=>trace(1,j/8,.38)),.6,true,4)
    for(const k of [0,1]) {
      const line=[[.5,.34],[.34,.61],[.43,.72],[.5,.76],[.26,.82],[.5,.94]]
      sweep(cape,gold,line.map(([u,t])=>trace(k?1-u:u,t,.9)),[.1,.8,1,.4,.95,.1],true,4)
    }
    const [x,y,z]=trace(.5,.5,1.2)
    jewel(cape,gold,[x,y,z],[3.3,6,1.8],true,6)
    jewel(cape,c.gem,[x,y,z-1.1],[1.9,4.3,1.4],false,6)
    if(id===1||id===2||id===7) {
      for(const u of [.17,.83]) {
        const points=[.15,.41,.6,.81].map(t=>trace(u,t,1.4))
        sweep(cape,id===1?gold:pale,points,[.1,1.1,.7,.1],true,5)
      }
    }
    if(id===1||id===4||id===0||id===9) {
      const stream=[[s*13,140,-9],[s*27,119,-26],[s*41,96,-43],[s*39,71,-58],[s*53,56,-69]]
      sweep(cape,accent,stream,[[2,1],[4,1],[6,1],[4,.9],[.1,.1]],false,7)
    }
  }
}


function leg(c,rig,s) {
  const {ink,gold,heavy,armor,leg:r,hip,id}=c
  const x=s*hip,k=s*(hip+2),a=s*(hip+4)
  const thigh=rig('Thigh'+s,'Pelvis',[x,91,0])
  const calf=rig('Shin'+s,'Thigh'+s,[k,48,2])
  const foot=rig('Foot'+s,'Shin'+s,[a,10,0])
  const leather=id===7?c.pale:ink
  loft(thigh,leather,[[45,5.3*r,5.8*r,k,2],[51,6*r,6.1*r,k,2],
    [59,heavy?10:7.6,7.8*r,k,1,.7],[76,9*r,9*r,x],[89,9.6*r,10*r,x],[100,7*r,8*r,x]],false,10)
  loft(calf,leather,[[7,4.2*r,4.8*r,a],[13,4.5*r,5*r,a],[31,6.4*r,7*r,a,-1],
    [41,6.8*r,6.8*r,k,1],[49,5.5*r,6.2*r,k,2],[51,4*r,5*r,k,2]],false,10)
  for(const h of [14,39]) {
    const radius=(h===39?7.3:5)*r
    loft(calf,gold,[[h,radius,radius,h===39?k:a],[h+1.6,radius+.2,radius+.2,h===39?k:a]],true,10)
  }
  const trim=armor?mix(ink,gold,.3):c.main
  sweep(calf,trim,[[a,11,5],[a,28,5.6],[k,41,7],[k,49,8],[k,54,7]],
    [[.5,.5],[3.7,2.1],[6.6*r,2.6],[5.4*r,2.8],[.1,.1]],true,7)
  for(const t of sides)sweep(calf,gold,[[a,13,6.5],[a+3*t,31,7.2],[k+t*5*r,43,9],[k,51,10]],[.2,.68,.95,.3],true,4)
  drop(calf,c,k,44,9,2.5,4.5)
  loft(foot,leather,[[.6,5.1*r,11*r,a,4],[3.4,5.6*r,12*r,a,4.6],[7,5.2*r,11*r,a,4.4],[11,4.5*r,6*r,a,1],[15,4.1*r,4.5*r,a]],false,10)
  loft(foot,ink,[[0,.1,.1,a,4.5],[.1,5.65*r,12.3*r,a,4.5],[2.5,5.65*r,12.3*r,a,4.5]],false,10)
  sweep(foot,gold,[[a-5*r,4,10],[a,8,13*r],[a+5*r,4,10]],[.3,1.1,.3],true)
}

function pauldron(c,p,s) {
  const {id,gold,ink,main,accent,gem,armor,size:q}=c
  const x=c.shoulder*s
  const ornate=(id===0||c.heavy)&&s===-1
  const col=ornate?gold:id===2?c.pale:armor?mix(ink,gold,.13):main
  const w=q*(ornate?14:11)
  const layers=ornate||armor?3:2
  for(let i=0;i<layers;i++) {
    const y=132+i*5,xx=x+s*(4-i*2),r=w-i*.9
    loft(p,i===0?ink:col,[[y,r,r,xx],[y+4,r*.91,r*.95,xx],[y+8,r*.64,r*.73,xx-s*1.4],[y+10,.1,.1,xx-s*2]],true,10)
    loft(p,gold,[[y-.5,r+.2,r+.2,xx],[y+1,r+.1,r+.2,xx]],true,10)
  }
  const feather=id===1||id===2||id===4||id===5||id===7
  if(feather||ornate||id===6) {
    for(let j=0;j<3;j++) {
      const h=id===2?17-j*3:id===4?11:6-j*3
      const edge=feather?j===1?c.pale:accent:gold
      sweep(p,edge,[[x-s*5,144-j*2,4],[x+s*5,146-j*2,4-j*4],
        [x+s*11,146-j*3,-4-j*4],[x+s*(19-j*1.6),145+h,-12-j*6]],
        [[1,1],[4.5,3.6],[3,3.6],[.13,.12]],true,5)
    }
  }
  if(ornate) {
    // Mask with a repoussé brow, eyes and fangs.
    const z=w*.82
    jewel(p,mix(ink,gold,.3),[x,140,z],[w*.72,8,4],true)
    for(const t of sides) {
      sweep(p,gold,[[x,141,z+4],[x+t*5,145,z+4],[x+t*9,146,z+1],[x+t*13,150,z-5]],[1.5,2.3,1.9,.1],true)
      jewel(p,gem,[x+t*3.3,141,z+4],[2.1,.85,.75],false,6).rotation.z=t*.3
      sweep(p,gold,[[x+t*4,138,z+4],[x+t*3,132,z+5]],[1.65,.12],true)
    }
    jewel(p,gold,[x,138,z+4.5],[3,2.2,2.6],true)
  } else drop(p,c,x,140,w*.87,3,5.3)
}


function arm(c,rig,s,skin,makeWeapon) {
  const {id,gold,ink,main,accent,pale,armor,shoulder,male,silk}=c
  const armed=s<0||id===4
  const open=([2,5].includes(id)&&armed)||(!armed&&!armor)
  const cast=[2,5,9].includes(id)&&armed
  const q=armor?1.23:male?1:.87
  const elbow=s*(shoulder+9),x=s*(shoulder+(armed?cast?26:19:15))
  const h=armed?cast?115:id===1?108:98:88,z=armed?cast?26:32:12
  const base=[s*shoulder,140,0],mid=[elbow,112,4],wrist=[x-s*2,h+(armed?2:6),z-5]
  const upper=rig('Arm'+s,'Spine',base),fore=rig('Elbow'+s,'Arm'+s,mid)
  const hand=rig('Hand'+s,'Elbow'+s,[x,h,z])
  const fabric=silk&&id!==0?pale:armor?ink:main
  sweep(upper,fabric,[base,[s*(shoulder+4),124,2],mid,[elbow,109,5]],[9*q,7.3*q,5.6*q,3.6*q],false,10)
  pauldron(c,upper,s)
  const between=t=>mid.map((v,i)=>v+(wrist[i]-v)*t)
  sweep(fore,silk?main:ink,[mid,between(.28),between(.85),wrist],[6.1*q,6.3*q,4*q,3.6*q],armor,10)
  for(const t of [.13,.85]) {
    const r=(t===.13?6.8:4.6)*q
    sweep(fore,gold,[between(t),between(t+.09)],[r,r-.35],true,10)
  }
  if(silk||id===1) {
    const len=silk?(id===0?39:50):24
    const point=(u,t)=>{
      const [px,py,pz]=between(u*.76)
      return [px+s*(Math.sin(t*4)*5.5+3+t*5+Math.sin(3*Math.PI*u)*2.2),
        py-t*(len+8*u-7*Math.sin(5*u)),pz+3-17*t*t+6*u*t]
    }
    surface(fore,0xffffff,6,9,false,(i,u)=>[...point(u,i/5),
      shade(mix(fabric,accent,i*.05),.82+.2*Math.cos(3*Math.PI*u))])
    for(const u of [0,1])sweep(fore,gold,Array.from({length:6},(_,k)=>point(u,k/5)),.66,true,4)
    sweep(fore,gold,Array.from({length:9},(_,k)=>point(k/8,1)),.72,true,4)
  } else {
    sweep(fore,gold,[.1,.42,.8].map(t=>{
      const [a,b,d]=between(t)
      return [a+s*(6.6-3*t)*q,b,d]
    }),[.3,1,.3],true,5)
  }
  const glove=armor||id===4?ink:skin
  sweep(hand,glove,[wrist,[x,h,z]],[3.8*q,3.6*q],false,8)
  jewel(hand,glove,[x,h,z],[4*q,open?2.7:4.7*q,4.8*q])
  for(let i=0;i<4;i++) {
    const a=(i-1.5)*1.75*q
    const path=open?[[x+a,h,z+2],[x+a*1.14,h-.35,z+6],[x+a*1.32,h+1,z+10-Math.abs(i-1)]]
      :[[x-s*2,h+a,z+1],[x,h+a,z+3.6],[x+s*2.7,h+a,z+2.2]]
    sweep(hand,glove,path,[1.05*q,.99*q,.6*q],false,5)
  }
  jewel(hand,glove,[x-s*3,h+1,z+2],[1.8,2,3.2],false,6)
  if(!armed)return
  const weapon=makeWeapon(id,s)
  // Angle long weapons clear of the face in the bind pose.
  const [pitch,yaw,roll]=[[54,-10,34],[5,26,16],[0,0,0],[42,0,44],
    [52,0,-s*52],[0,0,0],[61,-9,27],[18,10,18],[45,10,45],[0,0,0]][id]
  weapon.rotation.set(pitch*rad,yaw*rad,roll*rad,'YXZ')
  weapon.position.set(x,h,z)
  hand.add(weapon)
}

export function costume(c,rig,skin,makeWeapon) {
  rig('Pelvis',null,[0,94,0])
  const body=rig('Spine','Pelvis',[0,108,0])
  bodice(c,body,skin)
  train(c,rig)
  for(const s of sides) {
    leg(c,rig,s)
    arm(c,rig,s,skin,makeWeapon)
  }
}
