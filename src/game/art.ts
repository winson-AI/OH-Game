import type { Point } from './types.ts'

export type Ctx = CanvasRenderingContext2D
type Paint = string | CanvasGradient
export const TAU = Math.PI * 2
function projection(yaw:number) {
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return {
    yaw,
    project(x:number,y:number):Point {return {x:c*x+s*y,y:.8*(c*y-s*x)}},
    unproject(x:number,y:number):Point {return {x:c*x-s*y/.8,y:s*x+c*y/.8}},
    ground(ctx:Ctx) {ctx.transform(c,-.8*s,s,.8*c,0,0)},
  }
}

export const board = {duel:projection(.24),team:projection(Math.PI/4)}
export const {project,unproject,ground}=board.duel

function paint(ctx: Ctx, fill?: Paint, stroke?: Paint, width = 1) {
  if (fill) {
    ctx.fillStyle = fill
    ctx.fill()
  }
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = width
    ctx.stroke()
  }
}

export function poly(ctx: Ctx, points: number[], fill: Paint, stroke?: Paint, width?: number) {
  ctx.beginPath()
  ctx.moveTo(points[0], points[1])
  for (let i=2; i<points.length; i+=2) ctx.lineTo(points[i],points[i+1])
  ctx.closePath()
  paint(ctx, fill, stroke, width)
}

export function line(ctx: Ctx, points: number[], color: Paint, width = 1) {
  ctx.beginPath()
  ctx.moveTo(points[0], points[1])
  for (let i=2; i<points.length; i+=2) ctx.lineTo(points[i],points[i+1])
  paint(ctx, undefined, color, width)
}

export function oval(ctx: Ctx, x: number,y: number, w: number,h: number, fill?: Paint, stroke?: Paint, width?: number, rotation=0) {
  ctx.beginPath()
  ctx.ellipse(x,y,w,h,rotation,0,TAU)
  paint(ctx, fill, stroke, width)
}

export function light(ctx: Ctx, x: number, y: number, r: number, color: string) {
  const gradient = ctx.createRadialGradient(x,y,0,x,y,r)
  gradient.addColorStop(0,color)
  gradient.addColorStop(1,color.slice(0,7)+'00')
  ctx.fillStyle = gradient
  ctx.fillRect(x-r,y-r,r*2,r*2)
}

export function fade(ctx: Ctx, y: number, h: number, a: string, b: string) {
  const gradient = ctx.createLinearGradient(0,y,0,y+h)
  gradient.addColorStop(0,a)
  gradient.addColorStop(1,b)
  return gradient
}

export const factions = [
  { deep:'#113b65', dark:'#184d86', main:'#2ba9ff', lit:'#8effff', pale:'#e0ffff' },
  { deep:'#5b1b30', dark:'#982842', main:'#ff5351', lit:'#ffb169', pale:'#fff4bc' },
  { deep:'#38264c', dark:'#9a5721', main:'#ffb431', lit:'#ffe979', pale:'#ffffcb' }
]
export const palette = [
  { dark:'#103358', mid:'#116b82', main:'#20c3bd', lit:'#9bffff', hair:'#eaf9ff', accent:'#86adce' },
  { dark:'#692337', mid:'#aa2a36', main:'#fa4c1a', lit:'#ffbc4d', hair:'#ff6540', accent:'#af1f2d' },
  { dark:'#1d3671', mid:'#305bba', main:'#4bb5ff', lit:'#a4faff', hair:'#384481', accent:'#1f2253' },
  { dark:'#5e362b', mid:'#9b5c2f', main:'#f3ac3d', lit:'#ffe878', hair:'#543533', accent:'#301f26' },
  { dark:'#372363', mid:'#7034b2', main:'#bc6bff', lit:'#f6adff', hair:'#a56ae0', accent:'#502c91' },
  { dark:'#12433c', mid:'#198860', main:'#44e894', lit:'#c7ff97', hair:'#234349', accent:'#112e37' },
  { dark:'#24215a', mid:'#493bac', main:'#7470ff', lit:'#ffed56', hair:'#242f56', accent:'#3e75d9' },
  { dark:'#542344', mid:'#a63d72', main:'#ff71b3', lit:'#ffebec', hair:'#fff6ef', accent:'#c9b9e5' },
  { dark:'#581f25', mid:'#a52723', main:'#ff7028', lit:'#ffe57c', hair:'#842d1c', accent:'#4a2125' },
  { dark:'#153e5e', mid:'#0e8797', main:'#47eee7', lit:'#e0ffff', hair:'#fbffff', accent:'#90d2ee' },
]

export const campColors = {
  red:{dark:'#6e193e',main:'#eb3541',lit:'#ffa961',mane:'#9d2e49',gem:'#ff7b56'},
  blue:{dark:'#17397a',main:'#3e96ef',lit:'#9dffff',mane:'#385baa',gem:'#79d8ff'},
  dragon:{dark:'#822b30',main:'#ed5533',lit:'#ffaf39',mane:'#9c2922',gem:'#ffd15a'},
  boss:{dark:'#342061',main:'#8458d8',lit:'#a7fbff',mane:'#562e95',gem:'#d79bff'},
}
