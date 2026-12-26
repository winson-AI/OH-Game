// Only throttle drawing. Input and simulation continue at callback cadence.
export class RenderPacing {
  private last?:number
  private span=0
  private frames=0
  private late=0
  private slow=0
  private healthy=0
  private reduced=false
  private constrained=false
  saving=false

  get light() {return this.saving || this.reduced}
  get lowResolution() {return this.constrained}

  reset(saving=this.saving) {
    if(saving!==this.saving) this.constrained=this.reduced=false
    this.saving=saving
    this.last=undefined
    this.healthy=this.span=this.frames=this.late=this.slow=0
  }

  draw(now:number) {
    if(this.saving) {
      // Anchor to the last actual draw. After a missed vsync an absolute
      // deadline can alternate one- and three-vsync draws on a 60 Hz panel.
      // Tolerate callback jitter but never catch up with a 16 ms redraw.
      if(this.last!==undefined && now-this.last<1000/30-4) return false
    }
    const ms=this.last===undefined?0:now-this.last
    this.last=now
    if(ms<=0) return true
    this.span+=ms
    this.frames++
    if(ms>24) this.late++
    if(ms>50) this.slow++
    if(this.span>=2000) {
      // Give the lighter scene a full window before reducing 3D pixels.
      // A single shader compilation or stall must not trigger either step.
      if(this.light && this.slow>=4 && this.slow>=this.frames*.5) this.constrained=true
      if(!this.saving && this.late>=4 && this.late>=this.frames*.12) this.reduced=true
      const missed=this.saving ? this.slow : this.late
      this.healthy=missed<=this.frames*.03 ? this.healthy+1 : 0
      if(this.healthy>=5) {
        if(this.constrained) this.constrained=false
        else this.reduced=false
        this.healthy=0
      }
      this.span=this.frames=this.late=this.slow=0
    }
    return true
  }
}
