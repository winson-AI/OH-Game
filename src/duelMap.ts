import { duelWidth } from './game/map.ts'
import type { Battle } from './game/types.ts'

// Keep the lane tilted like the arena. Both minimaps leave their world-to-map
// transform active for the observer's viewport, focus ring and pointer input.
export function drawDuelMap(ctx:CanvasRenderingContext2D, game:Battle) {
  const w=ctx.canvas.width,h=ctx.canvas.height
  ctx.resetTransform()
  ctx.clearRect(0,0,w,h)
  ctx.lineWidth=36
  ctx.strokeStyle='#1e637b9e'
  ctx.beginPath()
  ctx.moveTo(w/2-38,0)
  ctx.lineTo(w/2+38,h)
  ctx.stroke()
  ctx.setTransform(w/duelWidth,-h*.45/duelWidth,0,h*.00075,0,h*.35)
  ctx.lineWidth=340
  ctx.strokeStyle='#73988782'
  ctx.beginPath()
  ctx.moveTo(0,500)
  ctx.lineTo(duelWidth,500)
  ctx.stroke()
  const transform=ctx.getTransform()
  ctx.resetTransform()
  for(const hero of [false,true]) for(const u of game.units) {
    if(u.hp<=0 || (u.kind==='hero')!==hero) continue
    const p=transform.transformPoint(u)
    ctx.save()
    ctx.translate(p.x,p.y)
    ctx.fillStyle=u.team===1?'#ff6c65':hero&&!game.spectator?'#47ffc0':'#52ceff'
    ctx.strokeStyle=hero?'white':'#071723'
    ctx.lineWidth=hero?3:1.5
    ctx.beginPath()
    if(u.kind==='tower'||u.kind==='core') {
      const r=u.kind==='tower'?8:12
      if(u.kind==='core') ctx.rotate(Math.PI/4)
      ctx.rect(-r,-r,r*2,r*2)
    } else ctx.arc(0,0,hero?11:5,0,Math.PI*2)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  ctx.setTransform(transform)
}
