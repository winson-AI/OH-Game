import { expect, test } from '@playwright/test'

test.use({reducedMotion:'reduce'})

test.beforeEach(async ({page})=>{
  page.on('pageerror',error=>{ throw error })
  await page.goto('/')
  await page.locator('.sound').click()
})

test('lobby accepts physical or logical keys and returns from confirmed settings ready to launch',async ({page})=>{
  const preview=page.locator('.ability[aria-pressed=true] kbd')
  await page.keyboard.press('Control+e')
  await expect(preview).toHaveText('Q')
  await page.evaluate(()=>{
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyE',key:'Unidentified'}))
  })
  await expect(preview).toHaveText('E')
  await page.evaluate(()=>{
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'Unidentified',key:'r'}))
  })
  await expect(preview).toHaveText('R')
  await page.locator('.mode').click()
  await page.locator('[data-size="3"]').click()
  await page.locator('.confirm-mode').press('Enter')
  await expect(page.locator('.start')).toBeFocused()
  await page.keyboard.press('NumpadEnter')
  await expect(page.locator('.scene')).toBeFocused()
  await expect(page.locator('.line-status .guide-face')).toHaveCount(4)
})

test('small mouse-only windows keep combat shortcuts accessible without a touch stick',async ({page})=>{
  await page.locator('.start').click()
  for(const [width,height] of [[760,560],[400,400],[480,720],[960,610]]) {
    await page.setViewportSize({width,height})
    // A resize cancels held casts. Wait for the game to draw the new viewport
    // before checking hit targets or sending the next key.
    await expect(page.locator('.scene')).toHaveJSProperty('width',width)
    await expect(page.locator('.scene')).toHaveJSProperty('height',height)
    await expect(page.locator('.joystick')).toBeHidden()
    await expect(page.locator('.combat kbd:visible')).toHaveText(['Q','E','R','J','K','F','T'])
    const hitTargets=await page.locator('.combat button').evaluateAll(buttons=>buttons.map(button=>{
      const r=button.getBoundingClientRect()
      return r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
        button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }))
    expect(hitTargets).toEqual(Array(7).fill(true))
  }
  await page.keyboard.press('q')
  await expect(page.locator('.spell b').first()).not.toBeEmpty()
})

test('10v10 live drawer clears the toolbar and replaces the hint in short desktop windows',async ({page})=>{
  await page.locator('.mode').click()
  await page.locator('[data-size="10"]').click()
  await page.locator('[data-spectator="true"]').click()
  await page.locator('.confirm-mode').click()
  await page.keyboard.press('Enter')
  await page.keyboard.press('i')
  for(const [width,height] of [[850,560],[625,575],[400,400],[1024,576]]) {
    await page.setViewportSize({width,height})
    await expect(page.locator('.live-stats')).toBeVisible()
    await expect(page.locator('.watch-tip')).toBeHidden()
    const tools=(await page.locator('.battle-tools').boundingBox())!
    const toggle=(await page.locator('.live-toggle').boundingBox())!
    expect(toggle.y).toBeGreaterThanOrEqual(tools.y+tools.height)
  }
  await page.locator('.pause').click()
  await expect(page.locator('dialog')).toContainText('观战暂停')
})

test('pause and exit headings stay on one line clear of the close button',async ({page})=>{
  for(const watching of [false,true]) {
    if(watching) await page.locator('.watch-toggle').click()
    await page.locator('.start').click()
    await page.keyboard.press('Escape')
    for(const exiting of [false,true]) {
      if(exiting) await page.locator('.quit').click()
      const heading=page.locator('dialog.compact h2')
      const mode=watching?'观战':'对战'
      await expect(heading).toHaveText(exiting?'退出'+mode:mode+'暂停')
      await page.evaluate(()=>document.fonts.ready)
      for(const [width,height] of [[1024,645],[760,420],[320,600],[1366,820]]) {
        await page.setViewportSize({width,height})
        const bounds=await heading.evaluate(title=>{
          const range=document.createRange()
          range.selectNodeContents(title)
          const close=document.querySelector('.compact .close')!.getBoundingClientRect()
          return {lines:range.getClientRects().length,clear:title.getBoundingClientRect().right<=close.left}
        })
        expect(bounds).toEqual({lines:1,clear:true})
      }
    }
    await page.locator('.return').click()
  }
})
