import { AnimationClip, Euler, Quaternion, QuaternionKeyframeTrack, VectorKeyframeTrack } from 'three'
import { rad, sides } from './sculpt.mjs'

export function motions({id,heavy,robe}) {
  const magic=[2,5,9].includes(id)
  const bow=id===1,thrust=id===6
  const swing=bow?28:magic?12:thrust?24:heavy?44:38

  function clip(name,duration,steps) {
    const tracks=new Map(),times=[],pos=[]
    const turn=(joint,x=0,y=0,z=0)=>{
      if(!tracks.has(joint))tracks.set(joint,[])
      const q=new Quaternion().setFromEuler(new Euler(x*rad,y*rad,z*rad,'YXZ'))
      tracks.get(joint).push(q.x,q.y,q.z,q.w)
    }
    for(let i=0;i<=steps;i++) {
      const t=i/steps,a=t*2*Math.PI
      const walking=name==='walk',attacking=name==='attack'
      const breath=name==='idle'?Math.sin(a):0
      const step=walking?Math.sin(a):0
      // Wind up briefly, accelerate through contact, then settle. The game
      // compresses the clip to its hit window. Keep the root over the reticle.
      const wind=attacking&&t<.38?Math.sin(t/.38*Math.PI):0
      const hit=attacking&&t>.25?Math.sin((t-.25)/.75*Math.PI)**1.5:0
      const turnBody=swing*(hit-wind*.76)
      const lean=walking?8:hit*8-wind*5
      const pace=walking?Math.cos(a):0
      times.push(t*duration)
      const stride=robe?.041:.073
      pos.push(.014*step,.94-stride*step*step,.034*hit)
      turn('Pelvis',0,step*4+turnBody*.2,-2*step)
      turn('Spine',lean+breath*1.3,-step*11+turnBody*.8+3,wind*5-hit*4)
      turn('Head',-lean*.66-2,-turnBody*.68+step*5-3+breath*3,breath*1.8)
      turn('Hair',12*pace+4*Math.cos(a)-wind*13,step*10-turnBody*.3,-5*Math.sin(a))
      turn('Skirt',walking?13+3*pace:0,step*4,0)
      for(const s of sides) {
        const lead=s===-1
        const lift=walking?Math.max(0,Math.cos(a)*s):0
        const thigh=-(robe?19:25)*step*s-22*lift-(lead?8:3)*hit
        const shin=lift*43+hit*11
        turn('Thigh'+s,thigh,-turnBody*.19,s*hit*3)
        turn('Shin'+s,shin)
        turn('Foot'+s,-thigh-shin+lift*14,s*5)
        turn('Cape'+s,-lean+(walking?14:4)+4*Math.sin(2*a+s*.7)+hit*13,-turnBody*.44,s*(3+breath*3)+step*4)
        turn('Panel'+s,thigh*.47,0,s*(3+2*breath+hit*6))
        let arm=step*s*(lead?12:21)-breath*2, elbow=0, wrist=0, sweep=0, raise=0
        if(lead) {
          if(magic) {
            arm-=19*wind+11*hit
            sweep=16*hit
            wrist=17*hit+18*wind
          } else if(bow) {
            arm-=61*hit+16*wind
            elbow=27*hit
            wrist=25*hit
          } else {
            arm+=13*wind-(thrust?47:31)*hit
            elbow=-38*wind+9*hit
            wrist=-20*wind+(thrust?61:69)*hit
            sweep=-27*wind+19*hit
            raise=-19*wind
          }
        } else if(bow) {
          arm-=31*hit+36*wind
          sweep=-38*hit-45*wind
          elbow=-94*hit
        } else if(id===4) {
          arm-=32*wind
          sweep=-43*wind
          wrist=65*wind
        } else {
          arm+=24*hit-26*wind
          raise=hit*22
        }
        turn('Arm'+s,arm,sweep,raise+breath*s*1.7)
        turn('Elbow'+s,elbow-4*lift)
        turn('Hand'+s,wrist-step*s*6,lead&&bow?39*hit:0,0)
      }
    }
    return new AnimationClip(name,duration,[
      new VectorKeyframeTrack('Pelvis.position',times,pos),
      ...Array.from(tracks,([key,values])=>new QuaternionKeyframeTrack(key+'.quaternion',times,values)),
    ])
  }
  return [clip('idle',3.2,12),clip('walk',heavy?.8:.68,16),clip('attack',heavy?.96:.76,16)]
}
