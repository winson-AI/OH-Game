import { type Ctx, TAU, light, line, oval, poly } from './art.ts'

export type Rng = () => number

export function stone(ctx: Ctx, rng: Rng, x: number, y: number, scale: number, mossy: boolean) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate((rng()-.5)*.44)
  ctx.scale((rng()<.42?-1:1)*scale, (rng()*.65+.65)*scale)
  oval(ctx,3,2,29,13,'#052d3d52')
  poly(ctx,[-19,-25,2,-32,19,-22,25,-4,11,5,-10,5,-25,-4], '#264451')
  poly(ctx,[-19,-24,-4,-20,-11,2,-24,-6], '#456570')
  poly(ctx,[-4,-20,15,-15,11,4,-11,2], '#365460')
  poly(ctx,[-20,-25,0,-33,18,-24,21,-17,10,-13,-6,-15,-20,-20], mossy?'#577d63':'#617e82')
  poly(ctx,[-20,-25,0,-33,6,-30,-9,-20,-20,-20],mossy?'#729958':'#789995')
  line(ctx,[-19,-24,-10,-19,9,-16],mossy?'#93a964':'#94a49b',1.6)
  if(rng()>.5) line(ctx,[8,-28,0,-22,4,-17,1,-12],'#1e474b8a',1.3)
  if(mossy) {
    for(let i=0;i<8;i++) {
      const dx=(rng()-.5)*25
      const dy=-25+rng()*9
      oval(ctx,dx,dy,1+rng()*4,1+rng()*2,i%3?'#7cac5575':'#b6ca6070')
    }
    if (rng()>.6) grass(ctx,rng,-6,-19,11)
  }
  ctx.restore()
}

export const leafColors = [
  ['#103f44','#17544e','#247252','#3d9157','#7cae52','#afd565'],
  ['#0c3841','#12504d','#176658','#248562','#42ab71','#89c876'],
  ['#103a45','#174754','#1a5e62','#21756b','#409071','#7cb865'],
  ['#512934','#873635','#b7442d','#e16127','#f18f31','#ffcc65'],
  ['#43412e','#72501f','#ab711f','#d99c25','#f5bf35','#ffdc77'],
]
export function crown(ctx: Ctx, rng: Rng, x: number,y: number, r: number, colors: string[]) {
  // Broken, overlapping leaf shapes taper from the sunlit crown to its shadow.
  oval(ctx,x,y,r,r*.8,colors[0])
  for (let i=0;i<20;i++) {
    const a = i*.5, size = .35+rng()*.25
    const cx = x+Math.cos(a)*r*.72, cy=y+Math.sin(a)*r*.59
    const tone = Math.round(1.5-Math.sin(a)*.9)
    oval(ctx,cx,cy,size*r,size*r*.65,colors[tone],undefined,0,a)
  }
  for (let i=0;i<28;i++) {
    const a = rng()*TAU, d=Math.sqrt(rng())*.92
    const cx = x+Math.cos(a)*r*d, cy=y+(Math.sin(a)*d-.26)*r*.7
    const tone = Math.max(1, Math.min(4,Math.round(2.8 + (y-cy)/r + rng() - d)))
    const size = r*(.14+rng()*.28)
    oval(ctx,cx,cy,size,size*.68,colors[tone],undefined,0,a)
    for(let j=0;j<3;j++) {
      const dx = cx+size*(rng()-.75), dy=cy+size*(rng()-.9)
      oval(ctx,dx,dy,size*(.18+rng()*.28),size*.15,colors[tone+(rng()>.18?1:0)],undefined,0,(rng()-.6)*1.5)
    }
  }
}

export function tree(ctx: Ctx, rng: Rng, x: number, y: number, r: number, color: number) {
  const colors = leafColors[color]
  oval(ctx,x+r*.2,y,r*1.12,r*.38,'#031f3299')
  poly(ctx,[x-r*.4,y,x-r*.16,y-r*.5,x-r*.25,y-r*1.6,x+r*.1,y-r*1.5,x+r*.12,y-r*.42,x+r*.44,y], '#23393b')
  line(ctx,[x-r*.28,y-r*.08,x,y-r*.62,x+r*.02,y-r*1.5], '#6a5443',r*.12)
  line(ctx,[x-r*.62,y-r*1.1,x,y-r*.55,x+r*.8,y-r*1.38], '#453d36',r*.11)
  crown(ctx,rng,x+r*.45,y-r*1.17,r*.66,colors)
  crown(ctx,rng,x-r*.53,y-r*1.32,r*.64,colors)
  crown(ctx,rng,x,y-r*1.85,r*.82,colors)
}

export function grass(ctx: Ctx,rng: Rng,x: number,y: number,size: number) {
  for (let i=0;i<7;i++) {
    const offset = (rng()-.5)*size
    const h = (.45+rng()*.58)*size
    const x0 = x+offset
    poly(ctx,[x0,y,x0+offset*.92-h*.28,y-h*.54,x0+offset*1.25-h*.24,y-h,x0+size*.15,y],
      ['#23604b','#3d8153','#629d4e','#97bb57'][Math.floor(rng()*4)])
  }
}

export function lantern(ctx: Ctx, x: number,y: number, warm: boolean) {
  ctx.save()
  ctx.translate(x,y)
  oval(ctx,3,2,23,9,'#082b368c')
  poly(ctx,[-15,0,-15,-8,0,-15,15,-8,15,0,0,6], '#2d464e','#192d34',2)
  poly(ctx,[-10,-6,-8,-34,0,-36,8,-34,10,-6,0,-2], '#496168','#21383d',2)
  poly(ctx,[-10,-6,-8,-34,0,-36,0,-2], '#849c92')
  poly(ctx,[-16,-31,-16,-36,0,-42,16,-36,16,-31,0,-25], '#3e5357','#20353c',2)
  poly(ctx,[-11,-52,11,-52,10,-35,0,-31,-10,-35],warm?'#ffaf60':'#61edff','#654632',3)
  line(ctx,[0,-49,0,-32],'#785939',3)
  poly(ctx,[-20,-53,-9,-57,0,-69,9,-57,20,-53,0,-47],'#345567','#1b3038',2)
  line(ctx,[-18,-53,0,-48,18,-53],'#e9c77c',1.7)
  oval(ctx,0,-69,3,5,'#e7b44c')
  light(ctx,0,-42,39,warm?'#ffc43496':'#00dfff96')
  ctx.restore()
}

export function paving(ctx: Ctx,rng:Rng,x:number,y:number,w:number,h:number) {
  const cut = rng()*6+3, tilt = rng()*4-2
  const p = [x+cut,y,x+w-cut,y,x+w,y+cut,x+w+tilt,y+h-cut,x+w-cut,y+h,x+cut,y+h,x,y+h-cut,x+tilt,y+cut]
  const color = ['#9ea89c','#a2ad9f','#a3afa6','#acb5a4','#aab0a3','#9caba2'][Math.floor(rng()*6)]
  poly(ctx,p,color,'#667f7b',1.8)
  line(ctx,p.slice(0,6),'#d4d9b59e',2)
  line(ctx,p.slice(6,14),'#60787388',3)
  for (let i=0;i<8;i++) {
    const cx=x+8+rng()*(w-16),cy=y+7+rng()*(h-14)
    oval(ctx,cx,cy,rng()*4+1,rng()*2+.2,rng()<.5?'#40564622':'#ffefce44')
  }
  if (rng()>.6) {
    const cx = x+w*(.26+rng()*.5)
    line(ctx,[cx,y,cx+5,y+h*.19,cx-6,y+h*.29,cx+2,y+h*.48],'#4f6b6666',1.8)
  }
}

export function sigil(ctx: Ctx,x:number,y:number,r:number,side:number) {
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(r/100,r/100)
  oval(ctx,0,0,103,103,'#758983','#465d60',4)
  oval(ctx,0,0,98,98,'#708381','#ddd8ab',2)
  oval(ctx,0,0,79,79,'#94a49a','#536968',3)
  oval(ctx,0,0,74,74,undefined,'#c9cdad',2)
  for (let i=0;i<12;i++) {
    ctx.rotate(TAU/12)
    line(ctx,[0,80,0,97],'#445758',2)
    poly(ctx,[2,92,21,83,40,81,24,90],'#dad0a3')
    if (i%3===0) {
      poly(ctx,[-12,86,0,58,12,86,0,108], '#48595b','#cdbb81',3)
      poly(ctx,[-6,85,0,72,6,85,0,97], ['#5ee7fc','#fc9579','#dac991'][side])
    }
  }
  for (let i=0;i<4;i++) {
    ctx.rotate(TAU/4)
    poly(ctx,[0,6,-26,27,0,61,26,27,0,37,-11,28,0,19,18,28],'#748982','#cfcc9f',1.5)
  }
  ctx.restore()
}

