import { type Ctx, TAU, campColors, fade, board, light, line, oval, poly } from './art.ts'
import { type Rng, crown, tree, stone, lantern, paving, sigil, leafColors, grass } from './landscape.ts'
import { paths, camps, bases, brushes, obstacles, towerSpots, width, height, coastInset, laneY, type Lane } from './map.ts'
import { inBrush } from './vision.ts'
import type { Point } from './types.ts'

const {project,ground}=board.team

// The river runs under three bridges. Shallow water can be crossed anywhere.
function riverbed(ctx:Ctx,rng:Rng) {
  // Follow the clipped playable coast, with a small lip outside the
  // movement limit. Keep terrain paint and trees out of the open sea.
  const shore:number[]=[]
  for(const sign of [-1,1]) for(let i=0;i<=60;i++) {
    const z=sign===-1?100+i*50:3100-i*50
    const dx=width/2-coastInset(z)+75+rng()*13
    shore.push(width/2+sign*dx,z)
  }
  poly(ctx,shore,'#274d55','#94efe879',74)
  poly(ctx,shore,'#28614f','#63847d',26)
  ctx.save()
  ctx.clip()
  poly(ctx,shore,fade(ctx,0,height,'#647842','#256552'),'#3c695b',12)
  for(let i=0;i<5200;i++) {
    const x=rng()*width, y=108+rng()*(height-216)
    oval(ctx,x,y,23+rng()*63,16+rng()*40,['#a0a34c2c','#a8c06622','#2666622d','#144b3d28'][i%4])
    oval(ctx,x,y,rng()*11+4,rng()*6+2,rng()>.5?'#b2c9674d':'#1f584d6b',undefined,0,rng()*TAU)
    if(i%4===0) grass(ctx,rng,x,y,rng()*17+10)
  }
  const stream:number[]=[]
  for(let y=-940;y<height+980;y+=64) stream.push(width/2+Math.sin(y*.014)*25,y)
  line(ctx,stream,'#356454',441)
  line(ctx,stream,'#568373',417)
  line(ctx,stream,'#b3e4b1',396)
  line(ctx,stream,'#46b6ae',386)
  line(ctx,stream,'#248784',349)
  line(ctx,stream,'#16737b',239)
  for(let i=0;i<750;i++) {
    const y=rng()*height,x=width/2+(rng()-.5)*340+Math.sin(y*.014)*25
    line(ctx,[x,y,x+15,y+3,x+40,y-3],i%3?'#95eeeb35':'#07556530',rng()*4+1)
    if(i%7===1) {
      const r=rng()*14+5
      oval(ctx,x,y+5,r,r*.74,'#11414f6d')
      oval(ctx,x,y,r,r*.74,'#429472','#68af79',1.5)
      poly(ctx,[x,y,x+r,y+1,x+r*.56,y+10],'#176a66')
      if(i%4===1) {
        for(let j=0;j<6;j++) {
          const a=TAU*j/6
          oval(ctx,x+Math.cos(a)*6,y+Math.sin(a)*5,7,4,'#ffe1db',undefined,0,a)
        }
        oval(ctx,x,y,4,3,'#e9bc54')
      }
    }
  }
  ctx.restore()
}

function stoneRoad(ctx:Ctx,rng:Rng,path:Point[],lane:number) {
  const coords=path.flatMap(p=>[p.x,p.y])
  line(ctx,coords,'#2c514fc2',291)
  line(ctx,coords,'#728b77',283)
  line(ctx,coords,'#666e61',252)
  const trim=['#eac26a','#ded297','#7accc4'][lane]
  for(let i=0;i<path.length-1;i++) {
    const a=path[i], b=path[i+1]
    const d=Math.hypot(b.x-a.x,b.y-a.y)
    ctx.save()
    ctx.translate(a.x,a.y)
    ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x))
    for(let row=0;row<4;row++) {
      let start=0
      while(start<d) {
        const w=d-start>141?68+rng()*56:d-start
        paving(ctx,rng,start,-120+row*60,w,60)
        start+=w
      }
    }
    for(const sign of [-1,1]) {
      const y=sign*130
      line(ctx,[0,y,d,y],'#4c6862',7)
      line(ctx,[0,y,d,y],trim,2.6)
      for(let x=78;x<d;x+=158) {
        poly(ctx,[x-14,y,x,y+8,x+14,y,x,y-8],'#466061',trim,2)
        if(rng()>.54) grass(ctx,rng,x+28,y+sign*18,9+rng()*18)
      }
    }
    ctx.restore()
  }
  for(const p of path.slice(1,-1)) {
    if(!towerSpots.some(team=>team.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<205)))sigil(ctx,p.x,p.y,126,2)
  }
  for(const reverse of [false,true]) {
    const a=reverse?path.at(-1)!:path[0],b=reverse?path.at(-2)!:path[1]
    ctx.save()
    ctx.translate(a.x,a.y)
    const dir=Math.atan2(b.y-a.y,b.x-a.x)
    ctx.rotate(dir)
    for(const x of [373,418]) {
      poly(ctx,[x,-48,x+39,0,x,48,x+11,0],'#56716d',trim,3)
    }
    ctx.translate(lane===1?562:537,0)
    ctx.rotate(-dir)
    oval(ctx,0,0,42,42,'#46635c',trim,3)
    oval(ctx,0,0,35,35,undefined,'#aebea5',2)
    ctx.font='bold 42px "Noto Serif CJK SC", Brush, serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle='#fbe9b0'
    ctx.fillText('上中下'[lane],0,3)
    ctx.restore()
  }
}

function courtyard(ctx:Ctx,x:number,y:number,side:number) {
  const trim=side===0?'#66e7e7':'#f18e6a'
  oval(ctx,x,y,310,310,'#829387','#365b57',15)
  oval(ctx,x,y,299,299,'#9da797','#dad6ac',5)
  oval(ctx,x,y,256,256,undefined,'#526563',12)
  oval(ctx,x,y,256,256,undefined,trim,4)
  for(let i=0;i<28;i++) {
    const a=i*TAU/28
    const c=Math.cos(a),s=Math.sin(a)
    line(ctx,[x+c*170,y+s*170,x+c*296,y+s*296],'#677b78',3)
    if(i%4===0) oval(ctx,x+c*277,y+s*277,10,10,trim,'#435f58',3)
  }
  sigil(ctx,x,y,172,side)
  for(const p of towerSpots[side]) sigil(ctx,p.x,p.y,98+p.tier*9,side)
}

function camp(ctx:Ctx,{x,y,elite,camp}:typeof camps[number]) {
  const r=camp==='boss'?206:elite?192:131
  const {gem,main,dark}=campColors[camp]
  ctx.save()
  ctx.translate(x,y)
  oval(ctx,0,0,r+8,r+8,'#405d50','#98ad7c',5)
  oval(ctx,0,0,r-13,r-13,'#455d5a','#243e42',3)
  oval(ctx,0,0,r-19,r-19,undefined,gem,2)
  light(ctx,0,0,r,main+'9c')
  for(let i=0;i<16;i++) {
    ctx.rotate(TAU/16)
    line(ctx,[0,r-13,0,r+6],'#203f40',4)
    if(i%4===0) {
      poly(ctx,[0,r-42,18,r-7,0,r+23,-18,r-7],'#284648','#d5c384',3)
      poly(ctx,[0,r-28,9,r-5,0,r+12,-9,r-5],gem)
    } else {
      poly(ctx,[7,r-5,19,r-9,33,r-8,19,r-3],gem)
    }
  }
  for(let i=0;i<6;i++) {
    ctx.rotate(TAU/6)
    poly(ctx,[0,8,18,r*.36,0,r*.79,-18,r*.36],dark+'99',gem,2)
    if(camp==='boss') {
      poly(ctx,[0,82,27,106,0,143,-27,106],main+'a0',gem,2)
      oval(ctx,0,106,5,7,'#f6eeff')
    }
  }
  ctx.restore()
}

// Cache small decorations during generation so a denser forest doesn't
// require replaying hundreds of thousands of leaf paths for every match.
function forest(ctx:Ctx,rng:Rng) {
  const sprites=leafColors.map((color,i)=>{
    const canvas=document.createElement('canvas')
    canvas.width=256
    canvas.height=196
    const brush=canvas.getContext('2d')!
    tree(brush,rng,81,164,55,i)
    crown(brush,rng,205,54,36,color)
    return canvas
  })
  const items:{y:number,draw:()=>void}[]=[]
  function cluster(x:number,y:number,size:number,border=false) {
    if(!border&&(x<coastInset(y)-10||x>width-coastInset(y)+10))return
    if(inBrush({x,y})||inBrush({x,y:y-size}))return
    if(obstacles.some(b=>x>b.x-55&&x<b.x+b.w+55&&y>b.y-55&&y<b.y+b.h+60))return
    const shade=y<height/2?(rng()<.42?3:4):1
    const tone=rng()<.25?shade:Math.floor(rng()*3)
    const p=project(x,y)
    const r=size*(.84+rng()*.23)
    if(border||rng()<.6) {
      items.push({y:p.y,draw:()=>stone(ctx,rng,p.x-r*.5,p.y,r/25,true)})
    }
    if(border||rng()<.38) {
      const h=border?r:r*.72
      items.push({y:p.y+5,draw:()=>ctx.drawImage(sprites[tone],0,0,157,194,p.x-1.47*h,p.y-2.98*h,2.85*h,3.53*h)})
    }
    for(let j=0;j<3;j++) {
      const d=r*(.64+rng()*.47)
      const ox=p.x+(j-1)*r*.72
      const oy=p.y+(rng()-.45)*r
      const tint=Math.floor(rng()*3)
      items.push({y:oy+13,draw:()=>ctx.drawImage(sprites[tint],154,0,102,106,ox-d*.5,oy-d*.62,d,d)})
    }
  }
  for(const sign of [0,1]) {
    for(let x=coastInset(120);x<=width-coastInset(120);x+=62) {
      if(Math.abs(x-width/2)<180)continue
      cluster(x,sign===0?133:3172,58+rng()*26,true)
    }
    for(let y=100;y<height;y+=53) cluster(sign?width-coastInset(y)+49:coastInset(y)-49,y,54+rng()*24,true)
  }
  // Leave unobstructed routes through the large groves between lanes.
  for(const y of [980,2220]) {
    for(const x of [760,1330,1760,2640,3070,3640]) {
      for(const sign of [-1,1]) {
        for(let i=0;i<4;i++) {
          const dx=x+(i-1.5)*61
          const dy=y+sign*(252+rng()*97)
          if(dx<890||dx>3510) continue
          cluster(dx,dy,38+rng()*26)
        }
      }
    }
    for(const x of [100,246,4154,4300]) {
      for(let j=0;j<5;j++) cluster(x+rng()*70,y+(j-2)*97,48+rng()*16)
    }
    for(const sign of [1,-1]) {
      for(const off of [-318,-252,-181,179,251,302]) {
        cluster(width/2+sign*(195+rng()*61),y+off,32+rng()*16)
      }
    }
  }
  const lamps:Point[]=[]
  for(const lane of [0,1,2] as Lane[]) {
    for(const x of [840,1360,1980,2420,3040,3560]) {
      for(const side of [-1,1]) lamps.push({x,y:laneY(lane,x)+side*163})
    }
  }
  for(const b of bases) for(const side of [-1,1]) lamps.push({x:b.x,y:b.y+side*305})
  for(const p of camps) {
    for(const side of [-1,1]) {
      const t=project(p.x+side*(p.elite?163:108),p.y-(p.elite?124:95))
      items.push({y:t.y,draw:()=>lantern(ctx,t.x,t.y,p.elite)})
    }
  }
  for(const p of lamps) {
    if(inBrush(p)||p.x<coastInset(p.y)||p.x>width-coastInset(p.y))continue
    const t=project(p.x,p.y)
    items.push({y:t.y,draw:()=>lantern(ctx,t.x,t.y,p.x>width/2)})
  }
  items.sort((a,b)=>a.y-b.y)
  for(const item of items) item.draw()
}

function ramparts(ctx:Ctx,rng:Rng) {
  ctx.save()
  ground(ctx)
  for(const {x,y,w,h} of obstacles) {
    // Ground-level border follows the collision rectangle. Top stones rise
    // slightly toward the back of the scene and carry a common brass inlay.
    ctx.fillStyle='#102d3866'
    ctx.fillRect(x+11,y+10,w+6,h+5)
    ctx.fillStyle='#334957'
    ctx.fillRect(x,y,w,h)
    ctx.strokeStyle='#162f37'
    ctx.lineWidth=5
    ctx.strokeRect(x,y,w,h)
    const nx=Math.max(1,Math.round(w/83)),ny=Math.max(1,Math.round(h/83))
    for(let j=0;j<ny;j++) for(let i=0;i<nx;i++) {
      const l=x+i*w/nx,r=l+w/nx,b=y+(j+1)*h/ny
      const t=b-h/ny,z=24+rng()*12
      poly(ctx,[l,b,l+6,b-z,r+6,b-z,r,b],'#445967','#1f373e',2)
      poly(ctx,[l,t,l+6,t-z,l+6,b-z,l,b],'#263f4a','#213c44',2)
      poly(ctx,[l+6,t-z+9,l+15,t-z,r-2,t-z,r+6,t-z+9,r+6,b-z-4,
        r-3,b-z,l+13,b-z,l+6,b-z-6],rng()<.5?'#69857c':'#617779','#233f45',2)
      line(ctx,[l+9,t-z+11,l+18,t-z+4,r-5,t-z+4],'#a2b294',3)
      line(ctx,[l+8,b-z+5,r-2,b-z+5],'#7a978f',2)
      for(let j=0;j<8;j++) {
        const cx=l+11+rng()*(r-l-16),cy=t-z+9+rng()*(b-t-18)
        oval(ctx,cx,cy,rng()*9+2,rng()*5+2,j%3?'#a6be6e55':'#456b5c93')
      }
      if(rng()>.48)grass(ctx,rng,l+22,t-z+23,22)
    }
    ctx.save()
    ctx.translate(x+w*.5+4,y+h*.5-30)
    if(h>w)ctx.rotate(Math.PI/2)
    const span=Math.max(w,h)*.5-22
    line(ctx,[-span,0,span,0],'#365055',13)
    line(ctx,[-span,0,span,0],'#cfb375',3)
    for(const d of [-span,0,span]) {
      poly(ctx,[d-14,0,d,-14,d+14,0,d,14],'#2a454c','#ebce85',3)
      poly(ctx,[d-6,0,d,-6,d+6,0,d,6],'#e9b360')
    }
    ctx.restore()
    line(ctx,[x+4,y+h-3,x+w-5,y+h-3],'#afad85',2)
  }
  ctx.restore()
}

function thickets(ctx:Ctx,rng:Rng) {
  for(const b of brushes) {
    ctx.save()
    ground(ctx)
    oval(ctx,b.x,b.y+6,b.rx+6,b.ry+8,'#14344096')
    oval(ctx,b.x,b.y,b.rx,b.ry,'#255942','#84b95e',2.7)
    oval(ctx,b.x,b.y,b.rx-7,b.ry-6,'#3b7a4f')
    ctx.restore()
    // Rows of overlapping reed leaves follow the exact ellipse used by vision.
    for(let j=-4;j<=4;j++) {
      const v=j*.2
      const len=b.rx*Math.sqrt(1-v*v)
      for(let i=-len;i<len;i+=11+rng()*11) {
        const p=project(b.x+i,b.y+v*b.ry)
        const h=32+rng()*27
        const tilt=rng()*16
        oval(ctx,p.x,p.y,19,9,'#123f3d55')
        poly(ctx,[p.x-6,p.y,p.x-17,p.y-h*.85,p.x+5,p.y-h*.34,p.x+tilt,p.y-h,p.x+7,p.y],'#236756')
        poly(ctx,[p.x-4,p.y,p.x-8,p.y-h*.62,p.x+3,p.y-h*.48,p.x+24,p.y-h*.82,p.x+6,p.y],
          rng()>.54?'#6cae46':'#458b40')
        line(ctx,[p.x+1,p.y-8,p.x+3,p.y-h*.5,p.x+16,p.y-h*.76],'#aed957bb',2)
        if(rng()>.74)oval(ctx,p.x+11,p.y-h*.72,3,7,'#ffdc84',undefined,0,.58)
      }
    }
  }
}

export function paintValley(ctx:Ctx,rng:Rng) {
  ctx.save()
  ground(ctx)
  riverbed(ctx,rng)
  for(const pos of camps) {
    if(!pos.elite&&pos.y<height/2) {
      const path=[pos.x,paths[0][3].y,pos.x,paths[2][3].y]
      line(ctx,path,'#8c996c45',125)
      for(let dy=475;dy<2740;dy+=61) {
        oval(ctx,pos.x+(rng()-.5)*80,dy,42,27,'#82957b','#99ac83',2)
      }
    }
    camp(ctx,pos)
  }
  paths.forEach((path,lane)=>stoneRoad(ctx,rng,path,lane))
  bases.forEach((b,i)=>courtyard(ctx,b.x,b.y,i))
  ctx.restore()
  forest(ctx,rng)
  ramparts(ctx,rng)
  thickets(ctx,rng)
  for(let i=0;i<220;i++) {
    const p=project(rng()*width,rng()*height)
    light(ctx,p.x,p.y,115+rng()*228,i%3?'#1335532d':'#ffef973c')
  }
}
