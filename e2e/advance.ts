import type { Page } from '@playwright/test'

export async function finishObservation(page:Page) {
  // Exercise the production 4x setting. Only drive requestAnimationFrame;
  // neither issue combat commands nor modify game state.
  await page.evaluate(async()=>{
    const original=window.requestAnimationFrame
    const queue:FrameRequestCallback[]=[]
    window.requestAnimationFrame=cb=>queue.push(cb)
    try {
      document.querySelector<HTMLButtonElement>('.start')!.click()
      document.querySelector<HTMLButtonElement>('[data-speed="4"]')!.click()
      let now=performance.now()
      for(let i=0;i<1300 && !document.querySelector('dialog.result');i++){
        now+=101
        queue.splice(0).forEach(callback=>callback(now))
        if(i%50===0) await new Promise<void>(resolve=>original(()=>resolve()))
      }
    } finally { window.requestAnimationFrame=original }
  })
}
