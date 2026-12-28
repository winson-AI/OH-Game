import type { Point } from './game/types.ts'

// Keep the visible pad fixed, but let the input origin follow a thumb that
// has dragged well beyond it. A turn then costs one short stroke, independent
// of the distance the finger travelled outside the pad.
export function startStick(id:number,box:DOMRectReadOnly,x:number,y:number) {
  const cx=box.left+box.width/2,cy=box.top+box.height/2
  const inner=Math.hypot(x-cx,y-cy)<box.width*.13
  return {id,cx,cy,x:inner?x:cx,y:inner?y:cy,travel:box.width*.26,moving:false}
}

export type Stick=ReturnType<typeof startStick>

export function stickOffset(stick:Stick,x:number,y:number):Point {
  const centered=Math.hypot(x-stick.cx,y-stick.cy)<=2
  if(centered) {
    stick.x=stick.cx
    stick.y=stick.cy
  }
  const dx=x-stick.x,dy=y-stick.y
  const distance=Math.hypot(dx,dy)
  // A separate release threshold prevents repeated walk/idle transitions
  // when the finger trembles near the start threshold.
  stick.moving=!centered && distance>=(stick.moving?1.75:3)
  if(!stick.moving)return {x:0,y:0}
  const turn=Math.min(24,stick.travel*.75)
  if(distance>turn) {
    stick.x=x-dx*turn/distance
    stick.y=y-dy*turn/distance
  }
  const scale=Math.min(2.5,stick.travel/distance)
  return {x:dx*scale,y:dy*scale}
}
