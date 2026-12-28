import type { Battle, Point, Unit } from './types.ts'
import { type Ctx, TAU, campColors, board, line, oval, project, poly, light } from './art.ts'
import { heroes } from './heroes.ts'
import { scenery, terrainBounds } from './terrain.ts'
import { width, height, duelWidth, duelMiddle, paths, boardPoint, campNames, towerNames, brushes, type Brush } from './map.ts'
import { brushAt, canSeePoint, inBrush } from './vision.ts'
import { Fog, recallLight, recallRunes, reeds } from './fog.ts'
import { drawUnit, type UnitSprites } from './units.ts'
import { combatText, groundEffect, particles, projectile, reticle } from './effects.ts'
import { replacesParticles } from './three/combat.ts'
import { ThreeField } from './three/field.ts'

const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
const structure=(u:Unit)=>u.kind==='tower'||u.kind==='core'
const campOf=(u:Unit)=>u.camp??(u.elite?'dragon':'blue')

// Keep the HTML HUD native-resolution. The battlefield's backing store is
// independent of CSS pixels, camera zoom and pointer hit testing.
export function sceneScale(w:number,h:number,pixelRatio:number,size:Battle['size'],light=false) {
  if(size===10 && light) return Math.min(clamp(pixelRatio||1,1,1.15),Math.sqrt(2.6e6/(w*h)))
  const large=size===10
  return Math.min(clamp(pixelRatio||1,1,large?1.5:2),Math.sqrt((large?4.5e6:9e6)/(w*h)))
}

function route(ctx:Ctx,points:Point[],t:number) {
  if(points.length<2) return
  const coords=points.flatMap(p=>[p.x,p.y])
  ctx.save()
  ctx.lineCap='round'
  ctx.lineJoin='round'
  line(ctx,coords,'#12364394',6)
  ctx.setLineDash([11,11])
  ctx.lineDashOffset=-t*48
  line(ctx,coords,'#91ffefeb',3)
  ctx.setLineDash([])
  for(let i=1;i<points.length-1;i++) oval(ctx,points[i].x,points[i].y,5,5,'#ffef94','#277676',2)
  const dest=points[points.length-1]
  const r=15+2*Math.sin(t*6)
  oval(ctx,dest.x,dest.y,r,r,'#2fc9b854','#b6fff2',2)
  oval(ctx,dest.x,dest.y,5,5,'#ffef94','#277676',2)
  ctx.restore()
}

function range(ctx:Ctx,u:Unit,game:Battle) {
  const danger=!game.spectator&&u.team===1&&game.player.hp>0&&Math.hypot(game.player.x-u.x,game.player.y-u.y)<=u.range
  const tint=danger?'#ff301a':u.team===1?'#ff684d':'#2fcdea'
  const r=u.range
  ctx.save()
  if(game.spectator) ctx.globalAlpha=u.attackAnim>0 ? 1 : .62
  else if(game.mode==='team'&&u.team===0) ctx.globalAlpha=u.kind==='core' ? .85 : .4
  ctx.translate(u.x,u.y)
  const gradient=ctx.createRadialGradient(0,0,r*.65,0,0,r)
  gradient.addColorStop(0,tint+'00')
  gradient.addColorStop(1,tint+(danger?'4c':'21'))
  // The gradient stays fully transparent to .65r. Leave one percent of the
  // radius as a guard band so antialiasing never clips the visible fade.
  const inner=r*.64
  ctx.beginPath()
  ctx.ellipse(0,0,r,r,0,0,TAU)
  ctx.moveTo(inner,0)
  ctx.ellipse(0,0,inner,inner,0,0,TAU)
  ctx.fillStyle=gradient
  ctx.fill('evenodd')
  oval(ctx,0,0,r,r,undefined,'#1a383a45',4)
  oval(ctx,0,0,r,r,undefined,tint+(game.spectator||u.team===1?'dc':'86'),2)
  if(danger) {
    ctx.setLineDash([20,9])
    ctx.lineDashOffset=-game.time*32
    oval(ctx,0,0,r-7,r-7,undefined,'#ffe793c0',2)
  }
  ctx.restore()
}

// Only the small set of fixed bar dimensions goes into the cache. Health,
// shield and label placement remain live.
const ticks=new Map<string,Path2D>()
function barTicks(w:number,h:number) {
  const key=w+'x'+h
  let path=ticks.get(key)
  if(!path) {
    let d=''
    for(let j=1;j<10;j++) d+=`M${-w/2+j*w/10} ${-h/2}v${h}`
    path=new Path2D(d)
    ticks.set(key,path)
  }
  return path
}

function nameplate(ctx:Ctx,u:Unit,scale:number,selected:'player'|'observer'|undefined,teamMode:boolean,compact:boolean,locked:boolean) {
  const hero=u.kind==='hero', building=structure(u),monster=u.kind==='monster'
  const w=hero?(compact?56:teamMode&&!selected?81:104):building?113:u.camp==='boss'?129:monster?88:37
  const h=hero?(compact?6:9):building||u.elite?10:5
  const fill=u.team===1?'#ff4c4b':selected==='player'?'#36e79d':monster?campColors[campOf(u)].gem:'#35baff'
  const hp=Math.max(0,u.hp/u.maxHp)
  ctx.save()
  ctx.scale(scale,scale)
  ctx.fillStyle='#192537'
  ctx.strokeStyle='#0c1723'
  ctx.lineWidth=2
  ctx.fillRect(-w/2,-h/2,w,h)
  ctx.strokeRect(-w/2,-h/2,w,h)
  ctx.fillStyle=fill
  ctx.fillRect(-w/2,-h/2,w*hp,h)
  ctx.fillStyle='#ffffff76'
  ctx.fillRect(-w/2,-h/2,w*hp,2)
  if(u.shield>0) {
    ctx.fillStyle='#fff7b5'
    ctx.fillRect(-w/2,-h/2,w*Math.min(1,u.shield/u.maxHp),h)
  }
  if(hero||building||monster) {
    ctx.strokeStyle='#121f364d'
    ctx.lineWidth=1
    ctx.stroke(barTicks(w,h))
    ctx.textAlign='center'
    ctx.fillStyle='#ffffff'
    ctx.lineWidth=3
    ctx.font='700 '+(compact?12:14)+'px system-ui, "Noto Sans CJK SC", Brush, sans-serif'
    if(selected&&(teamMode||selected==='observer'))ctx.fillStyle='#fff5b6'
    if(monster)ctx.fillStyle=fill
    const name=hero?(selected==='player'&&teamMode?'我 · ':'')+heroes[u.hero].name:
      monster?campNames[campOf(u)]:u.kind==='tower'?(teamMode?towerNames[u.tier??0]:'防御塔'):'水晶'
    ctx.strokeText(name,0,-11)
    ctx.fillText(name,0,-11)
    if(selected&&(teamMode||selected==='observer')) {
      line(ctx,[-w/2,6,w/2,6],'#ffda77',1.9)
    }
    if(locked) {
      ctx.save()
      ctx.translate(-w/2-3,0)
      poly(ctx,[-11,-10,0,-14,11,-10,10,3,0,13,-10,3],'#23324a','#ffdd8a',1.8)
      line(ctx,[-3,-2,-3,-5,0,-7,3,-5,3,-2],'#ffdd8a',2)
      ctx.fillStyle='#ffdd8a'
      ctx.fillRect(-5,-2,10,7)
      ctx.restore()
    }
    if(hero&&teamMode&&inBrush(u)) {
      // A leaf indicates cover. Orange signifies a recently revealed attack.
      const tint=u.revealed>0?'#ffad58':'#b9ff87'
      const x=compact?23:selected?38:32
      poly(ctx,[x-6,-12,x-5,-20,x+6,-26,x+5,-16,x,-11],tint,'#16352e',1.8)
      line(ctx,[x-7,-10,x+2,-20],'#1d5936',1.6)
    }
  }
  if(hero&&!compact) {
    oval(ctx,-w/2-4,0,10.5,10.5,'#142434','#e9c98d',1.7)
    ctx.font='900 13px system-ui,sans-serif'
    ctx.fillStyle='#ffe8ad'
    ctx.fillText(String(u.level),-w/2-4,4.6)
  }
  ctx.restore()
}

type Sprite = Point & {u:Unit}
function drawLabels(ctx:Ctx,units:Sprite[],zoom:number,game:Battle,left:number,right:number,focus?:Unit) {
  const placed:{x:number,y:number,w:number}[]=[]
  const plates:{x:number,y:number,u:Unit,compact:boolean}[]=[]
  const scale=clamp(1/zoom,.95,1.32)
  const heroes=units.filter(q=>q.u.kind==='hero')
  function crowded(x:number,y:number) {
    let count=0
    for(const q of heroes) {
      const dx=q.x-x,dy=q.y-y
      if(dx*dx+dy*dy<225*225&&++count>=4) return true
    }
    return false
  }
  // Reserve the focused hero's label first. Slide nearby plates off other faces,
  // and draw a small leader if a crowded fight requires an offset.
  // Equal-priority plates keep their order when two actors trade depth.
  const labels=units.filter(q=>q.u.hp>0).sort((a,b)=>
    Number(b.u===focus)-Number(a.u===focus)||Number(b.u.kind==='hero')-Number(a.u.kind==='hero')||a.u.id-b.u.id)
  for(const {x,y,u} of labels) {
    const hero=u.kind==='hero',monster=u.kind==='monster'
    const major=hero||monster||structure(u)
    const dy=hero?103:monster?(u.camp==='boss'?182:u.elite?121:94):structure(u)?u.tier===2?199:179:62
    const compact=hero&&u!==focus&&crowded(x,y)
    const w=(compact?31:hero||structure(u)?62:u.camp==='boss'?70:monster?48:18)*scale
    const overlaps=(px:number,py:number)=>placed.some(b=>Math.abs(px-b.x)<w+b.w&&Math.abs(py-7*scale-b.y)<scale*(major?34:19))
      ||heroes.some(q=>q.u!==u&&Math.abs(px-q.x)<28+w&&py>q.y-86&&py<q.y+23)
    if(x<left-25||x>right+25)continue
    let px=clamp(x,left+w+6,right-w-6),py=y-dy
    if((game.mode==='team'||game.spectator)&&overlaps(px,py)) {
      if(!major) continue
      let best=Infinity
      const choices=u===focus?[0,-.5,.5]:[0,1,-1,2,-2]
      for(let row=0;row<12&&row*35*scale<best;row++) {
        for(const offset of choices) {
          const tx=clamp(x+offset*(w+41),left+w+6,right-w-6),ty=y-dy-row*35*scale
          const score=Math.hypot(tx-x,ty-y+dy)
          if(score>=best||overlaps(tx,ty)) continue
          px=tx
          py=ty
          best=score
        }
      }
      line(ctx,[x,y-dy+23,px,py],u===focus?'#ffe08cbb':'#16375190',1.5)
    }
    if(major)placed.push({x:px,y:py-7*scale,w})
    plates.push({x:px,y:py,u,compact})
  }
  for(const {x,y,u,compact} of plates) {
    ctx.save()
    ctx.translate(x,y)
    const selected=u===focus?(game.spectator?'observer':'player'):undefined
    nameplate(ctx,u,scale,selected,game.mode==='team',compact,
      game.mode==='team'&&structure(u)&&!game.unlocked(u))
    ctx.restore()
  }
  return placed
}

function aura(ctx:Ctx,u:Unit,t:number) {
  if(u.recallTime>0) recallLight(ctx,u,t)
  if(u.redBuff||u.blueBuff) {
    for(const side of [-1,1]) {
      if(side===1?!u.redBuff:!u.blueBuff)continue
      const col=side===1?campColors.red:campColors.blue
      const a=t*2.4+(side===1?Math.PI:0)
      const x=Math.cos(a)*43,y=Math.sin(a)*17-14
      const trail=[]
      for(let i=6;i>=0;i--) trail.push(Math.cos(a-i*.22)*43,Math.sin(a-i*.22)*17-14)
      line(ctx,trail,col.main+'aa',4)
      light(ctx,x,y,22,col.main)
      poly(ctx,[x-6,y,x,y-9,x+6,y,x,y+9],col.gem,col.lit,2)
    }
  }
  if(u.bossBuff) {
    const col=campColors.boss
    const h=29+5*Math.sin(t*3)
    oval(ctx,0,-8,49,18,undefined,col.gem,2)
    for(const side of [-1,1]) {
      ctx.save()
      ctx.scale(side,1)
      light(ctx,45,-h,31,col.main+'ab')
      poly(ctx,[28,-9,42,-h,60,-h-9,52,-h+4,58,-h+8,46,-14],col.main+'ce',col.gem,2)
      line(ctx,[39,-15,50,-h+3],col.lit,2)
      ctx.restore()
    }
  }
  if(u.buff) {
    light(ctx,0,-8,49,'#ffae2255')
    for(let i=0;i<3;i++) {
      const a=t*3+TAU*i/3
      const x=Math.cos(a)*36,y=Math.sin(a)*15-9
      poly(ctx,[x-4,y,x,y-16,x+4,y,x,y+5],'#ffb32d','#fff198',1.5)
    }
  }
  if(u.shield>0) {
    const r=53+Math.sin(t*6)*1.5
    const bubble=ctx.createRadialGradient(0,-36,35,0,-36,r)
    bubble.addColorStop(0,'#76f9ff00')
    bubble.addColorStop(1,'#8de7ffad')
    oval(ctx,0,-36,r,r,bubble,'#bdfff7',2)
  }
  if(u.slowed>0) oval(ctx,0,-4,u.radius+4,12,'#70caff54','#abf5ff',2)
  if(u.stunned>0) {
    const y=u.kind==='hero'?-80:-46
    oval(ctx,0,y,18,6,undefined,'#ffdf74',1.5)
    for(let i=0;i<3;i++) {
      const a=t*5+TAU*i/3
      const x=Math.cos(a)*18,dy=y+Math.sin(a)*6
      poly(ctx,[x,dy-8,x+3,dy-2,x+7,dy,x+2,dy+3,x,dy+8,x-2,dy+3,x-7,dy,x-2,dy-2],'#ffed7a','#af6919',1)
    }
  }
}

function barrier(ctx:Ctx,u:Unit,t:number) {
  const tint=u.team===0?'#9adfff':'#ffb38c'
  const r=u.kind==='core'?101:u.tier===2?94:84
  const height=u.tier===2?193:174
  const b=ctx.createLinearGradient(0,-height,0,13)
  b.addColorStop(0,tint+'59')
  b.addColorStop(.32,tint+'06')
  b.addColorStop(1,tint+'23')
  ctx.beginPath()
  ctx.moveTo(-r,0)
  ctx.bezierCurveTo(-r,-height*.74,-r*.62,-height,0,-height)
  ctx.bezierCurveTo(r*.62,-height,r,-height*.74,r,0)
  ctx.quadraticCurveTo(0,52,-r,0)
  ctx.fillStyle=b
  ctx.fill()
  ctx.strokeStyle=tint+'a1'
  ctx.lineWidth=1.9
  ctx.stroke()
  for(let i=0;i<6;i++) {
    const v=(i/6+t*.19)%1
    const x=(i%2?1:-1)*r*(1-v*.51),y=-v*height*.86
    poly(ctx,[x-3,y,x,y-7,x+3,y,x,y+7],tint)
  }
}

// All motes share this one small highlight. Layer the core separately so the
// animation's alpha is preserved, without rebuilding 52 gradients per frame.
let glow:HTMLCanvasElement|undefined
function motes(ctx:Ctx,t:number,view:Point,w:number,h:number) {
  if(!glow) {
    glow=document.createElement('canvas')
    glow.width=glow.height=28
    light(glow.getContext('2d')!,14,14,14,'#ffff9588')
  }
  for(let i=0;i<65;i++) {
    const x=(i*113.73+t*9-view.x%w+w)%w+view.x-w/2
    const y=(i*313.97+Math.sin(t*.73+i)*12-view.y%h+h*2)%h+view.y-h/2
    const alpha=.5+.5*Math.sin(i*27.7+t*1.6)
    if(i%5===0) {
      ctx.globalAlpha=.76*alpha
      oval(ctx,x,y,5.8,2.1,i%2?'#ffdc67':'#eb7e2a',undefined,0,t*1.8+i)
    } else {
      ctx.globalAlpha=.9*alpha
      ctx.drawImage(glow,x-7,y-7,14,14)
      oval(ctx,x,y,1.5,1.5,'#fffab9')
    }
  }
  ctx.globalAlpha=1
}

function ripples(ctx:Ctx,t:number,team:boolean,visible:(p:Point,margin:number)=>boolean) {
  for(let i=0;i<28;i++) {
    const x=(team?width/2:duelMiddle)+Math.sin(5.2*i)*(team?135:85)
    const y=(team?paths[i%3][3].y+(i%2?237:-237):i%2===0?258:741)+Math.cos(8.7*i)*52
    if(!visible((team?board.team:board.duel).project(x,y),28)) continue
    const k=(t*.53+i*.713)%1
    ctx.globalAlpha=Math.sin(k*Math.PI)*.63
    oval(ctx,x,y,k*18+6,k*9+3,undefined,'#78efea',1.6)
    oval(ctx,x,y,2.8,1.6,'#cefffc')
  }
  ctx.globalAlpha=1
}

function rally(ctx:Ctx,p:Point,t:number) {
  const {x,y}=board.team.project(p.x,p.y)
  const pulse=(t*1.2)%1
  ctx.save()
  ctx.translate(x,y)
  oval(ctx,0,0,28,15,'#20ebc544','#90ffed',2)
  line(ctx,[0,0,0,-82],'#183640',7)
  line(ctx,[0,0,0,-82],'#fff0a7',3)
  const dy=Math.sin(t*6)*3
  poly(ctx,[2,-79,49,-76+dy,34,-60,49,-46+dy,2,-49],'#097968','#fcf1af',2)
  poly(ctx,[12,-64,18,-64,18,-71,23,-71,23,-64,30,-64,30,-59,23,-59,23,-53,18,-53,18,-59,12,-59],'#fff')
  ctx.globalAlpha=1-pulse
  oval(ctx,0,0,30+pulse*52,16+pulse*26,undefined,'#9affbd',4)
  ctx.restore()
}

const behind=new Set(['ring','line','dash','slash'])
const isActor=(p:Point):p is Unit=>'kind' in p&&'id' in p
export type ViewMode='2d'|'3d'|'close'

export class Arena {
  inTeamFight = false
  light = false
  lowResolution = false
  private readonly canvas: HTMLCanvasElement
  private overlay?:Ctx
  private lens=board.duel
  private camera = project(550,500)
  private zoom = 1
  private width = 0
  private height = 0
  private lastTime = -1
  private fog?:Fog
  private sprites?:UnitSprites
  private watching?:Unit|Point
  private cut = false
  private field?:ThreeField
  private closeUp=false
  onFallback?:()=>void

  constructor(canvas:HTMLCanvasElement) {
    this.canvas=canvas
  }

  // The first getContext fixes the canvas backing store. Wait until the 3D
  // context is known. A software GL driver can otherwise have to rasterize
  // thousands of tiny HUD paths through its emulated GPU as well.
  private get ctx() {
    return this.overlay??=this.canvas.getContext('2d',
      this.field?.software ? {willReadFrequently:true} : undefined)!
  }

  get viewMode():ViewMode {return this.field ? this.closeUp?'close':'3d' : '2d'}

  setView(mode:ViewMode) {
    this.cut=true
    this.closeUp=mode==='close'
    if(mode==='2d') this.dispose()
    else if(!this.field) {
      try {
        this.field=new ThreeField(this.canvas,()=>this.fallback())
        this.sprites=undefined
      } catch {
        this.fallback()
        return
      }
    }
    this.canvas.dataset.engine=this.field?'3d':'2d'
  }

  dispose() {
    this.field?.dispose()
    this.field=undefined
    this.sprites=undefined
  }

  private fallback() {
    this.setView('2d')
    this.onFallback?.()
  }

  // Follow live actors by reference. Freeze ordinary map clicks at the given
  // coordinates, even if the caller reuses a pointer object while dragging.
  observe(target:Unit|Point) {
    if(target!==this.watching) this.cut=true
    this.watching=isActor(target) ? target : {x:target.x,y:target.y}
  }

  viewport():Point[] {
    return [this.world(0,0),this.world(this.width,0),
      this.world(this.width,this.height),this.world(0,this.height)]
  }

  world(x:number,y:number):Point {
    return this.lens.unproject((x-this.width/2)/this.zoom+this.camera.x,(y-this.height/2)/this.zoom+this.camera.y)
  }

  screen(p:Point):Point {
    const q=this.lens.project(p.x,p.y)
    return {
      x:(q.x-this.camera.x)*this.zoom+this.width/2,
      y:(q.y-this.camera.y)*this.zoom+this.height/2,
    }
  }

  // Sprites extend above their world coordinates. Match the renderer's depth
  // order for overlapping targets, including the elevated tower crystals.
  pick(game:Battle,x:number,y:number):Unit|undefined {
    let selected:Unit|undefined
    let front=-Infinity
    for(const u of game.units) {
      if(u.hp<=0) continue
      if(game.spectator ? u.kind!=='hero' : u.team===game.player.team||!game.visible(u)) continue
      const foot=this.screen(u)
      const dx=Math.abs(foot.x-x)/this.zoom
      const dy=(foot.y-y)/this.zoom
      const height=structure(u)?u.tier===2?182:160:u.camp==='boss'?170:u.elite?112:u.kind==='hero'||u.kind==='monster'?90:50
      const extra=u.camp==='boss'?41:u.elite?21:u.tier?34:13
      if(dx>u.radius+extra||dy>height||dy< -u.radius) continue
      if(game.spectator&&u===(this.watching??game.player))return u
      if(foot.y>front) {
        selected=u
        front=foot.y
      }
    }
    return selected
  }

  private frame(game:Battle,view:Unit|Point) {
    this.lens=board[game.mode]
    const {project}=this.lens
    const {canvas}=this
    const w=canvas.clientWidth||1
    const h=canvas.clientHeight||1
    // Bound the backing store on high-density and very large displays.
    const dpr=sceneScale(w,h,window.devicePixelRatio,game.size,this.light)
    const rw=Math.round(w*dpr),rh=Math.round(h*dpr)
    const elapsed=game.time-this.lastTime
    const first=this.lastTime<0||elapsed<0||elapsed>.35||w!==this.width||h!==this.height
    this.width=w
    this.height=h
    if(canvas.width!==rw) canvas.width=rw
    if(canvas.height!==rh) canvas.height=rh
    this.lastTime=game.time
    const team=game.mode==='team'
    this.zoom=Math.max(w/1530,h/1010,Math.min(w/1220,h/730),.58)*(game.spectator ? .79 : team ? .88 : 1)
    if(this.closeUp) this.zoom*=1.8
    let target:Point
    if(game.spectator) {
      const point=team?boardPoint(view):view
      target=project(clamp(point.x,0,team?width:duelWidth),clamp(point.y,0,team?height:1000))
      // Center the sprite rather than its feet. Keep the full viewport inside
      // the rotated terrain texture when the observer pans to a map corner.
      if(isActor(view)) target.y-=38
      const bounds=terrainBounds[game.mode], dx=w/(2*this.zoom), dy=h/(2*this.zoom)
      target.x=clamp(target.x,bounds.x+dx,bounds.x+bounds.width-dx)
      target.y=clamp(target.y,bounds.y+dy,bounds.y+bounds.height-dy)
    } else {
      // Look slightly down the lane. Near either base the camera eases to a stop.
      const edge=team?250:Math.min(595,w/this.zoom*.41)
      const lead=Math.min(112,w/this.zoom*.13)
      target=project(clamp(game.player.x+lead,edge,(team?width:duelWidth)-edge),team?game.player.y:500+(game.player.y-500)*.84)
    }
    const teleport=Math.hypot(target.x-this.camera.x,target.y-this.camera.y)>850
    const k=first||teleport||this.cut?1:1-Math.exp(-elapsed*12)
    this.cut=false
    this.camera.x+=(target.x-this.camera.x)*k
    this.camera.y+=(target.y-this.camera.y)*k
    const z=dpr*this.zoom
    this.ctx.setTransform(z,0,0,z,rw/2-z*this.camera.x,rh/2-z*this.camera.y)
    this.ctx.lineCap='round'
    this.ctx.lineJoin='round'
  }

  draw(game:Battle,aim?:Point,skillSlot?:number,rallyPoint?:Point):void {
    const view=game.spectator ? this.watching??game.player : game.player
    const focus=isActor(view) ? view : undefined
    this.frame(game,view)
    const {camera}=this
    const ctx=this.ctx
    const {project,ground,yaw}=this.lens
    const w=this.width/this.zoom,h=this.height/this.zoom
    if(this.field) {
      ctx.save()
      ctx.resetTransform()
      ctx.clearRect(0,0,this.canvas.width,this.canvas.height)
      ctx.restore()
    } else scenery(ctx,game.mode)
    if(!this.light) {
      const falloff=ctx.createRadialGradient(camera.x,camera.y,Math.min(w,h)*.2,camera.x,camera.y,Math.hypot(w,h)*.5)
      falloff.addColorStop(0,'#07233700')
      falloff.addColorStop(1,'#05233356')
      ctx.fillStyle=falloff
      ctx.fillRect(camera.x-w/2,camera.y-h/2,w,h)
    }
    const team=game.mode==='team'
    const limited=team&&!game.spectator
    const onScreen=(p:Point,margin:number)=>Math.abs(p.x-camera.x)<w/2+margin&&Math.abs(p.y-camera.y)<h/2+margin
    const seen=(p:Point)=>!limited||canSeePoint(game.units,p,0)
    const known=new Set<number>()
    const sprites=game.size===10&&!this.field?(this.sprites??=new Map()):undefined
    const obscured:Unit[]=[]
    let blue=0, red=0, recentDamage=false
    const units:Sprite[]=[]
    if(!this.light&&!this.field) {
      ctx.save()
      ground(ctx)
      ripples(ctx,game.time,team,onScreen)
      ctx.restore()
    }
    for(const u of game.units) {
      const p=project(u.x,u.y)
      const shown=!limited||game.visible(u)
      if(limited&&shown) known.add(u.id)
      if(!onScreen(p,structure(u)?365:195))continue
      if(!shown) {
        if(structure(u)) {
          // Position and ruins remain public. No live attacks or health bars.
          if(this.field) {
            obscured.push({...u,attackAnim:0})
            continue
          }
          ctx.save()
          ctx.translate(p.x,p.y)
          drawUnit(ctx,{...u,attackAnim:0},0,sprites,yaw)
          ctx.restore()
        }
        continue
      }
      if(game.size===10 && u.kind==='hero' && u.hp>0 && onScreen(p,0)) {
        if(u.team===0) blue++
        else red++
        if(u.lastHeroDamageAt!==undefined && game.time-u.lastHeroDamageAt<=1) recentDamage=true
      }
      if(u.hp>0||structure(u)||(u.kind==='monster'&&seen(u))) units.push({...p,u})
    }
    this.inTeamFight=blue>=3 && red>=3 && recentDamage
    const frontBrush=new Set<Brush>()
    if(team) {
      for(const {u} of units) {
        const b=brushAt(u)
        if(b)frontBrush.add(b)
      }
      // Lightweight 3D already draws these blades in the terrain batch. Keep
      // the foreground layer for occupied brush so cover remains readable.
      if(!this.light||!this.field)
        reeds(ctx,brushes.filter(b=>!frontBrush.has(b)&&onScreen(project(b.x,b.y),b.rx+52)),game.time)
    }
    if(limited) {
      this.fog??=new Fog()
      this.fog.draw(ctx,game,camera,w,h)
    }
    units.sort((a,b)=>a.y-b.y)
    const observed=(id?:number)=>!limited||id===undefined||known.has(id)
    const effects=game.effects.filter(e=>onScreen(project(e.x,e.y),e.to?530:(e.radius??0)+220)
      &&observed(e.sourceId)&&observed(e.recipient)&&seen(e)&&(!e.to||seen(e.to)))
    ctx.save()
    ground(ctx)
    for(const {u} of units) {
      if(u.hp>0&&structure(u)) range(ctx,u,game)
      if(u.hp>0&&u.recallTime>0) recallRunes(ctx,u,game.time)
    }
    for(const e of effects) groundEffect(ctx,e)
    if(limited&&game.player.hp>0)route(ctx,game.route,game.time)
    if(!game.spectator&&skillSlot!==undefined) reticle(ctx,game.player,aim,skillSlot,game.mode,units)
    const cursor=aim&&this.screen(aim)
    const target=cursor&&this.pick(game,cursor.x,cursor.y)
    if(!this.field) for(const {u} of units) {
      if(u.hp<=0) continue
      const hover=target===u
      if(u===focus||hover) {
        const r=u.radius+13
        const color=game.spectator?'#ffdc74':hover?'#ff6636':'#53ffe1'
        oval(ctx,u.x,u.y,r,r,color+'40',color,3)
        oval(ctx,u.x,u.y,r+4,r+4,undefined,'#fff4b3',1)
      } else if(u.kind==='hero'&&(team||game.spectator)) {
        const tint=u.team===0?'#5fdcff':'#ff5a54'
        oval(ctx,u.x,u.y,32,32,tint+'32',tint,2.5)
      }
    }
    ctx.restore()
    if(rallyPoint&&!game.spectator) rally(ctx,rallyPoint,game.time)
    for(const {x,y,u} of units) {
      if(u.hp<=0&&u.kind==='monster') {
        ctx.save()
        ctx.textAlign='center'
        ctx.font='bold 18px system-ui, "Noto Sans CJK SC", Brush, sans-serif'
        ctx.strokeStyle='#182836'
        ctx.lineWidth=4
        ctx.fillStyle=campColors[campOf(u)].gem
        const text=campNames[campOf(u)]+' · '+Math.ceil(u.respawn)+' 秒'
        ctx.strokeText(text,x,y)
        ctx.fillText(text,x,y)
        ctx.restore()
        continue
      }
      if(this.field) continue
      const r=u.radius
      if(u.hp>0) {
        const size=structure(u)?1.55:1
        oval(ctx,x+r*.6*size,y+r*.26*size,r*size*1.19,r*size*.47,'#152c4155',undefined,0,.41)
      }
      oval(ctx,x+3,y+1,r*1.3,r*.52,'#10263856')
      oval(ctx,x,y,r*.97,r*.36,'#0b1f3082')
    }
    const shots=game.shots.filter(shot=>onScreen(project(shot.x,shot.y),175)&&observed(shot.sourceId)
      &&observed(shot.targetId)&&seen(shot)&&seen(shot.target))
    // Submit only known actors, shots and effects to the GPU. The input canvas
    // is now a transparent overlay for HUD, range cues, mist and combat text.
    if(this.field) {
      try {
        this.field.paint(this.canvas,{
          mode:game.mode,size:game.size,t:game.time,light:this.light,lowResolution:this.lowResolution,
          close:this.closeUp,center:camera,w,h,
          units,obscured,shots,effects,focus,hover:target,watching:game.spectator,
        })
      } catch {
        this.fallback()
        return this.draw(game,aim,skillSlot,rallyPoint)
      }
    }
    const spritesFX=this.field?effects.filter(e=>!replacesParticles(e)):effects
    for(const e of spritesFX) if(behind.has(e.kind)) particles(ctx,e,game.mode)
    // Give the followed hero priority in a crowded fight.
    if((team||game.spectator)&&focus) units.sort((a,b)=>Number(a.u===focus)-Number(b.u===focus))
    for(const {x,y,u} of units) {
      if(u.hp<=0&&u.kind==='monster') continue
      ctx.save()
      ctx.translate(x,y)
      if(structure(u)&&units.some(b=>b.u.kind==='hero'&&Math.abs(b.x-x)<76&&b.y<y&&b.y>y-165)) ctx.globalAlpha=.52
      if(team&&(game.spectator||u.team===0)&&u.kind==='hero'&&inBrush(u)&&u.revealed<=0)ctx.globalAlpha=.75
      if(!this.field) drawUnit(ctx,u,game.time,sprites,yaw)
      if(team&&structure(u)&&u.hp>0&&!game.unlocked(u))barrier(ctx,u,game.time)
      aura(ctx,u,game.time)
      ctx.restore()
    }
    if(frontBrush.size)reeds(ctx,frontBrush,game.time)
    if(!this.light) motes(ctx,game.time,camera,w,h)
    for(const e of spritesFX) if(e.kind!=='text'&&!behind.has(e.kind)) particles(ctx,e,game.mode)
    if(!this.field) for(const shot of shots) projectile(ctx,shot,game.mode)
    if((team||game.spectator)&&focus&&focus.hp>0) {
      const p=project(focus.x,focus.y)
      light(ctx,p.x,p.y-89,23,'#ffe69197')
      poly(ctx,[p.x-11,p.y-95,p.x,p.y-82,p.x+11,p.y-95,p.x,p.y-93],'#ffdf75','#684425',2)
    }
    const plates=drawLabels(ctx,units,this.zoom,game,camera.x-w/2,camera.x+w/2,focus)
    combatText(ctx,effects,units.map(p=>p.u),plates,game.mode)
  }
}
