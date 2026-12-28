import { bases, brushes, camps, coastRadius, height, obstacles, paths, teamBounds, width, type Role } from './map.ts'
import type { Point } from './types.ts'

type Ctx=CanvasRenderingContext2D
const cx=width/2, cy=height/2, span=(coastRadius+100)*2
const gold='#ffd078'

// X points northeast and Y southeast. Leave this transform on the canvas
// for click-to-move, free camera navigation and the observer viewport.
function world(ctx:Ctx) {
  const sx=ctx.canvas.width/span, sy=ctx.canvas.height/span
  ctx.setTransform(sx,-sy,sx,sy,ctx.canvas.width/2-(cx+cy)*sx,ctx.canvas.height/2+(cx-cy)*sy)
}

export function coastline(ctx:Ctx) {
  const {left,right,top,bottom}=teamBounds
  const dx=coastRadius-(cy-top), dy=coastRadius-(cx-left)
  ctx.beginPath()
  ctx.moveTo(cx-dx,top)
  ctx.lineTo(cx+dx,top)
  ctx.lineTo(right,cy-dy)
  ctx.lineTo(right,cy+dy)
  ctx.lineTo(cx+dx,bottom)
  ctx.lineTo(cx-dx,bottom)
  ctx.lineTo(left,cy+dy)
  ctx.lineTo(left,cy-dy)
  ctx.closePath()
}

function stroke(ctx:Ctx,color:string,thickness:number) {
  ctx.lineWidth=thickness
  ctx.strokeStyle=color
  ctx.stroke()
}

function disc(ctx:Ctx,p:Point,r:number,fill:string) {
  ctx.beginPath()
  ctx.arc(p.x,p.y,r,0,Math.PI*2)
  ctx.fillStyle=fill
  ctx.fill()
}

function terrain(ctx:Ctx,role?:Role) {
  const highlight=!role||role==='jungle'?-1:role==='top'?0:role==='mid'?1:2
  ctx.save()
  ctx.fillStyle='#081d2d'
  ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height)
  world(ctx)
  ctx.lineJoin=ctx.lineCap='round'
  coastline(ctx)
  stroke(ctx,'#286276',67)
  stroke(ctx,'#7eafa6',24)
  ctx.clip()
  const land=ctx.createLinearGradient(0,0,width,0)
  land.addColorStop(0,'#1d5470')
  land.addColorStop(.32,'#235b51')
  land.addColorStop(.68,'#285444')
  land.addColorStop(1,'#763e47')
  ctx.fillStyle=land
  ctx.fillRect(0,0,width,height)

  // Group tree crowns around wall edges, leaving the passable gaps legible.
  for(const wall of obstacles) {
    const x=wall.x+wall.w/2, y=wall.y+wall.h/2
    for(let i=0;i<8;i++) {
      const a=i*2.4
      const p={x:x+Math.cos(a)*(wall.w/2+38),y:y+Math.sin(a)*(wall.h/2+38)}
      disc(ctx,p,72,'#153d3c')
      disc(ctx,{x:p.x+12,y:p.y-15},58,i%3?'#296956':'#3b7856')
    }
  }
  ctx.beginPath()
  ctx.moveTo(cx,0)
  ctx.bezierCurveTo(cx+95,cy*.5,cx-95,cy*.5,cx,cy)
  ctx.bezierCurveTo(cx+95,cy*1.5,cx-95,cy*1.5,cx,height)
  stroke(ctx,'#55a799',407)
  stroke(ctx,'#247690',354)
  stroke(ctx,'#186382',186)
  for(const camp of camps) {
    const color=camp.camp==='dragon'?'#faba57':'#dc9cf5'
    if(camp.elite) {
      disc(ctx,camp,184,'#142e42')
      const a=camp.y<cy?0:Math.PI
      ctx.beginPath()
      ctx.arc(camp.x,camp.y,177,a+.66,a+Math.PI*2-.66)
      stroke(ctx,color,28)
    } else if(role==='jungle'&&camp.x<cx) {
      disc(ctx,camp,158,'#593b24')
      stroke(ctx,gold,24)
    }
  }
  for(const b of brushes) {
    ctx.beginPath()
    ctx.ellipse(b.x,b.y,b.rx,b.ry,0,0,Math.PI*2)
    ctx.fillStyle='#44875c'
    ctx.fill()
    stroke(ctx,'#72ab75',12)
  }
  for(const o of obstacles) {
    ctx.fillStyle='#122e33'
    ctx.beginPath()
    for(const p of o.outline) ctx.lineTo(p.x,p.y)
    ctx.closePath()
    ctx.fill()
    ctx.strokeStyle='#96b7a3'
    ctx.lineWidth=13
    ctx.stroke()
  }
  for(const [i,path] of paths.entries()) {
    const active=highlight===i
    ctx.beginPath()
    for(const p of path) ctx.lineTo(p.x,p.y)
    stroke(ctx,'#102e36',active?214:174)
    stroke(ctx,active?gold:'#8aa69e',active?161:125)
    stroke(ctx,active?'#f5a943':'#5b817c',active?94:78)
    if(active) {
      ctx.save()
      ctx.translate(path[3].x,path[3].y)
      ctx.beginPath()
      ctx.moveTo(-56,-60)
      ctx.lineTo(34,0)
      ctx.lineTo(-56,60)
      stroke(ctx,'#fff8cd',32)
      ctx.restore()
    }
  }
  for(const [team,p] of bases.entries()) {
    disc(ctx,p,230,team?'#6d353f':'#144b72')
    stroke(ctx,team?'#fc8f77':'#70cdfe',22)
  }
  ctx.restore()

  if(role) {
    // Place captions in the corners above the shoreline and over the bridge.
    ctx.save()
    const s=ctx.canvas.width
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.lineJoin='round'
    ctx.font='bold '+Math.round(s*.049)+'px system-ui, "Noto Sans CJK SC", Brush, sans-serif'
    ctx.strokeStyle='#081d2d'
    ctx.lineWidth=s*.018
    for(const [i,name] of ['对抗路','中路','发育路'].entries()) {
      const x=[.125,.5,.875][i]*s,y=[.085,.5,.915][i]*s
      ctx.fillStyle=i===highlight?'#ffe598':'#d0e6dc'
      ctx.strokeText(name,x,y)
      ctx.fillText(name,x,y)
    }
    ctx.restore()
  }
}

// Only invariant cartography is cached. Unit positions, objective states
// and vision are painted after this layer for each individual match.
let chart:HTMLCanvasElement|undefined
export function drawOverview(ctx:Ctx,role?:Role) {
  const {width:w,height:h}=ctx.canvas
  ctx.setTransform(1,0,0,1,0,0)
  ctx.clearRect(0,0,w,h)
  if(role) terrain(ctx,role)
  else {
    if(!chart||chart.width!==w||chart.height!==h) {
      chart=document.createElement('canvas')
      chart.width=w
      chart.height=h
      terrain(chart.getContext('2d')!)
    }
    ctx.drawImage(chart,0,0)
  }
  world(ctx)
}
