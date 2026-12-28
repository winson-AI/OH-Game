import { expect, test, type Page } from '@playwright/test'

test.use({hasTouch:true,isMobile:true,viewport:{width:844,height:390}})
test.beforeEach(({page})=>{
  page.on('pageerror',error=>{throw error})
  // Exercise real WebGL submissions and context loss even on software
  // drivers that would otherwise select the WASM rasterizer.
  return page.addInitScript(()=>{
    WebAssembly.Module=new Proxy(WebAssembly.Module,{
      construct(){throw new WebAssembly.CompileError('testing WebGL fallback')}
    })
  })
})

async function expectFlat(page:Page) {
  await expect(page.locator('.scene')).toHaveAttribute('data-engine','2d')
  await expect(page.locator('canvas.arena-3d')).toHaveCount(0)
}

test('3D batches draw under touch controls and engine selection survives a new match',async({page})=>{
  // Observe actual nonempty submissions, even if the implementation switches
  // between indexed and unindexed geometry. A canvas alone can be blank.
  await page.addInitScript(()=>{
    const proto=WebGL2RenderingContext.prototype
    for(const name of ['drawArraysInstanced','drawElementsInstanced'] as const) {
      const draw=new Proxy(proto[name],{
        apply(target,gl:WebGL2RenderingContext,args) {
          const result=Reflect.apply(target,gl,args)
          const canvas=gl.canvas
          if(args.at(-1)>0 && canvas instanceof HTMLCanvasElement && !canvas.dataset.drawn)
            canvas.dataset.drawn='true'
          return result
        },
      })
      Object.assign(proto,{[name]:draw})
    }
  })
  await page.goto('/')
  const scene=page.locator('.scene'),layer=page.locator('canvas.arena-3d')
  await page.locator('.start').tap()
  await expect(scene).toHaveAttribute('data-engine','3d')
  await expect(layer).toBeVisible()
  await expect(layer).toHaveAttribute('data-drawn','true')
  await expect(layer).toHaveCSS('pointer-events','none')
  await page.locator('.rally').tap()
  await scene.tap()
  await expect(page.locator('.rally span')).toHaveText(/\d+s/)

  await page.locator('.pause').tap()
  await page.locator('[data-engine-choice="2d"]').tap()
  await page.locator('.continue').tap()
  await expectFlat(page)
  await page.locator('.pause').tap()
  await page.locator('.quit').tap()
  await page.locator('.return').tap()
  await page.locator('.watch-toggle').tap()
  await page.locator('.start').tap()
  await expectFlat(page)
  await page.locator('.pause').tap()
  await page.locator('[data-engine-choice="3d"]').tap()
  await page.locator('.continue').tap()
  await expect(scene).toHaveAttribute('data-engine','3d')
  await expect(layer).toHaveAttribute('data-drawn','true')
  await page.setViewportSize({width:390,height:844})
  await expect(layer).toHaveCSS('width','390px')
  await expect(layer).toHaveCSS('height','844px')
  await scene.tap()
  await expect(page.locator('.director')).toHaveAttribute('aria-pressed','false')
})

for(const failure of ['unavailable','lost']) test(`battle remains playable with WebGL2 ${failure}`,async({page})=>{
  if(failure==='unavailable') await page.addInitScript(()=>{
    const proto=HTMLCanvasElement.prototype
    proto.getContext=new Proxy(proto.getContext,{
      apply(target,canvas,args) {
        return args[0]==='webgl2'?null:Reflect.apply(target,canvas,args)
      },
    })
  })
  await page.goto('/')
  await page.locator('.start').tap()
  if(failure==='lost') {
    await expect(page.locator('.scene')).toHaveAttribute('data-engine','3d')
    await page.locator('canvas.arena-3d').evaluate((canvas:HTMLCanvasElement)=>{
      canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext()
    })
  }
  await expectFlat(page)
  await page.locator('.recall').tap()
  await expect(page.locator('.channel')).toBeVisible()
  await page.locator('.scene').tap()
  await page.locator('.mini').tap()
  const channel=page.locator('.channel')
  await expect(channel).not.toHaveText(await channel.innerText())
  await expect(channel).toBeVisible()
  const r=(await page.locator('.joystick').boundingBox())!
  await page.touchscreen.tap(r.x+r.width*.8,r.y+r.height*.5)
  await expect(page.locator('.channel')).toBeHidden()
})
