import { finishObservation } from './advance.ts'
import { expect,test,type Page } from '@playwright/test'

test.beforeEach(async({page})=>{
  page.on('pageerror',error=>{throw error})
  page.on('console',msg=>{if(msg.type()==='error') throw new Error(msg.text())})
  await page.goto('/')
  await page.locator('.sound').click()
})

async function capture(page:Page,name:string) {
  if(process.env.SAVE_PLAYTEST) await page.screenshot({path:`docs/playtest/${name}.jpg`,quality:91,animations:'disabled'})
}

const formats=[1,3,5,10] as const
type Size=typeof formats[number]
const blueTactic=(size:Size)=>size===1?'困难 · 追击':size===3?'困难 · 控野':'困难 · 抱团'

async function setup(page:Page,size:Size) {
  await page.locator('.mode').click()
  await page.locator(`[data-size="${size}"]`).click()
  await page.locator('[data-spectator="true"]').click()
  await page.locator('.edit-plan').click()
  const team=(n:number)=>page.locator(`.plan-sides [data-side="${n}"]`)
  const blue=team(0),red=team(1)
  for(const side of [blue,red]) await expect(side.locator('[data-hero-slot]')).toHaveCount(size)
  if(size===1) {
    for(const side of [blue,red]) {
      await expect(side.locator('[data-role-slot]')).toHaveValue('mid')
      await expect(side.locator('[data-role-slot]')).toBeDisabled()
    }
  } else {
    await blue.locator('[data-hero-slot="0"]').selectOption('2')
    await expect(blue.locator('[data-hero-slot="1"]')).toHaveValue('0')
    await blue.locator('[data-role-slot="0"]').selectOption('mid')
    await expect(blue.locator('[data-role-slot="1"]')).toHaveValue('top')
    const bot=await red.locator('[data-role-slot]').evaluateAll(els=>els.findIndex(el=>(el as HTMLSelectElement).value==='bot'))
    expect(bot).toBeGreaterThan(0)
    await red.locator('[data-role-slot="0"]').selectOption('bot')
    await expect(red.locator('[data-role-slot]').nth(bot)).toHaveValue('top')
  }
  await blue.locator('[data-hero-slot="0"]').selectOption('9')
  await red.locator('[data-hero-slot="0"]').selectOption('8')
  if(size!==1) await red.locator('[data-hero-slot="1"]').selectOption('4')
  if(size===10) {
    for(const side of [blue,red]) {
      await side.locator('[data-role-slot="9"]').selectOption('jungle')
      const values = (attr:string)=>side.locator(attr).evaluateAll(els=>els.map(el=>(el as HTMLSelectElement).value))
      expect(new Set(await values('[data-hero-slot]')).size).toBe(10)
      expect((await values('[data-role-slot]')).sort()).toEqual(['bot','bot','jungle','jungle','mid','mid','support','support','top','top'])
    }
  }
  await blue.locator('[data-difficulty]').selectOption('hard')
  await blue.locator('[data-tactic]').selectOption(size<=3?'hunt':'group')
  await red.locator('[data-difficulty]').selectOption('easy')
  await red.locator('[data-tactic]').selectOption('siege')
  if(page.viewportSize()!.width>1000) await capture(page,'draft-'+size)
  await page.locator('.save-plan').click()
  await expect(page.locator('h1')).toHaveText('澜灯')
  if(size!==1) await expect(page.locator('.mode')).toContainText('中路')
  await expect(page.locator('.start')).toHaveText('开始观战')
}

test('edit, cancel, persist and isolate custom teams by size and mode',async({page})=>{
  await page.setViewportSize({width:1366,height:820})
  await setup(page,5)
  await capture(page,'draft-home')
  await page.locator('.custom-plan').click()
  await page.locator('.reset-plan').click()
  await expect(page.locator('[data-difficulty]').first()).toHaveValue('normal')
  await page.locator('.cancel-plan').click()
  await page.reload()
  await page.locator('.watch-toggle').click()
  await expect(page.locator('h1')).toHaveText('澜灯')
  await page.locator('.custom-plan').click()
  await expect(page.locator('[data-difficulty]').first()).toHaveValue('hard')
  await expect(page.locator('[data-tactic]').last()).toHaveValue('siege')
  await page.locator('.cancel-plan').click()
  await page.locator('.mode').click()
  await page.locator('[data-size="3"]').click()
  await page.locator('.edit-plan').click()
  await expect(page.locator('[data-difficulty]').first()).toHaveValue('normal')
  await page.locator('.cancel-plan').click()
  await page.locator('[data-spectator="false"]').click()
  await page.locator('.confirm-mode').click()
  await expect(page.locator('.custom-plan')).toBeHidden()
  await page.locator('.start').click()
  await expect(page.locator('.combat')).toBeVisible()
  await expect(page.locator('.live-toggle,.kill-feed')).toHaveCount(0)
})

for(const size of formats) test(`${size}v${size} custom AI teams report income, gear, damage and kills during live play`,async({page})=>{
  await page.setViewportSize({width:1366,height:820})
  await setup(page,size)
  await page.locator('.start').click()
  await expect(page.locator('.watch-face')).toHaveCount(size*2)
  await expect(page.locator('.watch-face.side-0').first()).toHaveAttribute('title','蓝方澜灯 · 中路')
  await expect(page.locator('.watch-face.side-1').first()).toHaveAttribute('title',size===1?'红方焰钧 · 中路':'红方焰钧 · 下路')
  await page.locator('.watch-face.side-1').last().click()
  await expect(page.locator('.camera-info')).toContainText('红方')
  await page.locator('.mini').click()
  await expect(page.locator('.lens')).toHaveText('自由镜头')
  await page.locator('.director').click()
  await page.locator('[data-speed="4"]').click()
  await page.keyboard.press('i')
  const panel=page.locator('.live-stats')
  await expect(panel).toBeVisible()
  await expect(panel.locator('.live-row')).toHaveCount(size*2)
  await expect(panel.locator('.live-team').first()).toContainText(blueTactic(size))
  await expect(panel.locator('.live-team').last()).toContainText('简单 · 推塔')
  const income=panel.locator('.live-total').first()
  const start=Number(await income.innerText())
  await expect.poll(async()=>Number(await income.innerText())).toBeGreaterThan(start)
  await expect(page.locator('.team-economy').first()).not.toHaveText('0')
  // The three-slot feed can turn over between Playwright's polling attempts
  // in a 4x team fight. Check the rendered banner on each animation frame.
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.kill-feed .kill-entry strong'))
    .some(label=>label.textContent==='首杀' && label.getClientRects().length>0),undefined,
    {polling:'raf',timeout:15000})
  await capture(page,`economy-${size}`)
  await panel.locator('[data-metric="heroDamage"]').click()
  await expect(panel.locator('.live-total')).not.toHaveText(['0','0'])
  await capture(page,`damage-${size}`)
  await panel.locator('[data-metric="taken"]').click()
  await expect(panel.locator('.live-total').first()).not.toHaveText('0')
  await panel.locator('[data-metric="gear"]').click()
  const gear=panel.locator('.live-item').first()
  await expect(gear).toBeVisible({timeout:12000})
  await gear.click()
  await expect(panel.locator('.live-note')).toContainText(' · ')
  await capture(page,`gear-${size}`)
  await panel.locator('[data-metric="towerDamage"]').click()
  await expect(panel.locator('.live-total')).not.toHaveText(['0','0'],{timeout:22000})
  await page.keyboard.press('Tab')
  await expect(page.locator('.team-row')).toHaveCount(size*2)
  if(size===1) {
    await expect(page.locator('.camp-status,.battle-build')).toHaveCount(0)
    await expect(page.locator('.teams')).not.toContainText(/undefined|NaN|上路|下路/)
  }
  await page.locator('.kill-history summary').click()
  await expect(page.locator('.kill-history .kill-entry').last()).toContainText('首杀')
  await page.locator('.final-stats summary').click()
  await expect(page.locator('.final-teams table')).toHaveCount(2)
  await page.keyboard.press('Tab')
  await page.locator('.live-toggle').click()
  await expect(panel).toBeHidden()
})

test.describe('touch',()=>{
  test.use({hasTouch:true,isMobile:true,viewport:{width:390,height:844}})
  test('edit a five person lineup and inspect the live panel on a phone-sized viewport',async({page})=>{
    await page.locator('.watch-toggle').tap()
    await page.locator('.custom-plan').tap()
    await page.locator('.plan-editor select[data-tactic]').last().selectOption('group')
    await capture(page,'draft-mobile')
    await page.locator('.save-plan').tap()
    await page.locator('.start').tap()
    await page.locator('[data-speed="4"]').tap()
    await page.locator('.live-toggle').tap()
    await page.locator('[data-metric="heroDamage"]').tap()
    await expect(page.locator('.kill-feed .kill-entry').first()).toBeVisible({timeout:12000})
    await capture(page,'live-mobile')
    const feed=(await page.locator('.kill-feed').boundingBox())!
    const drawer=(await page.locator('.live-stats').boundingBox())!
    expect(drawer.y).toBeGreaterThan(feed.y+feed.height)
    expect(drawer.y).toBeGreaterThan(422)
    for(const selector of ['.live-stats','.broadcast','.camera-bar']){
      const el=page.locator(selector)
      expect(await el.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThan(2)
      const rect=(await el.boundingBox())!
      expect(rect.x).toBeGreaterThanOrEqual(0)
      expect(rect.x+rect.width).toBeLessThanOrEqual(390)
    }
    await page.locator('.live-toggle').tap()
    await expect(page.locator('.live-stats')).toBeHidden()
  })
})

for(const size of formats) test(`${size}v${size} custom teams finish, retain tactics, account for every kill and can replay`,async({page})=>{
  await page.setViewportSize({width:960,height:580})
  await setup(page,size)
  await finishObservation(page)
  await expect(page.locator('dialog.result h2')).toHaveText(/^(红|蓝)方获胜$/)
  const metrics=page.locator('.frame-stats')
  if(size===10) {
    await expect(metrics).toHaveAttribute('open','')
    await expect(metrics.locator('tbody')).toContainText('团战')
    await expect(metrics.locator('td').first()).toHaveText(/^\d+\.\d$/)
  } else await expect(metrics).toHaveCount(0)
  await page.setViewportSize({width:1366,height:860})
  await expect(page.locator('.team-row')).toHaveCount(size*2)
  await expect(page.locator('.end-note')).toContainText(size+'V'+size+' 全 AI 观战')
  await expect(page.locator('.teams')).toContainText('水晶 0%')
  await expect(page.locator('dialog')).not.toContainText(/undefined|NaN/)
  if(size===1||size===10) await capture(page,`watch-result-${size}`)
  await page.locator('.final-stats summary').click()
  await expect(page.locator('.final-stats')).toContainText(blueTactic(size))
  await expect(page.locator('.final-stats')).toContainText('简单 · 推塔')
  await expect(page.locator('.final-gear')).toHaveCount(size*2)
  for(const side of [0,1]){
    const totals=page.locator(`.final-stats [data-side="${side}"] tfoot td`)
    await expect(totals).toHaveCount(4)
    const sums=(await totals.allInnerTexts()).map(Number)
    const players=await page.locator(`.final-stats [data-side="${side}"] tbody tr:has(th)`).evaluateAll(rows=>
      rows.map(r=>Array.from(r.querySelectorAll('td'),c=>Number(c.textContent))))
    expect(players).toHaveLength(size)
    expect(sums).toEqual(sums.map((_,i)=>players.reduce((sum,row)=>sum+row[i],0)))
    expect(sums[0]).toBeGreaterThan(0)
    expect(sums[1]).toBeGreaterThan(0)
    expect(sums[2]).toBeGreaterThan(0)
    expect(sums[0]).toBe(Number(await page.locator('.team-economy').nth(side).textContent()))
  }
  await page.locator('.final-stats').scrollIntoViewIfNeeded()
  await capture(page,`final-draft-${size}`)
  await page.locator('.kill-history summary').click()
  const log=page.locator('.kill-history')
  await expect(log.locator('.kill-entry strong').filter({hasText:'首杀'})).toHaveCount(1)
  for(const side of [0,1]){
    const score=Number(await page.locator('.broadcast strong').nth(side).innerText())
    await expect(log.locator(`.kill-entry.faction-${side}`)).toHaveCount(score)
  }
  await page.locator('.again').click()
  await expect(page.locator('.watch-face.side-1').first()).toHaveAttribute('title',size===1?'红方焰钧 · 中路':'红方焰钧 · 下路')
  await expect(page.locator('.kill-feed')).toBeEmpty()
  await page.locator('.live-toggle').click()
  await expect(page.locator('.live-team').first()).toContainText(blueTactic(size))
  await page.reload()
  await page.locator('.records-btn').click()
  await expect(page.locator('.match')).toContainText(size+'V'+size+' 观战')
  await page.locator('[data-history="play"]').click()
  await expect(page.locator('.match')).toHaveCount(0)
})
