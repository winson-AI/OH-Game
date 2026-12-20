// One bounded histogram per speed and scene. Values above 1 s share the
// overflow bucket but still contribute their actual duration to the mean.
class Intervals {
  bins=new Uint32Array(1002)
  count=0
  ms=0
  slow=0
  add(ms:number) {
    this.count++
    this.ms+=ms
    if(ms>50) this.slow++
    this.bins[Math.min(1001,Math.round(ms))]++
  }
  summary() {
    if(!this.count) return null
    let n=Math.ceil(this.count*.95), p95=0
    while(n>this.bins[p95]) n-=this.bins[p95++]
    return {frames:this.count,ms:this.ms,fps:1000*this.count/this.ms,p95,slow:this.slow}
  }
}

export class FrameStats {
  private groups=new Map<string,{speed:number,saving:boolean,all:Intervals,fight:Intervals}>()
  private last?:number
  private warmup=3000
  private speed=1
  private saving=false
  private fight=false

  interrupt() {this.last=undefined}

  // Associate each rAF interval with the frame submitted at its start.
  // No capped simulation deltas or paused/background time enter the data.
  sample(now:number,speed:number,fight:boolean,saving=false) {
    const elapsed=this.last===undefined ? 0 : now-this.last
    if(elapsed>0) {
      if(this.warmup>0) this.warmup-=elapsed
      else if(speed===this.speed && saving===this.saving) {
        const key=speed+(saving?'s':'')
        let pair=this.groups.get(key)
        if(!pair) {
          pair={speed,saving,all:new Intervals(),fight:new Intervals()}
          this.groups.set(key,pair)
        }
        pair.all.add(elapsed)
        if(this.fight) pair.fight.add(elapsed)
      }
    }
    this.speed=speed
    this.saving=saving
    this.fight=fight
    this.last=now
  }

  report() {
    return [...this.groups.values()].map(pair=>({speed:pair.speed,saving:pair.saving,all:pair.all.summary()!,fight:pair.fight.summary()}))
  }

  panel(expand=false) {
    const row=(name:string,value:ReturnType<Intervals['summary']>)=>value
      ? `<tr><th>${name}</th><td>${value.fps.toFixed(1)}</td><td>${value.p95>1000?'&gt;1000':value.p95}</td><td>${value.slow}</td><td>${value.frames}</td></tr>`
      : `<tr><th>${name}</th><td colspan="4">等待团战样本</td></tr>`
    const rows=this.report().map(({speed,saving,all,fight})=>{
      const label=(saving?'省电 ':'')+speed+'× '
      return row(label+'全局',all)+row(label+'团战',fight)
    }).join('')
    return `<details class="frame-stats" ${expand?'open':''}><summary>10V10 性能统计</summary>
      ${rows?`<table><thead><tr><th>场景</th><th>FPS</th><th>P95 ms</th><th>&gt;50 ms</th><th>总帧</th></tr></thead><tbody>${rows}</tbody></table>`:'<p>开局预热中，3 秒后开始采样。</p>'}
      <p>按实际绘制战场的动画回调计时。团战要求双方各至少 3 人同屏，且有英雄在最近 1 秒内对敌方英雄造成伤害。</p>
    </details>`
  }
}
