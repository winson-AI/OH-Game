// Only throttle drawing. Input and simulation continue at callback cadence.
export class RenderPacing {
  private last?:number
  private span=0
  private frames=0
  private late=0
  private healthy=0
  private reduced=false
  saving=false

  get light() {return this.saving || this.reduced}

  reset(saving=this.saving) {
    if(saving!==this.saving) this.reduced=false
    this.saving=saving
    this.last=undefined
    this.healthy=this.span=this.frames=this.late=0
  }

  draw(now:number) {
    if(this.saving) {
      // Anchor to the last actual draw. After a missed vsync an absolute
      // deadline can alternate one- and three-vsync draws on a 60 Hz panel.
      // Tolerate callback jitter but never catch up with a 16 ms redraw.
      if(this.last!==undefined && now-this.last<1000/30-4) return false
      this.last=now
      return true
    }
    const ms=this.last===undefined?0:now-this.last
    this.last=now
    if(ms<=0) return true
    this.span+=ms
    this.frames++
    if(ms>24) this.late++
    if(this.span>=2000) {
      // One isolated long frame must not reallocate the backing canvas.
      if(this.late>=4 && this.late>=this.frames*.12) this.reduced=true
      this.healthy=this.late<=this.frames*.03 ? this.healthy+1 : 0
      if(this.healthy>=5) this.reduced=false
      this.span=this.frames=this.late=0
    }
    return true
  }
}
