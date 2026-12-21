import type { Unit } from './types.ts'
import { type Ctx, TAU, palette, factions, campColors, light, oval, poly, line, fade } from './art.ts'

const ink = '#172539'
const gold = '#eab865'
const goldLight = '#fff0a6'
const details = new Map<string, Path2D>()

// One battle owns a bounded set of static layers. Cache by artwork, never by
// unit or frame. Moving limbs, weapons and spell effects remain live vectors.
export type UnitSprites = Map<string, HTMLCanvasElement>
function layer(ctx:Ctx, sprites:UnitSprites|undefined, key:string,
               x:number, y:number, w:number, h:number, paint:(target:Ctx)=>void) {
  if (!sprites || ctx.globalAlpha<1) return paint(ctx)
  let canvas=sprites.get(key)
  if (!canvas) {
    canvas=document.createElement('canvas')
    canvas.width=w*2
    canvas.height=h*2
    const target=canvas.getContext('2d')!
    target.setTransform(2,0,0,2,-x*2,-y*2)
    target.lineJoin=target.lineCap='round'
    paint(target)
    sprites.set(key,canvas)
  }
  ctx.drawImage(canvas,x,y,w,h)
}

function part(ctx: Ctx, d: string, fill: string | CanvasGradient, border = ink, width = 2) {
  let p = details.get(d)
  if (!p) {
    p = new Path2D(d)
    details.set(d,p)
  }
  ctx.fillStyle=fill
  ctx.fill(p)
  if (border) {
    ctx.lineWidth=width
    ctx.strokeStyle=border
    ctx.stroke(p)
  }
}

function crystal(ctx: Ctx, x:number, y:number, w:number, h:number, side:number, spin = 0) {
  const f = factions[side]
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(w,h)
  const tip = Math.sin(spin)*.44
  poly(ctx,[0,-1,1,-.16,0,1,-1,-.16],f.main)
  poly(ctx,[-1,-.16,0,-1,tip,-.28],f.pale)
  poly(ctx,[0,-1,1,-.16,tip,-.28],f.lit)
  poly(ctx,[1,-.16,0,1,tip,-.28],f.dark)
  poly(ctx,[-1,-.16,0,1,tip,-.28],f.main)
  poly(ctx,[tip-.16,-.28,tip,-.51,tip+.16,-.28,0,.82],f.lit)
  ctx.restore()
  line(ctx,[x-w,y-h*.16,x,y-h,x+w,y-h*.16,x,y+h,x-w,y-h*.16],f.pale,1.5)
}

// A layered, octagonal stone dais, shared by both structures.
function dais(ctx: Ctx, r:number, side:number) {
  const f=factions[side]
  ctx.save()
  ctx.scale(r/60,r/60)
  for(let j=0;j<3;j++) {
    ctx.save()
    ctx.translate(0,-j*10)
    ctx.scale(1-j*.086,1-j*.086)
    poly(ctx,[-60,-6,-28,-22,28,-22,60,-6,60,6,29,23,-29,23,-60,6], '#344758',ink,2)
    poly(ctx,[-60,-6,-27,9,-27,22,-60,6], '#687481')
    poly(ctx,[-60,-6,-28,-22,28,-22,60,-6,29,11,-29,11],j===2?f.dark:'#90988d', '#c4c19f',2)
    line(ctx,[-59,-1,-28,15,29,15,59,-1], j===1?f.main:gold,2)
    ctx.restore()
  }
  poly(ctx,[-12,-3,0,-12,12,-3,0,13], f.main,gold,2)
  poly(ctx,[-5,-3,0,-8,5,-3,0,7], f.pale)
  ctx.restore()
}

function core(ctx: Ctx,u:Unit,t:number) {
  const f=factions[u.team]
  dais(ctx,92,u.team)
  if(u.hp<=0) return
  light(ctx,0,-57,117,f.main+'99')
  for(let side=-1;side<=1;side+=2) {
    ctx.save()
    ctx.scale(side,1)
    poly(ctx,[18,-40,46,-88,45,-124,74,-99,61,-56,37,-33], '#3b5566',ink,3)
    poly(ctx,[18,-40,45,-91,45,-124,55,-98,52,-64], '#fff2b2')
    poly(ctx,[44,-42,70,-101,74,-99,61,-56],gold)
    poly(ctx,[57,-71,61,-96,66,-94], f.lit)
    ctx.restore()
  }
  oval(ctx,0,-90,53,64,undefined,goldLight,3,.4*Math.sin(t))
  oval(ctx,0,-90,58,69,undefined,gold,1,.4*Math.sin(t))
  const dy = 6*Math.sin(t*2)
  light(ctx,0,-94+dy,89,f.main+'dd')
  crystal(ctx,0,-92+dy,35,61,u.team,t*2)
  for(let i=0;i<3;i++) {
    const a = t*1.3+i*TAU/3
    const x = Math.cos(a)*53,y=-88+Math.sin(a)*31
    crystal(ctx,x,y,6,12,u.team,t+i)
    light(ctx,x,y,24,f.lit+'aa')
  }
  for(let i=0;i<5;i++) {
    const a = i*Math.PI/4
    const x = Math.cos(a)*64,y=-44+Math.sin(a)*29
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(Math.cos(a)*.55)
    poly(ctx,[-16,-13,0,-46,16,-13,0,13], '#465772',ink,3)
    poly(ctx,[-16,-13,0,-46,0,13],'#718694')
    line(ctx,[-16,-13,0,-46,16,-13],goldLight,3)
    crystal(ctx,0,-16,5,13,u.team)
    ctx.restore()
  }
}

function tower(ctx: Ctx,u:Unit,t:number,sprites?:UnitSprites) {
  const f=factions[u.team]
  const tier=u.tier??0
  layer(ctx,sprites,`base-${u.team}-${tier}`,-74,-51,148,82,target=>dais(target,59+tier*6,u.team))
  if(u.hp<=0) {
    for(let i=0;i<4;i++) {
      ctx.save()
      ctx.translate((i-1.5)*16,-27)
      ctx.rotate((i-1.5)*.37)
      poly(ctx,[-9,-6,-5,-26+i*5,12,-13,8,6,-8,4],'#485563',ink,2)
      ctx.restore()
    }
    return
  }
  if(tier>0) {
    // The inner keep carries two banners. The high-ground gate bears a
    // gilded fan and twin crystal pinnacles visible even in the fog.
    for(const side of [-1,1]) {
      ctx.save()
      ctx.scale(side,1)
      if(tier===1) {
        line(ctx,[43,-53,62,-126],ink,7)
        line(ctx,[43,-53,62,-126],gold,3)
        const wave=Math.sin(t*2.3)*4
        poly(ctx,[59,-113,78,-103,72+wave,-39,62+wave,-53,49+wave,-44],f.dark,ink,2)
        line(ctx,[60,-111,76,-102,71+wave,-42],goldLight,2.8)
        poly(ctx,[58,-78,66,-92,70,-75,62,-63],f.main,f.lit,1.5)
        oval(ctx,62,-126,5,5,goldLight,ink,2)
      } else {
        poly(ctx,[25,-43,37,-116,67,-148,77,-125,66,-80,73,-27,45,-19],f.deep,ink,3)
        poly(ctx,[44,-45,53,-109,66,-132,70,-113,59,-85,60,-42],f.dark,gold,2.5)
        line(ctx,[46,-111,68,-147,76,-125,65,-80,72,-30],goldLight,3)
        crystal(ctx,60,-94,8,24,u.team,t)
        poly(ctx,[24,-59,86,-94,75,-68,82,-62,43,-32],gold,ink,2.7)
        poly(ctx,[40,-48,78,-85,69,-65],goldLight)
      }
      ctx.restore()
    }
    if(tier===2) {
      oval(ctx,0,-113,53,50,undefined,gold,4)
      oval(ctx,0,-113,49,46,undefined,goldLight,1.5)
      poly(ctx,[-17,-154,0,-178,17,-154,0,-142],gold,ink,2.5)
      crystal(ctx,0,-160,6,12,u.team)
    }
  }
  layer(ctx,sprites,'shaft-'+u.team,-60,-145,120,142,target=>towerShaft(target,u.team))
  light(ctx,0,-112,72,f.main+'b3')
  crystal(ctx,0,-117+Math.sin(t*2.8)*4,18,36,u.team,t*2)
  light(ctx,0,-119,20,f.pale+'aa')
  poly(ctx,[-35,-89,0,-75,35,-89,20,-66,0,-53,-20,-66],'#435369',ink,3)
  poly(ctx,[-35,-89,0,-75,0,-53,-20,-66],'#8ca2a5')
  line(ctx,[-35,-89,0,-75,35,-89],goldLight,4)
  crystal(ctx,0,-71,8,15,u.team)
  if (u.attackAnim>0) light(ctx,0,-118,100*u.attackAnim/.26,f.lit+'cf')
}

function towerShaft(ctx:Ctx,side:number) {
  const f=factions[side]
  poly(ctx,[-39,-27,-21,-93,21,-93,39,-27,0,-9], '#3a5362',ink,3)
  poly(ctx,[-39,-27,-21,-93,-9,-90,-21,-20], '#8ba0a3')
  poly(ctx,[-13,-72,0,-65,14,-72,22,-21,0,-9,-21,-20],f.deep, gold,2)
  poly(ctx,[-4,-58,0,-50,5,-58,7,-31,0,-20,-7,-31], f.main)
  poly(ctx,[-1,-49,0,-43,1,-49,3,-31,0,-25,-3,-31], f.lit)
  for (const side of [-1,1]) {
    ctx.save()
    ctx.scale(side,1)
    poly(ctx,[10,-32,32,-66,44,-59,48,-27,29,-14], '#52697d',ink,3)
    poly(ctx,[12,-32,32,-66,34,-42,29,-14], '#9caca8')
    line(ctx,[47,-27,29,-14,11,-32,32,-66],gold,3)
    poly(ctx,[0,-59,22,-93,37,-123,37,-141,54,-113,43,-81,20,-60], '#52697d',ink,3)
    poly(ctx,[10,-65,38,-131,46,-110,34,-85], f.dark)
    line(ctx,[0,-61,24,-92,37,-123,37,-139],goldLight,4)
    line(ctx,[34,-112,42,-111,36,-98],f.lit,2)
    line(ctx,[52,-114,43,-81,20,-60],gold,3)
    ctx.restore()
  }
}

function weapon(ctx: Ctx, index:number,t:number,sprites?:UnitSprites) {
  // Only the floating crystal and lantern animate inside their own coordinate
  // systems. Other weapons can reuse the art while the arm animates normally.
  if(sprites && index!==2 && index!==9) {
    return layer(ctx,sprites,'weapon-'+index,-46,-86,92,136,target=>weapon(target,index,t))
  }
  const theme=palette[index]
  switch(index) {
    case 0:
    case 4:
      ctx.save()
      if(index===4) ctx.scale(.8,.64)
      line(ctx,[0,9,0,-13],ink,7)
      line(ctx,[0,8,0,-13],gold,3)
      light(ctx,0,-34,32,theme.main+'75')
      poly(ctx,[-6,-10,-4,-52,4,-69,6,-10],theme.lit,theme.dark,2)
      poly(ctx,[0,-16,4,-69,6,-10],'#fff')
      poly(ctx,[-4,-16,-3,-50,0,-57,0,-13],theme.main)
      poly(ctx,[-15,-17,0,-11,15,-17,9,-8,0,-5,-9,-8],gold,ink,1.8)
      poly(ctx,[-4,-10,0,-17,4,-10,0,-6],theme.main)
      ctx.restore()
      break
    case 1:
      line(ctx,[2,-45,-16,-3,4,44],'#ffe393',1.6)
      part(ctx,'M0 -47 Q14 -40 10 -28 Q25 -22 9 -4 Q24 16 12 25 Q15 34 3 45 Q5 30 2 20 L3 -18 Q9 -30 0 -47',gold)
      part(ctx,'M4 -23 L15 -28 L10 -12 L18 -6 L6 3 L11 18 L3 23 L1 -4 Z',theme.main,goldLight,1.5)
      line(ctx,[-22,-4,23,-5],goldLight,2)
      poly(ctx,[14,-10,32,-5,14,1],theme.lit)
      light(ctx,24,-5,15,'#ff4515ca')
      break
    case 2:
      line(ctx,[0,19,0,-47],ink,7)
      line(ctx,[0,18,0,-47],goldLight,3)
      part(ctx,'M-17 -60 L0 -39 L17 -60 L14 -42 L0 -30 L-13 -41 Z',theme.main,ink,2)
      light(ctx,0,-55,27,'#5ce3ffcc')
      crystal(ctx,0,-54+Math.sin(t*4)*3,7,14,0,t*2)
      break
    case 3:
      line(ctx,[0,12,0,-37],ink,11)
      line(ctx,[0,12,0,-37],gold,5)
      poly(ctx,[-21,-44,0,-52,21,-44,21,-25,0,-20,-21,-25], '#67717d',ink,3)
      poly(ctx,[-27,-51,-13,-45,-13,-21,-25,-18],'#b47b41',goldLight,3)
      poly(ctx,[27,-51,13,-45,13,-21,25,-18],'#b47b41',goldLight,3)
      poly(ctx,[-10,-35,0,-47,10,-35,0,-22],goldLight,ink,2)
      poly(ctx,[-5,-35,0,-42,5,-35,0,-28],'#fa9829')
      break
    case 5:
      line(ctx,[0,15,0,-41],ink,6)
      line(ctx,[0,15,0,-41],gold,3)
      light(ctx,0,-40,29,theme.main+'aa')
      part(ctx,'M0 -29 Q-16 -36 -14 -49 Q-5 -46 0 -40 Q7 -49 14 -49 Q16 -38 0 -29',theme.main,goldLight,1.8)
      part(ctx,'M0 -35 Q-10 -45 0 -57 Q9 -45 0 -35',theme.lit,theme.mid,1.4)
      part(ctx,'M-4 -31 L4 -31 L8 -22 L-8 -22 Z',gold,ink,1.5)
      oval(ctx,0,-20,2.7,2.7,goldLight)
      break
    case 6:
      line(ctx,[0,26,0,-42],ink,8)
      line(ctx,[0,26,0,-42],theme.main,3)
      poly(ctx,[-7,-32,-6,-46,-15,-53,-5,-51,0,-78,9,-51,14,-58,8,-38,0,-33],theme.main,ink,2)
      poly(ctx,[-3,-35,1,-49,-3,-49,0,-78,6,-52,2,-52,5,-46],theme.lit)
      line(ctx,[-7,-38,0,-32,8,-38],goldLight,3)
      break
    case 7:
      light(ctx,6,-10,32,theme.main+'8a')
      part(ctx,'M-9 -45 Q36 -31 18 7 Q12 20 -6 26 Q12 9 4 -9 Q10 -32 -9 -45',theme.main,ink,2)
      part(ctx,'M-9 -45 Q35 -31 18 7 Q12 20 -6 26 Q35 -15 -9 -45',theme.lit,'')
      line(ctx,[-5,-3,12,-11],ink,6)
      line(ctx,[-5,-3,12,-11],gold,3)
      poly(ctx,[6,-11,13,-22,20,-11,13,-3],theme.lit,gold,1.7)
      break
    case 8:
      line(ctx,[0,20,0,-50],ink,9)
      line(ctx,[0,20,0,-50],gold,4)
      light(ctx,0,-42,42,'#ff8e2c95')
      for(const side of [-1,1]) {
        ctx.save()
        ctx.scale(side,1)
        part(ctx,'M2 -51 L13 -49 L24 -65 Q40 -45 24 -20 L12 -32 L2 -32 Z',theme.dark,ink,2)
        part(ctx,'M21 -60 L24 -65 Q40 -45 24 -20 L19 -26 Q29 -43 21 -60',theme.main,goldLight,1.8)
        poly(ctx,[7,-43,17,-53,20,-39,13,-34],theme.main)
        line(ctx,[5,-47,14,-44,20,-48],goldLight,2.4)
        ctx.restore()
      }
      poly(ctx,[0,-62,8,-43,0,-29,-8,-43],gold,ink,2)
      poly(ctx,[0,-54,4,-43,0,-35,-4,-43],theme.main)
      break
    case 9:
      line(ctx,[0,9,0,-49,15,-42],ink,6)
      line(ctx,[0,8,0,-49,15,-42],gold,2.5)
      ctx.save()
      ctx.translate(13,-38)
      ctx.rotate(-.55+.12*Math.cos(t*3))
      line(ctx,[0,-7,0,36],theme.lit,2)
      light(ctx,0,13,29,'#24fffbd7')
      poly(ctx,[-10,7,0,2,10,7,8,25,0,29,-8,25],theme.main,ink,2)
      poly(ctx,[-4,7,4,7,3,24,-3,24],theme.lit)
      poly(ctx,[-14,7,0,-3,14,7],theme.dark,goldLight,1.8)
      poly(ctx,[-9,24,9,24,0,29],theme.dark,goldLight,1.5)
      oval(ctx,0,35,2,4,goldLight)
      ctx.restore()
      break
  }
}

function hero(ctx: Ctx,u:Unit,t:number,step:number,strike:number,sprites?:UnitSprites) {
  const id=u.hero, p=palette[id]
  const heavy=id===3||id===8
  if(heavy) ctx.scale(1.17,1.08)
  // Cloak, sash, boots and greaves.
  ctx.save()
  ctx.translate(-7,-43)
  ctx.rotate(.18*step+Math.sin(t*3)*.12)
  part(ctx,'M4 -4 Q-10 2 -23 3 L-46 12 L-34 14 L-52 26 Q-30 30 -23 26 L-29 35 Q-7 32 9 16 Z',fade(ctx,0,35,p.main,p.dark))
  part(ctx,'M-7 0 Q-20 22 -42 23 Q-30 29 -27 23 L-30 28 Q-9 20 0 4',p.lit,'')
  ctx.restore()
  for(const side of [-1,1]) {
    ctx.save()
    ctx.translate(side*8,-19)
    ctx.rotate(side*step*.57-.12*side)
    part(ctx,'M-6 0 L6 0 L5 14 L10 17 L10 21 L-6 21 Z',p.dark)
    line(ctx,[-5,7,4,10,6,6],gold,2)
    ctx.restore()
  }
  ctx.translate(strike*7,-Math.abs(step)*5+Math.sin(t*3.2)*1.5)
  ctx.rotate(.035*step+.075*strike)
  part(ctx,'M-15 -47 L17 -45 L13 -29 L21 -15 L7 -18 L-4 -9 L-25 -12 L-15 -30 Z',fade(ctx,-45,34,p.mid,p.dark))
  part(ctx,'M-10 -44 L4 -29 L14 -46 L16 -38 L5 -27 L-16 -39',heavy?gold:'#d3e6fa',ink,1.5)
  part(ctx,'M-15 -31 L10 -25 L14 -29 L17 -24 L5 -20 L-15 -25 Z',gold)
  poly(ctx,[-5,-25,0,-30,6,-24,0,-19],p.main,ink,1.7)
  // Armored lead arm and weapon.
  ctx.save()
  ctx.translate(12,-38)
  ctx.rotate(-.14-.5*strike)
  line(ctx,[0,0,6,12,14,15],ink,14)
  line(ctx,[0,0,6,12,14,15],p.mid,9)
  ctx.translate(16,13)
  ctx.rotate(.55+1.83*strike+.09*step)
  weapon(ctx,id,t,sprites)
  oval(ctx,0,0,5,5,'#efb385',ink,2)
  ctx.restore()
  ctx.save()
  ctx.translate(-16,-37)
  ctx.rotate(.13+.17*step)
  part(ctx,'M0 3 L7 5 L4 18 L-7 18 L-9 10 Z',p.dark)
  part(ctx,'M-13 -2 L-4 -9 L9 -6 L12 3 L-1 9 L-12 7 Z',heavy?gold:p.mid,ink,2)
  line(ctx,[-11,3,0,6,9,1],heavy?goldLight:gold,2.5)
  if(id===4) {
    ctx.translate(-5,18)
    ctx.rotate(-1.67-.62*strike)
    weapon(ctx,id,t,sprites)
  }
  ctx.restore()
  // Ponytail or long hair behind the head.
  ctx.save()
  ctx.translate(-10,-67)
  ctx.rotate(.2*step+Math.sin(t*4)*.15)
  if (id===0 || id===1 || id===5) {
    part(ctx,'M3 0 Q-6 -18 -26 -10 L-19 -7 Q-35 -5 -38 7 L-29 4 L-42 22 Q-28 21 -19 12 L-20 19 Q-8 14 -4 4 Z',p.hair)
    part(ctx,'M-27 -1 Q-15 -7 -4 -1 Q-20 4 -31 14 Q-27 5 -18 2 Z',p.accent,'')
    oval(ctx,-4,-4,4,8,gold,ink,1.7)
  } else if (!heavy && id!==6) {
    part(ctx,'M4 -9 Q-13 -3 -14 15 Q-17 37 -32 38 L-25 41 L-37 49 Q-17 51 -8 35 L-10 43 Q7 29 4 -9',p.accent)
  }
  ctx.restore()
  // Face, bangs, eyes and head ornament.
  ctx.translate(0,-56)
  layer(ctx,sprites,'hero-'+id,-40,-36,72,64,target=>face(target,id))
  if(id===9) light(ctx,-29,8+Math.sin(t*3)*4,12,'#adfffece')
}

function face(ctx:Ctx,id:number) {
  const p=palette[id]
  oval(ctx,-1,-2,22,20,p.accent,ink,2.4)
  oval(ctx,5,3,17.5,15.5,'#ffcf9f',ink,2)
  oval(ctx,-10,6,4,5,'#ffbf90',ink,1.4)
  for(const x of [3,17]) {
    oval(ctx,x,6,2.5,4.5,ink)
    oval(ctx,x,7,1.6,2.2,p.main)
    oval(ctx,x+1,4,1,1,'#fff')
  }
  line(ctx,[0,0,7,3],ink,1.8)
  line(ctx,[15,3,20,0],ink,1.8)
  if(id===4) part(ctx,'M-10 8 L10 12 L22 7 Q17 24 -4 18 Z',p.dark,ink,1.5)
  part(ctx,'M-15 15 Q-22 11 -24 3 L-28 4 L-24 -11 L-29 -14 L-13 -17 L-18 -24 L-5 -22 Q7 -30 20 -16 L25 -12 L21 -10 L24 1 L13 -7 L9 -2 L6 -8 L-6 4 L-5 -7 L-11 -1 Z',p.hair)
  part(ctx,'M-21 -11 L-13 -10 L-17 -16 Q-4 -12 1 -19 Q-4 -10 -13 -5 L-15 4 Z',p.accent,'')
  line(ctx,[-5,-17,5,-20,14,-16],'#ffffff90',2)
  if(id===8) {
    part(ctx,'M-20 -8 L-29 -28 L-13 -18 L-16 -31 L5 -22 L13 -27 L20 -15 L5 -18 L-6 -8 L-13 -11 Z',p.hair,ink,2)
    poly(ctx,[-21,-9,-5,-16,13,-10,21,-15,15,-4,-7,-9,-15,-2],p.mid,ink,1.5)
    poly(ctx,[-13,-14,-6,-20,0,-13,-5,-6],p.main,goldLight,1.5)
    line(ctx,[-5,11,2,17,16,16],p.hair,4)
  } else if(id===9) {
    part(ctx,'M-9 -7 Q-23 -6 -30 -23 Q-31 -3 -22 3 L-34 5 Q-19 12 -9 2',p.main,goldLight,1.3)
    oval(ctx,-15,0,4,4,goldLight,ink,1.1)
    line(ctx,[-16,3,-19,18],gold,1.5)
    oval(ctx,-19,18,3,5,p.main)
    poly(ctx,[10,-6,7,-11,10,-14,13,-11],p.mid)
  } else if(id===3) {
    part(ctx,'M-21 -13 L-30 -25 L-27 -3 L-7 9 L-3 -7 L9 -2 L21 -8 L25 -18 L12 -12 L-3 -18 Z',gold)
    poly(ctx,[2,-13,9,-22,15,-13,9,-6],p.main,ink,2)
    part(ctx,'M-10 8 L7 13 L20 9 L14 22 L0 19 Z',p.hair)
  } else if(id===5) {
    part(ctx,'M-17 -7 Q-35 -11 -30 -22 Q-19 -20 -17 -7 M-17 -7 Q-27 -2 -34 -10 Q-25 -17 -17 -7',p.main,goldLight,1.5)
    oval(ctx,-15,-5,4,4,goldLight)
    line(ctx,[-16,-4,-17,14],gold,2)
    oval(ctx,-17,14,3,4,p.main)
  } else if(id===6) {
    part(ctx,'M4 -22 L-18 -32 L-11 -19 L-25 -28 L-22 -13 L-12 -9 L-18 1 L2 -13',p.hair)
    poly(ctx,[-17,-24,-2,-15,-11,-11,-7,-5,-20,-9,-9,-15],p.accent)
    poly(ctx,[-12,-5,-22,0,-16,1,-18,11,-8,-3],p.lit)
    line(ctx,[4,-18,14,-9,9,-9,11,-3],p.accent,2)
  } else if(id===7) {
    part(ctx,'M-18 -19 Q-29 0 -9 -8 Q-21 7 -26 -5 Q-28 -13 -18 -19',goldLight,p.mid,1.5)
    oval(ctx,-15,-2,3.4,4,p.main)
    line(ctx,[-22,0,-23,17],p.main,2)
  } else if (id===2 || id===4) {
    part(ctx,'M-12 -7 L-28 -17 L-21 -5 L-29 -2 L-16 3 L-21 11 L-9 4 Z',p.main,goldLight,1.5)
    oval(ctx,-13,0,3,3,'#fff')
  } else {
    line(ctx,[-19,-10,-14,-3,-10,-11],gold,3)
  }
}

function monster(ctx:Ctx,u:Unit,t:number,step:number,strike:number) {
  const boss=u.camp==='boss',elite=u.elite
  const {dark,main,lit,mane,gem}=campColors[u.camp??'blue']
  if(boss) {
    light(ctx,0,-78,119,'#b461ffaf')
    ctx.scale(1.65,1.65)
    ctx.save()
    ctx.translate(11,-48)
    ctx.rotate(-.18*Math.sin(t*5))
    part(ctx,'M-8 23 Q-5 -32 57 -51 L40 -22 L63 -20 Q33 -13 37 5 Q16 -2 10 15 Z',dark,ink,2)
    line(ctx,[2,-3,44,-41,27,-17,45,-16,10,5],gem,2.5)
    ctx.restore()
  } else if(elite)ctx.scale(1.22,1.22)
  const bounce=Math.sin(t*3)*2-Math.abs(step)*4
  ctx.translate(0,elite?bounce-6:0)
  // Flame tail and four cloven hooves.
  ctx.save()
  ctx.translate(-20,-22)
  ctx.rotate(step*.18+Math.sin(t*4)*.17)
  part(ctx,'M0 8 Q-33 8 -32 -22 Q-31 -33 -46 -28 Q-33 -43 -24 -32 Q-14 -30 -19 -18 Q-22 -11 2 -5',main)
  part(ctx,'M-29 -23 Q-38 -30 -46 -28 Q-43 -36 -31 -37 Q-38 -43 -32 -48 Q-14 -40 -18 -25 Z',lit,ink)
  ctx.restore()
  for(const x of [-19,10]) for(const side of [-1,1]) {
    ctx.save()
    ctx.translate(x+side*5,-20)
    ctx.rotate(step*side*(x>0?1:-1)*.52)
    part(ctx,'M-6 -6 L7 -6 L6 11 L8 18 L-5 20 L-4 11 L-8 7 Z',side>0?main:dark)
    poly(ctx,[-5,11,6,11,9,19,-6,19],gold,ink,1.5)
    ctx.restore()
  }
  ctx.translate(strike*6,bounce*.6)
  part(ctx,'M-30 -16 Q-38 -37 -15 -40 L12 -39 L27 -54 L31 -23 Q27 -5 8 -8 L-13 -11 Q-17 -3 -30 -16',dark)
  part(ctx,'M-28 -19 Q-35 -41 -5 -37 L7 -34 L23 -47 Q23 -23 10 -18 L-16 -23 Z',main,'')
  part(ctx,'M-29 -31 L-37 -43 L-23 -39 L-20 -47 L-14 -41 L-4 -48 L-1 -38 L9 -38 L0 -26 L-12 -20 L-20 -30 Z',lit,mane,2)
  if(elite) {
    ctx.save()
    ctx.translate(-4,-31)
    ctx.rotate(Math.sin(t*6)*.3)
    if(boss) ctx.scale(1.3,1.35)
    part(ctx,'M4 3 Q-8 -38 -38 -38 L-57 -23 Q-34 -26 -37 -10 Q-24 -15 -17 1 Q-9 -3 4 3',mane)
    line(ctx,[-32,-14,-34,-31,-15,-13,-29,-32,-4,-1],lit,2.5)
    line(ctx,[-52,-26,-37,-38,-12,-29,3,2],gold,3.4)
    ctx.restore()
  } else if(u.camp==='blue') {
    for(let i=0;i<3;i++) {
      const x=i*9-21,y=-32+Math.sin(i*3+t*2)*2
      poly(ctx,[x-5,y,x-8,y-17,x+4,y-7,x+4,y+3],main,lit,1.6)
    }
  } else {
    part(ctx,'M-24 -34 L-31 -58 L-18 -46 L-15 -64 L-7 -43 L4 -50 L-4 -28',main,mane,1.7)
    poly(ctx,[-24,-41,-16,-35,-14,-52,-8,-38,-11,-29],lit)
  }
  // Antlers framing the glowing forehead jewel.
  ctx.translate(15+strike*7,-41+strike*11)
  ctx.rotate(strike*.26)
  part(ctx,'M16 -12 L14 -29 L4 -36 L19 -31 L22 -39 L23 -27 L21 -10 Z',goldLight)
  part(ctx,'M-8 -13 L-25 -28 L-24 -42 L-19 -32 L-7 -36 L-15 -28 L-3 -20 Z',goldLight)
  part(ctx,'M3 -13 Q-12 -21 -30 -9 L-21 -3 L-30 10 L-18 8 L-25 23 L-4 17 L5 28 L17 15 Z',mane)
  part(ctx,'M-14 -9 L-23 -20 L-8 -16 Q15 -29 23 -4 L32 1 L30 14 L13 15 L1 12 L-13 14 Z',main)
  part(ctx,'M-13 -8 Q6 -8 20 -14 L17 -6 L26 0 L14 10 L-8 3 Z',dark,'')
  part(ctx,'M9 13 Q12 0 29 1 L34 6 L32 14 L18 16 L9 24 L2 20 L-3 12 Z',lit)
  poly(ctx,[-5,-6,12,-1,10,5,3,5],goldLight,ink,1.6)
  poly(ctx,[6,-2,10,0,8,4],ink)
  oval(ctx,28,6,2.5,1.8,ink)
  line(ctx,[18,11,24,12,30,11],ink,1.5)
  poly(ctx,[-11,-13,-4,-26,4,-16,-4,-6],goldLight,ink,2)
  poly(ctx,[-8,-14,-4,-21,1,-16,-4,-10],main)
  if(boss) {
    poly(ctx,[-19,-18,-30,-39,-13,-30,-7,-48,4,-30,19,-39,14,-16],dark,gold,2)
    poly(ctx,[-13,-25,-6,-39,2,-27,-6,-14],gem,lit,1.8)
    light(ctx,-6,-26,14,lit+'aa')
    line(ctx,[-22,12,-35,20,-49,14],lit,2.5)
  }
  if(elite) {
    line(ctx,[19,9,26,18,44,15,48,22],goldLight,2.4)
    line(ctx,[16,10,7,18,-24,21,-31,18],goldLight,2.4)
  }
}

function soldier(ctx: Ctx,u:Unit,step:number,strike:number,sprites?:UnitSprites) {
  const f=factions[u.team]
  const archer=u.kind==='ranged'
  for(const side of [-1,1]) {
    oval(ctx,side*6+step*side*3,-3-Math.max(0,step*side)*6,5,5,'#293746',ink,1.6)
  }
  ctx.translate(strike*4,-Math.abs(step)*3)
  part(ctx,'M-9 -24 L9 -24 L15 -5 L-14 -5 Z',f.dark)
  line(ctx,[-10,-10,2,-8,13,-10],gold,2)
  ctx.save()
  ctx.translate(14,-15)
  ctx.rotate(.63+1.4*strike+.13*step)
  if (archer) {
    line(ctx,[-1,7,0,-20],ink,5)
    line(ctx,[-1,5,0,-20],gold,2)
    crystal(ctx,0,-17,5,8,u.team)
  } else {
    poly(ctx,[-3,0,-4,-18,0,-26,4,-18,3,0],'#d8e2da',ink,2)
    line(ctx,[-7,-4,7,-4],gold,3)
  }
  oval(ctx,0,0,4,4,f.dark,ink,1.5)
  ctx.restore()
  layer(ctx,sprites,u.kind+'-'+u.team,-25,-56,48,56,target=>helmet(target,u.team,archer))
}

function helmet(ctx:Ctx,side:number,archer:boolean) {
  const f=factions[side]
  oval(ctx,0,-28,14.5,13,ink,ink,2)
  if (archer) {
    part(ctx,'M-13 -17 Q-23 -26 -16 -36 L-21 -49 Q2 -46 12 -36 L16 -29 Q0 -39 -8 -26 L-4 -19 Z',f.dark)
    line(ctx,[-11,-22,-7,-31,4,-35,13,-32],f.main,3)
  } else {
    part(ctx,'M-14 -18 Q-21 -42 -1 -43 Q15 -43 16 -32 L8 -31 L5 -21 L1 -31 L-7 -31 L-8 -21 Z',fade(ctx,-43,25,f.main,f.dark))
    part(ctx,'M-1 -41 Q0 -49 -17 -46 Q-13 -52 -4 -52 Q9 -51 6 -41 Z',f.lit)
    line(ctx,[-13,-30,5,-33,16,-32],gold,2)
  }
  oval(ctx,-2,-26,1.9,2.8,f.lit)
  oval(ctx,10,-26,1.9,2.8,f.lit)
  if(!archer) {
    poly(ctx,[-18,-21,-12,-24,-4,-21,-3,-10,-11,-4,-18,-11],f.main,ink,2)
    poly(ctx,[-16,-19,-11,-22,-11,-7,-16,-11],f.dark)
    poly(ctx,[-14,-15,-11,-19,-8,-15,-11,-11],goldLight)
  }
}

export function drawUnit(ctx: Ctx,u:Unit,t:number,sprites?:UnitSprites,yaw=.24) {
  ctx.save()
  if(u.kind==='tower') tower(ctx,u,t,sprites)
  else if(u.kind==='core') core(ctx,u,t)
  else {
    ctx.scale(Math.cos(u.facing-yaw) < 0?-1:1,1)
    const strike = Math.sin(Math.PI*Math.min(1,u.attackAnim/.26))
    const step = u.moving?Math.sin(t*15+u.id):0
    if(u.kind==='hero') hero(ctx,u,t,step,strike,sprites)
    else if(u.kind==='monster') monster(ctx,u,t,step,strike)
    else soldier(ctx,u,step,strike,sprites)
  }
  ctx.restore()
}
