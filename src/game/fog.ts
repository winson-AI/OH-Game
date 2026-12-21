import type { Battle, Point, Unit } from './types.ts'
import { type Ctx, TAU, fade, light, line, oval, poly, board } from './art.ts'
import { type Brush, recallDuration } from './map.ts'
import { sightRadius } from './vision.ts'

const {project}=board.team

// Draw the union of allied vision on a small transparent mask. A soft margin
// is purely visual; the engine decides which units and effects may be seen.
export class Fog {
  private mask=document.createElement('canvas')
  private ctx=this.mask.getContext('2d')!

  draw(target:Ctx,game:Battle,view:Point,w:number,h:number) {
    const width=Math.ceil(w/3),height=Math.ceil(h/3)
    if(this.mask.width!==width)this.mask.width=width
    if(this.mask.height!==height)this.mask.height=height
    const x=view.x-w/2,y=view.y-h/2
    const ctx=this.ctx
    ctx.setTransform(1,0,0,1,0,0)
    ctx.globalCompositeOperation='copy'
    ctx.fillStyle='#031229be'
    ctx.fillRect(0,0,width,height)
    ctx.globalCompositeOperation='destination-out'
    ctx.setTransform(width/w,0,0,height/h*.8,0,0)
    for(const u of game.units) {
      if(u.team!==game.player.team||u.hp<=0)continue
      const r=sightRadius(u)
      if(r<=0) continue
      const p=project(u.x,u.y)
      const cx=p.x-x,cy=(p.y-y)/.8
      const outer=r*1.08
      if(cx< -outer||cx>w+outer||cy< -outer||cy>h/.8+outer)continue
      const g=ctx.createRadialGradient(cx,cy,r*.83,cx,cy,outer)
      g.addColorStop(0,'#000')
      g.addColorStop(.45,'#000d')
      g.addColorStop(1,'#0000')
      ctx.fillStyle=g
      ctx.fillRect(cx-outer,cy-outer,outer*2,outer*2)
    }
    target.drawImage(this.mask,x,y,w,h)
  }
}

// The roots and leaf clusters are part of the cached terrain. The taller
// blades in the foreground sway around the feet of anyone crossing a patch.
export function reeds(ctx:Ctx,patches:Iterable<Brush>,t:number) {
  for(const b of patches) {
    const sway=7*Math.sin(2.1*t+b.y)
    for(let i=0;i<22;i++) {
      const u=-.93+i*.088
      const root=project(b.x+u*b.rx,b.y+Math.sqrt(1-u*u)*b.ry*(.56+.26*Math.sin(13*i)))
      const x=root.x,y=root.y
      const len=30+Math.sin(i*7)*9
      const dx=sway+13*Math.sin(i*15)
      poly(ctx,[x-5,y,x+dx*.34-6,y-len*.56,x+dx,y-len,x+5,y-3],i%3?'#387d54ce':'#659d47cd')
      line(ctx,[x,y-5,x+dx*.38,y-len*.58,x+dx,y-len],'#bddf69a8',1.8)
    }
  }
}

export function recallRunes(ctx:Ctx,u:Unit,t:number) {
  const f=Math.max(0,1-u.recallTime/recallDuration)
  const tint=u.team===0?'#64edff':'#ffa291'
  ctx.save()
  ctx.translate(u.x,u.y)
  oval(ctx,0,0,64,64,tint+'2e',tint,2)
  oval(ctx,0,0,53,53,undefined,'#fff7bb',1.5)
  ctx.beginPath()
  ctx.arc(0,0,70,-TAU/4,TAU*f-TAU/4)
  ctx.strokeStyle='#ffeba0'
  ctx.lineWidth=5
  ctx.stroke()
  ctx.rotate(t*1.7)
  for(let i=0;i<8;i++) {
    ctx.rotate(TAU/8)
    poly(ctx,[-6,56,0,39,6,56,0,65],tint,'#fff7b6',1.6)
  }
  ctx.restore()
}

export function recallLight(ctx:Ctx,u:Unit,t:number) {
  const f=Math.max(0,1-u.recallTime/recallDuration)
  const tint=u.team===0?'#66f5ff':'#ff958b'
  const h=190+f*132
  const beam=fade(ctx,-h,h,tint+'00',tint+'72')
  poly(ctx,[-32,0,-56,-h,56,-h,32,0],beam)
  light(ctx,0,-18,77,tint+'77')
  for(let i=0;i<13;i++) {
    const k=(t*.82+i*.17)%1
    const x=Math.cos(t*1.2+i*1.84)*(44+9*k)
    line(ctx,[x,-h*k,x,-h*k-8-i%5*3],i%2?'#fffdd7d4':tint,1.9)
  }
  for(let i=0;i<2;i++) {
    const k=(t*.91+i*.5)%1
    oval(ctx,0,-k*132,47-k*21,11-k*5,undefined,tint,1.8)
  }
}
