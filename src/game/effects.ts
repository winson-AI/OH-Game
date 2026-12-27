import type { Effect, Point, Shot, Unit } from './types.ts'
import { type Ctx, TAU, palette, factions, light, oval, poly, line, board } from './art.ts'
import { heroes, skillWidths } from './heroes.ts'
import { type Mode, boardPoint } from './map.ts'
import { summoners } from './summoners.ts'
import { clipMove } from './navigation.ts'

function summonAim(ctx:Ctx,u:Unit,aim:Point|undefined,visible:{u:Unit}[]) {
  const spell=summoners[u.summoner]
  if(!spell)return
  const r=spell.range
  const tint=u.summonerCd>0?'#ff875b':['#7ffff5','#7dffad','#ffd966','#afcfff'][u.summoner]
  ctx.save()
  if(r)oval(ctx,u.x,u.y,r,r,tint+'21',tint,2.5)
  if(u.summoner===0) {
    const dx=aim?aim.x-u.x:0,dy=aim?aim.y-u.y:0
    const d=Math.hypot(dx,dy)
    const dir=d>.1?Math.atan2(dy,dx):u.facing
    const length=d>.1?Math.min(r,d):r
    const p=clipMove(u,{x:u.x+length*Math.cos(dir),y:u.y+length*Math.sin(dir)},u.radius)
    line(ctx,[u.x,u.y,p.x,p.y],tint+'47',49)
    line(ctx,[u.x,u.y,p.x,p.y],tint,3)
    oval(ctx,p.x,p.y,u.radius,u.radius,tint+'61',tint,3.5)
    ctx.translate(p.x,p.y)
    ctx.rotate(dir)
    poly(ctx,[-7,-15,13,0,-7,15,-2,0],tint)
  } else if(u.summoner===1) {
    for(const {u:b} of visible) {
      if(b.team!==u.team||b.kind!=='hero'||b.hp<=0||Math.hypot(b.x-u.x,b.y-u.y)>r)continue
      oval(ctx,b.x,b.y,46,46,tint+'4d',tint,3)
      line(ctx,[b.x-10,b.y+55,b.x+10,b.y+55],tint,6)
      line(ctx,[b.x,b.y+45,b.x,b.y+65],tint,6)
    }
  } else if(u.summoner===2) {
    const focus=aim??u
    let best=Infinity, target:Unit|undefined
    for(const {u:b} of visible) {
      if(b.kind!=='monster'||b.hp<=0||Math.hypot(b.x-u.x,b.y-u.y)>r) continue
      const d=Math.hypot(b.x-focus.x,b.y-focus.y)
      if(d<best){ best=d; target=b }
    }
    if(target) {
      line(ctx,[u.x,u.y,target.x,target.y],tint,3)
      ctx.translate(target.x,target.y)
      const radius=target.radius+27
      oval(ctx,0,0,radius,radius,tint+'4d',tint,3.5)
      for(let i=0;i<4;i++) {
        ctx.rotate(TAU/4)
        poly(ctx,[-11,radius+18,0,radius-2,11,radius+18],tint)
      }
    }
  } else {
    ctx.translate(u.x,u.y)
    oval(ctx,0,0,62,62,tint+'50',tint,3)
    for(const side of [-1,1]) {
      const x=side*61
      poly(ctx,[x-12,-8,x,-13,x+12,-8,x+10,6,x,17,x-10,6],tint,'#eefbff',2)
    }
  }
  ctx.restore()
}

export function reticle(ctx: Ctx,u:Unit,aim:Point|undefined,slot:number,mode:Mode,visible:{u:Unit}[]=[]) {
  if(u.hp<=0)return
  if(slot===3) {
    if(mode==='team')summonAim(ctx,u,aim,visible)
    return
  }
  const skill=heroes[u.hero].skills[slot]
  if (!skill) return
  ctx.save()
  ctx.translate(u.x,u.y)
  const dx=aim?aim.x-u.x:0,dy=aim?aim.y-u.y:0
  const dir=Math.hypot(dx,dy)>.1?Math.atan2(dy,dx):u.facing
  ctx.rotate(dir)
  const r=skill.range||58
  const tint=u.cds[slot]>0?'#ff875b':'#76fbff'
  oval(ctx,0,0,r,r,tint+'16',tint,2)
  const length=aim?Math.min(r,Math.hypot(dx,dy)):r
  const end=(d:number)=>{
    const x=u.x+Math.cos(dir)*d,y=u.y+Math.sin(dir)*d
    const p=mode==='team'?boardPoint({x,y}):{x:Math.max(100,Math.min(2900,x)),y:Math.max(170,Math.min(830,y))}
    return {x:p.x-u.x,y:p.y-u.y}
  }
  if(skill.kind==='target') {
    const p=end(length)
    ctx.rotate(-dir)
    const radius=u.hero===9?(slot===1?145:180):u.hero===1||u.hero===6?175:slot===1?123:164
    oval(ctx,p.x,p.y,radius,radius,tint+'50',tint,3)
    oval(ctx,p.x,p.y,6,6,tint)
  } else if(skill.kind==='line') {
    const w=skillWidths[u.hero]
    for (const a of u.hero===1?[-.22,0,.22]:[0]) {
      ctx.save()
      ctx.rotate(a)
      poly(ctx,[0,-w,r-w,-w,r,0,r-w,w,0,w],tint+'50',tint,2)
      ctx.restore()
    }
  } else if(skill.kind==='dash') {
    const p=end(u.hero===1||u.hero===7?-r:length)
    if(mode==='team') {
      const stop=clipMove(u,{x:u.x+p.x,y:u.y+p.y},u.radius)
      p.x=stop.x-u.x
      p.y=stop.y-u.y
    }
    ctx.rotate(-dir)
    ctx.rotate(Math.atan2(p.y,p.x))
    const d=Math.hypot(p.x,p.y)
    line(ctx,[0,0,d,0],tint+'59',84)
    poly(ctx,[d-25,-24,d+4,0,d-25,24,d-14,0],tint)
    if(u.hero===3) oval(ctx,d,0,162,162,tint+'35',tint,2)
    if(u.hero===8) oval(ctx,d,0,125,125,tint+'35',tint,2)
  } else {
    oval(ctx,0,0,r-5,r-5,tint+'44',tint,2)
  }
  ctx.restore()
}

export function groundEffect(ctx:Ctx,e:Effect) {
  const p=e.age/e.duration, a=1-p, r=e.radius||24
  const col=e.hero<0?factions[e.team]:palette[e.hero]
  ctx.save()
  ctx.translate(e.x,e.y)
  if(e.kind==='zone' || e.kind==='warn') {
    const warn=e.kind==='warn'
    const tint=e.team===1?'#ff413f':col.main
    const pulse=warn?p:(e.age*2)%1
    oval(ctx,0,0,r,r,tint+'48',tint,3)
    oval(ctx,0,0,r*pulse,r*pulse,tint+'60',col.lit,2)
    ctx.rotate(e.age*1.1)
    for(let i=0;i<12;i++) {
      ctx.rotate(TAU/12)
      poly(ctx,[-6,r-2,0,r-22,6,r-2],col.lit)
    }
  } else if(e.kind==='move'||e.kind==='target') {
    const tint=e.kind==='move'?'#9bfff2':'#ff5538'
    ctx.globalAlpha=a
    oval(ctx,0,0,r*a,r*a,tint+'30',tint,3)
    ctx.rotate(p*1.4)
    for(let i=0;i<4;i++) {
      ctx.rotate(TAU/4)
      poly(ctx,[-5,r*a+14,0,r*a+4,5,r*a+14],tint,col.dark,1.5)
    }
  } else if(e.kind==='ring') {
    ctx.globalAlpha=a
    const d = r*(1-a*a*a)
    oval(ctx,0,0,r,r,col.main+'42',col.main,2)
    oval(ctx,0,0,d,d,col.lit+'33',col.lit,5)
    ctx.rotate(p*1.8)
    for(let i=0;i<8;i++) {
      ctx.rotate(TAU/8)
      poly(ctx,[0,d-2,d*.5,d*.74,d*.08,d-12,-d*.35,d*.85],col.lit)
    }
  }
  ctx.restore()
}

function slash(ctx:Ctx,dir:number,r:number,color:string) {
  ctx.save()
  ctx.rotate(dir)
  ctx.beginPath()
  ctx.arc(0,0,r,-1.3,1.12)
  ctx.quadraticCurveTo(r*1.34,-r*.17,r*.26,-r*.96)
  ctx.closePath()
  ctx.fillStyle=color
  ctx.fill()
  ctx.restore()
}

export function particles(ctx:Ctx,e:Effect,mode:Mode) {
  const {project,yaw}=board[mode]
  const p=e.age/e.duration,a=1-p,r=e.radius||24
  const col=e.hero<0?factions[e.team]:palette[e.hero]
  const origin=project(e.x,e.y)
  ctx.save()
  ctx.translate(origin.x,origin.y)
  ctx.globalAlpha=Math.min(1,a*1.6)
  switch (e.kind) {
    case 'line':
    case 'dash': {
      if (!e.to) break
      const end=project(e.to.x,e.to.y)
      const dx=end.x-origin.x,dy=end.y-origin.y
      ctx.translate(0,-31)
      ctx.rotate(Math.atan2(dy,dx))
      const len=Math.hypot(dx,dy)
      const w=r*.76*a
      if(e.kind==='line'&&e.recipient!==undefined) {
        // The monster strike locks on to one camp instead of piercing a line.
        line(ctx,[0,0,len,0],'#fab52876',w*1.3)
        line(ctx,[0,0,len,0],'#fff4a3',4)
        ctx.translate(len,0)
        ctx.rotate(-Math.atan2(dy,dx))
        light(ctx,0,0,76,'#ffe160')
        poly(ctx,[-7,-103,16,-103,3,-58,20,-58,-9,19,-2,-43,-19,-43],'#ffd252','#fff8be',3)
        break
      }
      line(ctx,[0,0,len,0],col.main+'47',w*2.3)
      if(e.hero===8&&e.kind==='line') {
        const x=len*Math.min(p*2,1)
        for(let i=0;i<9;i++) {
          const y=w*Math.sin(i*8+p*3)
          line(ctx,[x,y,Math.max(0,x-134+i*13),y*.57],i%2?col.lit:col.main,2+i%4)
        }
        ctx.translate(x,0)
        light(ctx,0,0,r*1.45,col.main)
        ctx.rotate(11*p)
        for(let i=0;i<2;i++) {
          ctx.rotate(Math.PI)
          poly(ctx,[-17,0,-37,-29,-15,-42,12,-45,38,-34,16,0],col.main,col.lit,3)
          poly(ctx,[-37,-29,-15,-42,12,-45,38,-34,9,-36,-12,-35],col.lit)
        }
        oval(ctx,0,0,11,11,col.dark,col.lit,4)
        break
      }
      if(e.hero===9&&e.kind==='line') {
        for(let i=0;i<3;i++) {
          const x=len*Math.min(1,Math.max(0,p*2.3-i*.14))
          const y=w*Math.sin(p*8+i*TAU/3)
          const path=[]
          for(let j=6;j>=0;j--) path.push(Math.max(0,x-j*18),w*Math.sin(p*8+i*TAU/3-j*.42))
          line(ctx,path,col.main,8)
          line(ctx,path,col.lit,2)
          light(ctx,x,y,37,col.main)
          oval(ctx,x,y,12,8,col.lit,'#fff',1.5)
        }
        break
      }
      if(e.hero===6) {
        const path=[0,0]
        for(let i=1;i<12;i++) path.push(len*i/12,w*Math.sin(i*17+Math.floor(p*9))*.81)
        path.push(len,0)
        line(ctx,path,col.main,13)
        line(ctx,path,col.lit,4)
        light(ctx,len,0,47,col.lit)
        break
      }
      if(e.hero===5) {
        for(let i=0;i<16;i++) {
          const x=(p+i*.09)%1*len,y=w*Math.sin(i*3.7)
          oval(ctx,x,y,19,5,col.main,col.lit,1.8,Math.sin(i*4+p)*.66)
        }
        break
      }
      if(e.hero===7) {
        line(ctx,[0,0,len,0],col.main,7)
        ctx.translate(len*Math.min(p*2.7,1)-25,0)
        slash(ctx,0,r,col.lit)
        light(ctx,30,0,66,col.main+'bb')
        break
      }
      poly(ctx,[0,0,len*.8,-w*.55,len+w,0,len*.74,w*.55],col.main)
      poly(ctx,[0,0,len*.8,-w*.26,len+w,0,len*.74,w*.26],col.lit)
      for(let i=0;i<9;i++) {
        const x=(p+i*.119)%1*len,y=Math.sin(i*7)*w
        line(ctx,[x,y,x-42,y],col.lit,1+i%3)
      }
      if (e.kind==='line') {
        ctx.translate(len*Math.min(1,p*2.6),0)
        light(ctx,0,0,r*1.9,col.main+'ee')
        poly(ctx,[-r*.77,-r,r*.57,0,-r*.77,r,-r*.28,0],col.lit,'#fff',2)
      }
      break
    }
    case 'slash': {
      ctx.translate(0,-26)
      ctx.scale(1,.74)
      const angle=(e.angle??0)-yaw+p*.92-.65
      slash(ctx,angle,r,col.main)
      slash(ctx,angle+.09,r*.95,col.lit)
      break
    }
    case 'ring': {
      if(e.hero===8) {
        ctx.translate(0,-14)
        ctx.scale(1,.78)
        ctx.rotate(p*4)
        for(let i=0;i<3;i++) {
          ctx.rotate(TAU/3)
          slash(ctx,0,r*.98,col.main)
          slash(ctx,.12,r*.92,col.lit)
          for(let j=0;j<5;j++) {
            const x=r*(.76+Math.sin(j*11+p)*.19)
            const y=r*(j*.14-.26)
            poly(ctx,[x,y,x-9,y-23,x+9,y-8,x+9,y+17],j%2?col.lit:col.main)
          }
        }
      } else if(e.hero===9) {
        const d=r*(1-a*a)
        for(let i=0;i<16;i++) {
          const angle=i*TAU/16+p
          const x=d*Math.cos(angle),y=d*.79*Math.sin(angle)
          const h=(38+Math.cos(i*9)*13)*Math.sin(p*Math.PI)
          oval(ctx,x,y-h/2,10,h/2,col.main+'b0',col.lit,1.6,.55*Math.cos(angle))
          oval(ctx,x+h*.13,y-h*1.36,4,6,col.lit)
        }
      } else if(e.hero===5) {
        ctx.scale(1,.79)
        for(let i=0;i<10;i++) {
          ctx.rotate(TAU/10)
          const d=r*(.3+.68*Math.sin(p*Math.PI))
          if(r<300) {
            poly(ctx,[0,0,-24,d*.42,0,d,24,d*.42],col.main+'6b',col.lit,2)
          } else {
            poly(ctx,[-14,d,0,d-28,14,d],col.main,'#ffeb90',2)
            oval(ctx,0,d+4,4,4,'#ffeb90')
          }
        }
      } else if(e.hero===2||e.hero===3) {
        for(let i=0;i<12;i++) {
          const ang=i*TAU/12
          const x=Math.cos(ang)*r*.69,y=Math.sin(ang)*r*.52
          const h=(64+Math.cos(i*9)*22)*Math.sin(p*Math.PI)
          poly(ctx,[x-12,y,x+Math.cos(ang)*23,y-h,x+12,y],col.main,col.lit,2)
          poly(ctx,[x-12,y,x+Math.cos(ang)*23,y-h,x,y+6],col.lit)
        }
      } else {
        ctx.translate(0,-21)
        ctx.scale(1,.78)
        for(let i=0;i<3;i++) slash(ctx,p*4.3+TAU*i/3,r*(.76+p*.25),col.lit)
      }
      break
    }
    case 'warn':
      if(e.hero===9) {
        for(let i=0;i<7;i++) {
          const angle=TAU*i/7+p*3.4
          const x=Math.cos(angle)*a*r*.92,y=Math.sin(angle)*a*r*.72
          const height=90*Math.sin(p*Math.PI)
          line(ctx,[x,y,x*.75,y-height*.5,x*1.2,y-height],col.main+'90',16)
          light(ctx,x*1.2,y-height,31,col.main)
          oval(ctx,x*1.2,y-height,8,12,col.lit)
        }
        break
      }
      ctx.translate(0,-(1-p)*300)
      light(ctx,0,0,75,col.main)
      if(e.hero===7) {
        oval(ctx,0,0,40,40,col.main+'59',col.lit,2.4)
        slash(ctx,p*6,42,col.lit)
        break
      }
      poly(ctx,[-22,-65,0,-106,23,-65,0,0],col.main,col.lit,2)
      poly(ctx,[-22,-65,0,-106,0,0],col.lit)
      break
    case 'zone':
      if(e.hero===6) {
        const flash=Math.floor(e.age*8)
        for(let i=0;i<3;i++) {
          const x=Math.cos(i*19+flash)*r*.65,y=Math.sin(i*11+flash)*r*.57
          const bolt=[x,y,x+18,y-48,x-4,y-42,x+23,y-107]
          line(ctx,bolt,col.main,9)
          line(ctx,bolt,col.lit,3.5)
          light(ctx,x,y,33,col.lit)
        }
        break
      }
      for(let i=0;i<20;i++) {
        const x=Math.cos(i*8)*r*.74,y=Math.sin(i*11)*r*.43
        const h=1-((e.age*1.8+i*.087)%1)
        line(ctx,[x+70*h,y-200*h,x+70*h+19,y-200*h-53],col.main,4)
        line(ctx,[x+70*h,y-200*h,x+70*h+8,y-200*h-24],col.lit,2)
      }
      break
    case 'hit':
    case 'death':
    case 'shield':
    case 'heal': {
      const heal=e.kind==='heal'
      const death=e.kind==='death'
      const tint=heal?'#6aff96':col.lit
      ctx.translate(0,-r)
      light(ctx,0,0,r*1.6,tint+'ae')
      for(let i=0;i<10;i++) {
        const angle=i*TAU/10
        const x=Math.cos(angle)*r*(.4+p*1.3)
        const y=Math.sin(angle)*r*(.4+p*1.3)-(heal||death?68*p:0)
        if (heal) {
          line(ctx,[x,y-4,x,y+4],tint,2)
          line(ctx,[x-4,y,x+4,y],tint,2)
        } else {
          line(ctx,[x,y,x*.7,y*.7],tint,death?5:2.5)
        }
      }
      break
    }
  }
  ctx.restore()
}

// Coalesce simultaneous combat ticks on the same target. Reserve space above
// the health bars, then stack labels if two players are standing close together.
export function combatText(ctx:Ctx,effects:Effect[],units:Unit[],taken:{x:number,y:number,w:number}[],mode:Mode) {
  const {project}=board[mode]
  const groups=new Map<string,{event:Effect,label:string}>()
  for(const e of effects) {
    if(e.kind!=='text'||!e.text) continue
    const key=e.recipient+'-'+Math.round(e.age*12)+'-'+e.text.replace(/\d+/g,'')
    const item=groups.get(key)
    if(item) {
      const amount=Number(e.text.match(/\d+/)?.[0])
      item.label=item.label.replace(/\d+/,n=>String(Number(n)+amount))
    } else groups.set(key,{event:e,label:e.text})
  }
  if(!groups.size) return
  const faces=units.filter(u=>u.kind==='hero'&&u.hp>0).map(u=>project(u.x,u.y))
  ctx.save()
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.strokeStyle='#21192b'
  ctx.lineWidth=3.5
  for(const {event:e,label} of groups.values()) {
    const p=e.age/e.duration
    const unit=units.find(u=>u.id===e.recipient)
    const pos=project(e.x,e.y)
    const important=unit?.kind==='hero'||unit?.kind==='tower'||unit?.kind==='core'
    if(groups.size>8&&!important)continue
    const numeric=/^\d/.test(label)
    const size=(important&&numeric&&Number(label)>=135?25:important?18:16)+Math.sin(p*Math.PI)*2
    // Keep the pulse but let the browser reuse a small set of glyph sizes.
    ctx.font='900 '+(Math.round(size*2)/2)+'px system-ui, "Noto Sans CJK SC", Brush, sans-serif'
    const w=ctx.measureText(label).width/2+4
    const sign=e.team===0?1:-1
    let x=pos.x+sign*(12+p*30)
    let y=pos.y-(important?139:64)-p*47
    if(unit?.kind==='tower'||unit?.kind==='core') {
      x-=sign*109
      y+=23
    }
    while(taken.some(b=>Math.abs(x-b.x)<b.w+w&&Math.abs(y-b.y)<24)
      ||faces.some(q=>Math.abs(x-q.x)<32+w&&y>q.y-87&&y<q.y+5)) y-=24
    taken.push({x,y,w})
    ctx.globalAlpha=Math.min(1,(1-p)*3)
    ctx.fillStyle=label.startsWith('♥')?'#89ff89':!numeric?'#ffd65c':e.team===0?'#ffefb5':'#ff9382'
    ctx.strokeText(label,x,y)
    ctx.fillText(label,x,y)
  }
  ctx.restore()
}

export function projectile(ctx: Ctx,shot:Shot,mode:Mode) {
  const {project}=board[mode]
  const {x,y}=project(shot.x,shot.y)
  const dest=project(shot.target.x,shot.target.y)
  const col=shot.hero<0?factions[shot.team]:palette[shot.hero]
  const big=shot.kind==='tower'||shot.kind==='core'
  const radius=big?10:6
  const h=big?Math.min(87,Math.hypot(dest.x-x,dest.y-y)*.29):0
  ctx.save()
  ctx.translate(x,y-h-29)
  ctx.rotate(Math.atan2(dest.y-y+h,dest.x-x))
  poly(ctx,[0,-radius,-radius*6,0,0,radius],col.main)
  line(ctx,[0,0,-radius*3,0],col.lit,radius*.7)
  light(ctx,0,0,radius*3,col.main)
  oval(ctx,0,0,radius,radius*.7,col.lit)
  oval(ctx,2,0,radius*.6,radius*.42,'#fff')
  ctx.restore()
}
