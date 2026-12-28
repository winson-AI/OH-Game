import {test, expect, type Page} from '@playwright/test'
import {finishObservation} from './advance.ts'

async function choose(page:Page,size:number,watch=false) {
  await page.locator('.mode').click()
  await page.locator(`[data-size="${size}"]`).click()
  await page.locator(`[data-spectator="${watch}"]`).click()
  await page.locator('.confirm-mode').click()
}

test.beforeEach(async({page})=>{
  page.on('pageerror',err=>{throw err})
  await page.goto('/')
  await page.locator('.sound').click()
})

for(const size of [1,3,5,10]) test(`${size}v${size} inspects each hero separately and respects fog`,async({page})=>{
  await choose(page,size)
  await page.locator('.start').click()
  const peek=page.locator('.hero-flyout .hero-report')
  await page.keyboard.press('i')
  await expect(peek).toBeVisible()
  await expect(peek.locator('.report-who')).toContainText('我')
  await expect(peek.locator('.report-kda b')).toHaveText('0 / 0 / 0')
  await expect(peek.locator('dd')).toHaveCount(9)
  await expect(peek.locator('[data-stat=defense]')).toHaveText('0% / 0%')
  const income=peek.locator('[data-stat=earned]')
  await expect(income).not.toHaveText(await income.innerText(),{timeout:3500})
  await page.keyboard.press('Escape')
  await expect(peek).toBeHidden()
  await expect(page.locator('dialog')).toBeHidden()
  await page.keyboard.press('Tab')
  const card=page.locator('.team-board .hero-report')
  const rows=page.locator('.teams .team-row')
  await expect(rows).toHaveCount(size*2)
  await expect(card).toHaveAttribute('data-side','0')
  await page.keyboard.press('ArrowLeft')
  await expect(card).toHaveAttribute('data-side','1')
  await rows.nth(size).click()
  await expect(card).toHaveAttribute('data-hero-id',(await rows.nth(size).getAttribute('data-inspect'))!)
  if(size!==1){
    await expect(card.locator('.report-note')).toContainText('视野外')
    await expect(card.locator('dd')).toHaveText(Array(9).fill('—'))
    await expect(page.locator('.battle-build')).toBeHidden()
  } else {
    await expect(card.locator('[data-stat=attack]')).toHaveText(/^\d+$/)
  }
  await rows.first().click()
  await expect(card).toHaveAttribute('data-side','0')
  await expect(card.locator('[data-stat=gold]')).toHaveText(/^\d+$/)
  await page.keyboard.press('Tab')
  await expect(page.locator('dialog')).toBeHidden()
})

test('free camera has no automatic pick and opens the selected side with matching gear',async({page})=>{
  await choose(page,3,true)
  await page.locator('.start').click()
  await page.locator('.mini').click()
  await page.keyboard.press('Tab')
  const card=page.locator('.team-board .hero-report')
  await expect(card).toBeHidden()
  await expect(page.locator('.teams [aria-pressed=true]')).toHaveCount(0)
  await page.locator('.team-row').last().click()
  await expect(card).toBeVisible()
  await expect(card).toHaveAttribute('data-side','1')
  await expect(page.locator('.battle-build')).toContainText('红方')
  await page.locator('.team-row').first().click()
  await expect(page.locator('.battle-build')).toContainText('蓝方')
})

test('same hero on opposing teams has independent live stats and the match continues',async({page})=>{
  await choose(page,10,true)
  await page.locator('.start').click()
  await page.locator('.live-toggle').click()
  const panel=page.locator('.live-stats')
  const who=(side:number)=>panel.locator(`.live-team[data-side="${side}"] .live-row[data-hero="0"]`)
  const card=panel.locator('.hero-report')
  for(const side of [1,0]) {
    const row=who(side)
    await row.locator('[data-peek]').click()
    await expect(card.locator('.report-who')).toContainText('照夜')
    await expect(card).toHaveAttribute('data-side',String(side))
    await expect(card).toHaveAttribute('data-hero-id',(await row.getAttribute('data-unit'))!)
    const clock=page.locator('.broadcast time')
    await expect(clock).not.toHaveText(await clock.innerText())
    await panel.locator('.live-back').click()
    await expect(panel.locator('.live-scroll')).toBeVisible()
  }
})

test('finished matches retain the roster and the same damage totals after reload',async({page})=>{
  await choose(page,3,true)
  await finishObservation(page)
  const result=page.locator('dialog.result')
  await expect(result).toBeVisible()
  const card=result.locator('.hero-report')
  const saved=new Map<string,string[]>()
  const rows=result.locator('.team-row')
  const credits=await result.locator('.kill-assists').evaluateAll(items=>items.map(item=>({
    side:item.parentElement!.classList.contains('faction-0')?'0':'1',
    names:item.textContent!.replace(/^助攻\s*/,'').split('、'),
  })))
  expect(credits.length).toBeGreaterThan(0)
  for(const row of await rows.all()) {
    await row.click()
    const id=(await row.getAttribute('data-inspect'))!
    await expect(card).toHaveAttribute('data-hero-id',id)
    const stats=await card.locator('.report-kda b,dd').allTextContents()
    const side=await card.getAttribute('data-side')
    const name=await card.locator('.report-who b').innerText()
    expect(Number(stats[0].split('/')[2])).toEqual(credits.filter(c=>c.side===side&&c.names.includes(name)).length)
    saved.set(id,stats)
  }
  expect(saved.size).toBe(6)
  expect([...saved.values()].some(v=>Number(v[4])>0)).toBeTruthy()
  await page.reload()
  await page.locator('.records-btn').click()
  await page.locator('.saved-report summary').click()
  const detail=page.locator('.saved-report .hero-report')
  const visited=new Set()
  for(let i=0;i<6;i++) {
    const id=(await detail.getAttribute('data-hero-id'))!
    visited.add(id)
    expect(await detail.locator('.report-kda b,dd').allTextContents()).toEqual(saved.get(id))
    await detail.locator('[data-cycle="1"]').click()
  }
  expect(visited.size).toBe(6)
})

test('old records without a detailed roster stay readable',async({page})=>{
  await page.evaluate(()=>localStorage.setItem('yunq.matches',JSON.stringify([{
    hero:0,enemy:3,time:140,date:1730000000000,won:true,kills:3,deaths:2,cs:14
  }])))
  await page.reload()
  await page.locator('.records-btn').click()
  await expect(page.locator('.match')).toContainText('3 击杀 · 2 阵亡')
  await expect(page.locator('.saved-report')).toHaveCount(0)
})

test.describe('phone',()=>{
  test.use({isMobile:true,hasTouch:true})
  test('all defense values fit above the 10v10 camera controls after rotation',async({page})=>{
    await page.setViewportSize({width:390,height:844})
    await choose(page,10,true)
    await page.locator('.start').tap()
    await page.locator('.live-toggle').tap()
    await page.locator('[data-peek]').first().tap()
    for(const [width,height] of [[390,844],[844,390],[320,568],[568,320],[740,360],[360,740]]) {
      await page.setViewportSize({width,height})
      const content=page.locator('.live-single')
      await expect(content.locator('[data-stat=defense]')).toBeInViewport({ratio:1})
      await expect.poll(()=>content.evaluate(el=>{
        const drawer=el.closest('.live-stats')!
        const panel=drawer.getBoundingClientRect()
        const note=el.querySelector('.report-note')!.getBoundingClientRect()
        const camera=document.querySelector('.camera-bar')!.getBoundingClientRect()
        return note.bottom<=panel.bottom && panel.bottom<=camera.top && drawer.scrollWidth<=drawer.clientWidth+1
      })).toBe(true)
    }
    await page.locator('.live-back').tap()
    await expect(page.locator('.live-scroll')).toBeVisible()
  })

  for(const [width,height] of [[844,390],[667,320],[390,844],[320,568]]) {
    test(`hero inspection clears the combat buttons at ${width} × ${height}`,async({page})=>{
      await page.setViewportSize({width,height})
      await choose(page,5)
      await page.locator('.start').tap()
      await page.locator('.hero-toggle').tap()
      const card=page.locator('.hero-flyout .hero-report')
      await expect(card).toBeInViewport()
      expect(await card.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1)
      for(const action of ['.tower-attack','.attack']) {
        await page.locator(action).tap({timeout:2000})
        await expect(page.locator('#status.show')).toContainText(action==='.tower-attack'?'敌塔或水晶':'敌人或野怪')
      }
    })
  }
})
