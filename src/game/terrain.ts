import { type Ctx, TAU, fade, ground, light, line, oval, poly, project } from './art.ts'
import { type Rng, stone, grass, tree, crown, leafColors, lantern, paving, sigil } from './landscape.ts'
import { paintValley } from './valley.ts'
import { duelMiddle, duelWidth, duelTower, width as teamWidth, height as teamHeight, type Mode } from './map.ts'

// Terrain is painted once in projected space. Units and moving effects stay independent.
export const terrainBounds = {
  duel: {x:-260,y:-1020,width:duelWidth+700,height:2170,scale:1},
  team: {x:-180,y:-2780,width:Math.ceil((teamWidth+teamHeight)*Math.SQRT1_2)+385,height:4570,scale:.59},
}
let terrain: {mode:Mode,canvas:HTMLCanvasElement}|undefined

function randomStream() {
  let seed = 68374
  return () => {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0
    return (seed >>> 0) / 4294967296
  }
}
function land(ctx: Ctx,rng:Rng) {
  // Two islands are connected by a broad cut-stone river bridge.
  for (const reverse of [false,true]) {
    ctx.save()
    if (reverse) ctx.transform(-1,0,0,1,duelWidth,0)
    const shore:number[] = [-20,110]
    for(let x=0;x<duelMiddle-180;x+=55) shore.push(x,95+rng()*42)
    shore.push(duelMiddle-120,146,duelMiddle-100,303,duelMiddle-60,375,duelMiddle-90,609,duelMiddle-110,733,duelMiddle-130,879)
    for(let x=duelMiddle-170;x>=0;x-=54) shore.push(x,870+rng()*55)
    shore.push(-18,856,-123,650,-103,310)
    poly(ctx,shore,'#19495a','#80ebe24d',52)
    poly(ctx,shore,'#19495a','#a7fff982',29)
    poly(ctx,shore,'#436f50','#345460',21)
    poly(ctx,shore,fade(ctx,130,750,'#255a4d','#48704a'),'#69967d',6)
    for (let i=0;i<760;i++) {
      const x = rng()*(duelMiddle-100), y = 140+rng()*730
      oval(ctx,x,y,rng()*48+16,rng()*32+14,['#31745455','#41754355','#7eb94529','#a1bd5230','#0e625622'][i%5])
    }
    for (let i=0;i<1900;i++) {
      const x = rng()*(duelMiddle-130), y = 142+rng()*721
      oval(ctx,x,y,rng()*7+2,rng()*3+1,rng()>.5?'#c8d96655':'#1453454a',undefined,0,rng()*TAU)
      if (i%4===0) grass(ctx,rng,x,y,6+rng()*10)
    }
    ctx.restore()
  }

  // Lane shoulders, rows of irregular paving and brass side bands.
  ctx.fillStyle='#486464'
  ctx.fillRect(104,321,duelWidth-208,358)
  for(let i=0;i<6;i++) {
    let x=104
    while(x<duelWidth-130) {
      const w = Math.min(duelWidth-104-x,64+rng()*52)
      paving(ctx,rng,x,332+56*i,w,56)
      x+=w
    }
  }
  for(const dir of [-1,1]) {
    const y = dir<0?314:665
    for(let i=0;96+i*78<duelWidth-100;i++) paving(ctx,rng,96+i*78,y,78,21)
    line(ctx,[112,y+10,duelWidth-112,y+10],'#716f57',5)
    line(ctx,[112,y+10,duelWidth-112,y+10],'#c9bc87',2)
    for(let x=170;x<duelWidth-100;x+=156) poly(ctx,[x-15,y+10,x,y+3,x+15,y+10,x,y+17],'#507778','#d5c481',2)
  }

  for(const reverse of [false,true]) {
    ctx.save()
    if (reverse) ctx.transform(-1,0,0,1,duelWidth,0)
    // Courtyard at the spawn point
    oval(ctx,203,500,252,289,'#73867e','#4a6660',12)
    oval(ctx,203,500,243,280,'#98a59b','#c5c59c',4)
    for(let i=0;i<20;i++) {
      const a = i*TAU/20
      line(ctx,[203+130*Math.cos(a),500+130*Math.sin(a),203+242*Math.cos(a),500+279*Math.sin(a)],'#75877e',2)
    }
    oval(ctx,203,500,215,244,undefined,'#718178',9)
    oval(ctx,203,500,211,240,undefined,'#dad3aa',2)
    sigil(ctx,200,500,151,reverse?1:0)
    sigil(ctx,duelTower,500,117,reverse?1:0)
    for(const x of [536, 725, 1190]) {
      for (let i=-1;i<2;i+=2) {
        poly(ctx,[x-40,500+i*136,x+24,500+i*136,x+48,500+i*101,x+3,500+i*120],
          '#788e86','#d8d2a4',2)
      }
    }
    ctx.restore()
  }
  sigil(ctx,duelMiddle,500,137,2)
  for(const dir of [-1,1]) {
    const y=500+dir*183
    line(ctx,[duelMiddle-140,y,duelMiddle+140,y],'#1b4556',7)
    line(ctx,[duelMiddle-140,y-dir*3,duelMiddle+140,y-dir*3],'#c8c19a',3)
    for (let i=0;i<10;i++) {
      const x=duelMiddle-24+Math.cos(i*9)*60
      const cy=y+(53+Math.sin(i*7)*58)*dir
      const r=5+rng()*17
      oval(ctx,x,cy+5,r,r*.74,'#11414f6d')
      oval(ctx,x,cy,r,r*.74,'#429472','#68af79',1.5)
      line(ctx,[x,cy,x+r*.77,cy-3],'#398c69',1.6)
      if(i%4===1) {
        for(let j=0;j<5;j++) {
          const a=TAU*j/5
          oval(ctx,x+Math.cos(a)*5,cy+Math.sin(a)*4,6,3,'#ffd0db',undefined,0,a)
        }
        oval(ctx,x,cy,4,3,'#ffe79d')
      }
    }
  }
  for(let i=0;i<180;i++) {
    const x = 430+rng()*(duelWidth-860), y = rng()>.5?320:680
    if (Math.abs(x-duelMiddle)<170) continue
    oval(ctx,x,y,rng()*30+7,rng()*12+5,'#77935566')
    if (rng()>.45) grass(ctx,rng,x,y,10+rng()*15)
  }
}

export function scenery(target:Ctx,mode:Mode) {
  const {x,y,width,height}=terrainBounds[mode]
  target.drawImage(terrainAtlas(mode),x,y,width,height)
}

// Shared map artwork. The WebGL renderer uploads this texture once per match.
export function terrainAtlas(mode:Mode):HTMLCanvasElement {
  if(terrain?.mode===mode) return terrain.canvas
  const { x:left, y:top, width, height, scale } = terrainBounds[mode]
  // Only one cached map, with at most ten megapixels even in the larger mode.
  const canvas = terrain?.canvas ?? document.createElement('canvas')
  canvas.width = width*scale
  canvas.height = height*scale
  const ctx = canvas.getContext('2d', {alpha:false})!
  ctx.lineJoin='round'
  ctx.lineCap='round'
  ctx.scale(scale,scale)
  ctx.translate(-left,-top)
  const rng = randomStream()
  ctx.fillStyle=fade(ctx,top,height,'#12445a','#247b81')
  ctx.fillRect(left,top,width,height)
  for(let i=0;i<33;i++) {
    light(ctx,left+rng()*width,top+rng()*height,170+rng()*360,'#20d0b84a')
  }
  for(let i=0;i<4800;i++) {
    const x=left+rng()*width, y=top+rng()*height
    const w=rng()*74
    line(ctx,[x,y,x+w*.4,y+rng()*4,x+w,y-rng()*4],i%3?'#86eddf20':'#06334629',rng()*4+.5)
  }
  if(mode==='duel') paintIsland(ctx,rng)
  else paintValley(ctx,rng)
  terrain = {mode,canvas}
  return canvas
}

function paintIsland(ctx:Ctx,rng:Rng) {
  ctx.save()
  ground(ctx)
  land(ctx,rng)
  ctx.restore()

  type Item = { y:number, draw:()=>void }
  const items:Item[] = []
  for (const bottom of [false,true]) {
    for (let i=-170;i<duelWidth+200;i+=50+rng()*31) {
      if(Math.abs(i-duelMiddle)<130) continue
      const {x,y} = project(i,(bottom?920:109)+rng()*48)
      items.push({y,draw:()=>stone(ctx,rng,x,y,1.8+rng()*1.5,true)})
      if(i<0||i>duelWidth||rng()>.33) {
        const r=34+rng()*37
        const tone = rng()>.85?3+(rng()>.6?1:0):Math.floor(rng()*3)
        const base=y+(bottom?r*1.84:-6)
        items.push({y:base,draw:()=>tree(ctx,rng,x,base,r,tone)})
      }
    }
    for (let i=70;i<duelWidth;i+=28+rng()*35) {
      if (Math.abs(i-duelMiddle)<125) continue
      const {x,y} = project(i,(bottom?865:158)+(rng()-.5)*23)
      const r=11+rng()*28
      const color=leafColors[Math.floor(rng()*3)]
      items.push({y,draw:()=>crown(ctx,rng,x,y,r,color)})
    }
    for (const bx of [0, duelWidth]) {
      for(let i=180;i<860;i+=55) {
        const {x,y} = project(bx+(rng()-.5)*69,i)
        items.push({y,draw:()=>stone(ctx,rng,x,y,1.7+rng()*1.7,true)})
        if (rng()>.38) items.push({y:y+8, draw:()=>tree(ctx,rng,x,y+8,52+rng()*30,Math.floor(rng()*3))})
      }
    }
    for(const side of [-1,1]) {
      for(let i=0;i<4;i++) {
        const {x,y}=project(duelMiddle+side*(116+rng()*34),(bottom?735:115)+i*44)
        items.push({y,draw:()=>stone(ctx,rng,x,y,rng()*.78+1.2,i%2===0)})
      }
    }
    for(const i of [170,446,duelTower,duelMiddle-140,duelMiddle+140,duelWidth-duelTower,duelWidth-446,duelWidth-170]) {
      const {x,y} = project(i,bottom?704:296)
      items.push({y,draw:()=>lantern(ctx,x,y,i>duelMiddle)})
    }
    for(const bx of [545, 1170, duelWidth-1270, duelWidth-642]) {
      const y0=bottom?772:250
      for (let j=0;j<8;j++) {
        const {x,y}=project(bx+j*20,y0+rng()*29)
        items.push({y,draw:()=>{grass(ctx,rng,x,y,24+rng()*18);grass(ctx,rng,x+10,y+5,15+rng()*9)}})
      }
    }
  }
  items.sort((a,b)=>a.y-b.y)
  for (const item of items) item.draw()
  // Color variation from cloud shadows and scattered light through the canopy.
  for (let i=0;i<100;i++) {
    const p = project(rng()*duelWidth,rng()*1000)
    light(ctx,p.x,p.y,90+rng()*210,i%3?'#173d5724':'#ffef8b36')
  }
}
