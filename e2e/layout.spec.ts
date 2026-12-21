import { expect, test, type Page } from '@playwright/test'

test.use({reducedMotion:'reduce'})
test.beforeEach(async ({page})=>{
  page.on('pageerror', error=>{throw error})
  await page.goto('/')
  await page.locator('.sound').click()
  await page.locator('.mode').click()
  await page.locator('[data-size="10"]').click()
  await page.locator('.confirm-mode').click()
})

const player = '.mini,.rally,.shop,.scoreboard,.line-status,.battle-tools,.joystick,.combat button,.objective'
const observer = '.mini,.broadcast,.battle-tools,.live-toggle,.live-stats,.camera-bar,.camera-info'
const selection = '.logo,header nav,.utilities,.abilities,.skill-details,.read-guide,.card,.mode,.prepare,.watch-toggle,.start'

async function checkLayout(page:Page, selectors:string) {
  const problems=await page.locator(selectors).evaluateAll(elements=>{
    const css=getComputedStyle(document.documentElement)
    const inset=(side:string)=>parseFloat(css.getPropertyValue('--safe-'+side))
    const boxes=elements.map(el=>({box:el.getBoundingClientRect(),name:el.classList[0]||el.tagName}))
      .filter(({box})=>box.width && box.height)
    const errors:string[]=[]
    for(const [i,{box:a,name}] of boxes.entries()) {
      if(a.left<inset('left')-.5 || a.right>innerWidth-inset('right')+.5 ||
         a.top<inset('top')-.5 || a.bottom>innerHeight-inset('bottom')+.5) errors.push(name+' outside safe area')
      for(const {box:b,name:other} of boxes.slice(0,i)) {
        if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
           Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1) errors.push(name+' overlaps '+other)
      }
    }
    return errors
  })
  expect(problems,JSON.stringify(page.viewportSize())).toEqual([])
}

test.describe('phone rotation',()=>{
  test.use({hasTouch:true,isMobile:true,deviceScaleFactor:2,viewport:{width:360,height:800}})

  test('ten heroes and player controls fit around the cutout after rotation',async({page})=>{
    const cdp=await page.context().newCDPSession(page)
    const rotate=async (width:number,height:number)=>{
      const insets=width>height ? {left:36,right:36,top:0,bottom:18} : {left:0,right:0,top:32,bottom:20}
      await page.setViewportSize({width,height})
      await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets})
      await expect(page.locator('html')).toHaveCSS('--safe-bottom',insets.bottom+'px')
    }
    await rotate(360,800)
    await expect(page.locator('.card')).toHaveCount(10)
    const last=page.locator('.card').last()
    expect((await last.boundingBox())!.width).toBeGreaterThanOrEqual(44)
    await last.tap()
    await checkLayout(page,selection)
    await rotate(800,360)
    await expect(last).toHaveAttribute('aria-pressed','true')
    await checkLayout(page,selection)
    await page.locator('.start').tap()
    await expect(page.locator('.line-status .guide-face')).toHaveCount(18)
    await expect(page.locator('.joystick')).toBeVisible()
    await expect(page.locator('.objective')).toBeVisible()
    await checkLayout(page,player)
    await rotate(640,360)
    await checkLayout(page,player)
    await rotate(390,844)
    await checkLayout(page,player)
    await page.locator('.spell').first().tap()
    await expect(page.locator('.spell b').first()).not.toBeEmpty()
    await page.locator('.shop').tap()
    await expect(page.locator('.store')).toBeVisible()
    await rotate(844,390)
    await page.locator('.continue').tap()
    await checkLayout(page,player)
  })

  test('live data and selected 10v10 target survive rotation together',async({page})=>{
    await page.locator('.watch-toggle').tap()
    await checkLayout(page,selection+',.custom-plan')
    await page.locator('.start').tap()
    const target=page.locator('.watch-face.side-1').last()
    await target.tap()
    await page.locator('.live-toggle').tap()
    for(const [width,height] of [[360,800],[800,360],[844,390],[390,844]]) {
      await page.setViewportSize({width,height})
      // A slow GPU may switch to the light preset between rotations. Check
      // both dimensions in one frame so that a mixed or stale size fails.
      const scene=page.locator('.scene')
      await expect(scene).toHaveCSS('width',width+'px')
      await expect(scene).toHaveCSS('height',height+'px')
      await expect.poll(()=>scene.evaluate((canvas:HTMLCanvasElement)=>
        [1.5,1.15].some(scale=>canvas.width===Math.round(innerWidth*scale) &&
          canvas.height===Math.round(innerHeight*scale)))).toBe(true)
      await expect(target).toHaveAttribute('aria-pressed','true')
      await expect(page.locator('.live-stats')).toBeVisible()
      await checkLayout(page,observer)
      const last=page.locator('.live-row').last()
      await last.scrollIntoViewIfNeeded()
      await expect(last).toBeInViewport()
    }
    await page.locator('.watch-face.side-0').last().tap()
    await expect(page.locator('.camera-info')).toContainText('蓝方')
  })
})

test('observer rotation drops a stale drag and keeps the keyboard camera usable',async({page})=>{
  await page.locator('.watch-toggle').click()
  await page.locator('.start').click()
  await page.mouse.move(640,370)
  await page.mouse.down()
  await page.setViewportSize({width:920,height:550})
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  await page.mouse.move(520,260)
  await page.mouse.up()
  await expect(page.locator('.director')).toHaveAttribute('aria-pressed','true')
  await page.keyboard.down('w')
  await expect(page.locator('.lens')).toHaveText('自由镜头')
  await page.keyboard.up('w')
  await page.keyboard.press('c')
  await expect(page.locator('.director')).toHaveAttribute('aria-pressed','true')
})

test('resizing the desktop window keeps the minimap off the team score',async({page})=>{
  await page.locator('.start').click()
  for(const [width,height] of [[700,600],[780,580],[1024,1024],[1280,720]]) {
    await page.setViewportSize({width,height})
    await expect(page.locator('.mini')).toBeVisible()
    await checkLayout(page,player+',.instructions')
  }
  await page.locator('.scoreboard').click()
  await expect(page.locator('.team-row')).toHaveCount(20)
})
