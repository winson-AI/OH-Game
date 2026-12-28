import type { Unit } from './game/types.ts'
import { walkable } from './game/navigation.ts'

// Sample displayed positions with the same thresholds as test:contacts.
// Keep only the previous displacement and a twelve-frame reversal mask.
export class MovementStats {
  private heroes: Unit[]
  private team: boolean
  private x: number[]
  private y: number[]
  private dx: number[]
  private dy: number[]
  private flips: number[]
  private nearby: boolean[]
  frames=0
  nearest=Infinity
  overlaps=0
  reversals=0
  inRock=0

  constructor(units:Unit[],team:boolean) {
    const roster=this.heroes=units.filter(u=>u.kind==='hero')
    this.team=team
    this.x=roster.map(u=>u.x)
    this.y=roster.map(u=>u.y)
    this.dx=roster.map(()=>0)
    this.dy=roster.map(()=>0)
    this.flips=roster.map(()=>0)
    this.nearby=roster.map(()=>false)
  }

  sample() {
    this.frames++
    this.nearby.fill(false)
    for(let i=0;i<this.heroes.length;i++) {
      const a=this.heroes[i]
      if(a.hp<=0) {
        this.dx[i]=this.dy[i]=this.flips[i]=0
        continue
      }
      if(this.team&&!walkable(a,a.radius))this.inRock++
      for(let j=i+1;j<this.heroes.length;j++) {
        const b=this.heroes[j]
        if(b.hp<=0) continue
        const dx=b.x-a.x,dy=b.y-a.y,d=dx*dx+dy*dy
        if(d<this.nearest*this.nearest)this.nearest=Math.sqrt(d)
        if(d<110*110)this.nearby[i]=this.nearby[j]=true
        if(d<(a.radius+b.radius)**2)this.overlaps++
      }
      const x=a.x-this.x[i],y=a.y-this.y[i]
      const old=this.dx[i]**2+this.dy[i]**2,step=x*x+y*y
      const flip=step>.35**2&&step<16**2&&old>.35**2&&old<16**2&&
        x*this.dx[i]+y*this.dy[i]<-.74*Math.sqrt(old*step)
      let mask=this.flips[i]=((this.flips[i]<<1)|Number(flip))&4095
      if(this.nearby[i]&&mask) {
        let n=0
        for(;mask;mask&=mask-1)n++
        if(n>=6)this.reversals++
      }
      this.x[i]=a.x
      this.y[i]=a.y
      this.dx[i]=x
      this.dy[i]=y
    }
  }

  panel(bends:number) {
    const min=Number.isFinite(this.nearest)?this.nearest.toFixed(2):'—'
    return `<details class="movement-stats"><summary>移动检测</summary>
      <p><span>采样帧 ${this.frames}</span><span>最小间距 ${min}</span><span>重叠 ${this.overlaps}</span>
      <span>连续折返 ${this.reversals}</span><span>进入岩石 ${this.inRock}</span><span>绕行拐点 ${bends}</span></p>
      <p>按绘制帧统计所有存活英雄。贴身时 12 帧内反向 6 次计为连续折返。单路没有野区岩石。</p></details>`
  }
}
