import { test, expect, type Page } from '@playwright/test'

// Exercise the minimap in screen space, independently of the game's inverse transform.
function clickTeamMap(page:Page,box:{x:number,y:number,width:number,height:number},x:number,y:number,button:'left'|'right'='left') {
  const u=.5+(x+y-4100)/5500, v=.5+(y-x+900)/5500
  return page.mouse.click(box.x+u*box.width,box.y+v*box.height,{button})
}

async function capture(page:Page,name:string) {
  if (process.env.SAVE_PLAYTEST) await page.screenshot({path:`docs/playtest/${name}.jpg`, quality:91, animations:'disabled'})
}

test.beforeEach(async ({ page }) => {
  page.on('pageerror', error => { throw error })
  page.on('console', message=>{ if(message.type()==='error') throw new Error(message.text()) })
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText('照夜')
})

test('select heroes, preview skills, use the guide and control a live match', async ({ page }) => {
  const item = (selector: string) => page.locator(selector)
  for (const [i, name] of ['照夜','烬羽','凝霜','磐岳','幽兰','沐歌','雷朔','弦月','焰钧','澜灯'].entries()) {
    await item('.card').nth(i).click()
    await expect(item('h1')).toHaveText(name)
    await expect(item('.abilities button')).toHaveCount(4)
    await item('.innate').click()
    await expect(item('.skill-details')).toContainText('被动技能')
    await expect.poll(() => item('.splash').evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(1000)
  }
  await page.keyboard.press('ArrowRight')
  await item('.ability').nth(1).click()
  await expect(item('.skill-details')).toContainText('踏月')
  await item('.read-guide').click()
  await expect(item('.combo')).toContainText('星罗')
  await expect(item('.passive')).toContainText('御风')
  await page.getByRole('button', {name:'操作说明'}).click()
  await expect(item('.control-list')).toContainText('Q E R')
  await page.keyboard.press('Escape')
  await item('.sound').click()
  await expect(item('.sound')).toHaveAttribute('aria-label','开启音效')
  await item('.start').click()
  await page.keyboard.down('d')
  await expect(item('time')).toHaveText('00:01')
  await page.keyboard.up('d')
  await page.mouse.click(800,350)
  await page.mouse.move(825,335)
  await page.keyboard.down('q')
  await expect(item('.spell').first()).toHaveClass(/aiming/)
  await page.keyboard.up('q')
  await expect(item('.spell b').first()).not.toBeEmpty()
  await page.keyboard.press('Space')
  await page.keyboard.press('Escape')
  await expect(item('dialog')).toContainText('对战暂停')
  const time = await item('time').innerText()
  await item('.learn').click()
  await expect(item('dialog')).toContainText('推塔要领')
  await item('.close').click()
  await expect(item('time')).toHaveText(time)
  await item('.continue').click()
  await page.keyboard.press('b')
  await expect(item('.item-list button')).toHaveCount(6)
  await expect(item('.item-list button').first()).toBeDisabled()
  await item('.continue').click()
  await item('.pause').click()
  await item('.quit').click()
  await item('.return').click()
  await item('.records-btn').click()
  await expect(item('dialog')).toContainText('尚无对战记录')
})

test('5v5 respects fog on HUD, protects inner towers, covers heroes and channels recall', async ({page})=>{
  await page.locator('.start').click()
  const mini=(await page.locator('.mini').boundingBox())!
  const move=(x:number,y:number)=>clickTeamMap(page,mini,x,y)
  await expect(page.locator('.foe .health')).toHaveText('视野外')
  await page.keyboard.press('Tab')
  await expect(page.locator('.teams h3').first()).toContainText('防御塔 9/9')
  await expect(page.locator('.defenses .intact')).toHaveCount(18)
  await expect(page.locator('.teams section').last().locator('.team-row').filter({hasText:'视野外'})).toHaveCount(5)
  // Each friendly side lane's second tower can see the adjacent buff camp.
  await expect(page.locator('.camp-status span')).toHaveText([
    '霜麒麟 · 100%', '赤金龙 · 待探查', '霜麒麟 · 待探查',
    '炎麒麟 · 100%', '玄渊龙王 · 待探查', '炎麒麟 · 待探查',
  ])
  await capture(page,'tower-status')
  await page.keyboard.press('Tab')
  await move(4770,1600)
  await expect(page.locator('.objective')).toContainText('高地塔')
  await move(3760,1600)
  await expect(page.locator('.objective')).toContainText('中路外塔')
  await move(1030,1020)
  await expect(page.locator('.field-status')).toHaveText('草丛 · 隐蔽',{timeout:9000})
  await page.locator('.recall').click()
  await expect(page.locator('.channel')).toBeVisible()
  await page.keyboard.press('a')
  await expect(page.locator('.channel')).not.toBeVisible()
  await expect(page.locator('.field-status')).toContainText('隐蔽')
  await page.keyboard.press('f')
  await expect(page.locator('.channel')).toBeVisible()
  await expect(page.locator('.channel')).toContainText(/2\.\d 秒/)
  await capture(page,'brush-recall')
  await expect(page.locator('.objective')).toContainText('回城成功',{timeout:7000})
  await expect(page.locator('.field-status')).toBeEmpty()
  await page.keyboard.press('b')
  await expect(page.locator('.suggested')).toContainText('锻星刃')
  await expect(page.locator('.item-list')).toContainText('饮霞佩')
  await expect(page.locator('.loadout')).toContainText('1 阶')
  await capture(page,'equipment')
})

test('save a per-hero loadout, check rune stats and cast a chosen summoner spell',async({page})=>{
  // Keep this persistence check independent of the host audio device.
  await page.locator('.sound').click()
  await page.locator('[data-hero="9"]').click()
  await expect(page.locator('.mode')).toContainText('中路')
  await capture(page,'landeng')
  await page.locator('.prepare').click()
  await page.locator('[data-talent="1"]').click()
  await page.locator('[data-rune="0-0"]').click()
  await page.locator('[data-rune="1-1"]').click()
  await page.locator('[data-rune="2-1"]').click()
  await capture(page,'preparation')
  await page.locator('.save-build').click()
  await page.reload()
  await expect(page.locator('.sound')).toHaveAttribute('aria-label','开启音效')
  await page.locator('[data-hero="9"]').click()
  await expect(page.locator('.prepare')).toContainText('回春')
  await page.locator('.prepare').click()
  await expect(page.locator('[data-rune="1-1"]')).toHaveAttribute('aria-pressed','true')
  await page.locator('.reset-build').click()
  await expect(page.locator('[data-talent="0"]')).toHaveAttribute('aria-pressed','true')
  await page.keyboard.press('Escape')
  await page.locator('.start').click()
  await expect(page.locator('.summon')).toContainText('回春')
  await page.keyboard.down('t')
  await expect(page.locator('.summon')).toHaveClass(/aiming/)
  await page.keyboard.up('t')
  await expect(page.locator('.summon b')).toHaveText(/3[5-8]/)
  await page.keyboard.press('Tab')
  await expect(page.locator('.battle-build')).toContainText('砺锋 / 汲露 / 星刻')
  await page.keyboard.press('Tab')
  await page.keyboard.press('b')
  await expect(page.locator('.loadout')).toContainText('冷却缩减 5%')
})

test('earn gold, buy materials and forge once with the new warrior', async ({page})=>{
  await page.locator('[data-hero="8"]').click()
  await expect(page.locator('h1')).toHaveText('焰钧')
  await capture(page,'yanjun')
  // Advance ordinary game frames until passive income pays for two parts and the fee.
  await page.evaluate(async () => {
    const original=window.requestAnimationFrame
    const queue:FrameRequestCallback[]=[]
    window.requestAnimationFrame=cb=>queue.push(cb)
    try {
      document.querySelector<HTMLButtonElement>('.start')!.click()
      let now=performance.now()
      for(let i=0;i<1290 && Number(document.querySelector('.shop b')!.textContent)<250;i++) {
        now+=101
        queue.splice(0).forEach(f=>f(now))
        if(i%60===0) await new Promise<void>(resolve=>original(()=>resolve()))
      }
      document.querySelector<HTMLButtonElement>('.shop')!.click()
    } finally { window.requestAnimationFrame=original }
  })
  await page.locator('[data-shop="forge"]').click()
  await expect(page.locator('[data-craft]')).toHaveCount(4)
  const recipe=page.locator('.forge section').filter({hasText:'浮光冠'})
  await expect(recipe.locator('[data-craft]')).toBeDisabled()
  await recipe.locator('[data-buy="0"]').click()
  await recipe.locator('[data-buy="2"]').click()
  await expect(recipe.locator('[data-craft]')).toBeEnabled()
  await capture(page,'forge')
  await recipe.locator('[data-craft]').click()
  await expect(recipe.locator('[data-craft]')).toHaveText('已合成')
  await expect(recipe.locator('[data-craft]')).toBeDisabled()
  await expect(page.locator('.forge section').filter({hasText:'踏风铃'}).locator('[data-buy="2"]')).toContainText('购买')
  await page.locator('.continue').click()
  await page.keyboard.press('Tab')
  await expect(page.locator('.battle-build')).toContainText('浮光冠')
})

test('choose a team lane, mark the jungle and see all ten heroes', async ({ page }) => {
  await expect(page.locator('.mode')).toContainText('5V5')
  await page.locator('[data-hero="6"]').click()
  await page.locator('.mode').click()
  for(const role of ['top','bot','mid','support','jungle']){
    await page.locator(`[data-role="${role}"]`).click()
    await expect(page.locator('.lineup .guide-face')).toHaveCount(5)
  }
  await capture(page,'jungle-map')
  await page.locator('.confirm-mode').click()
  await expect(page.locator('.mode')).toContainText('打野')
  await page.locator('.start').click()
  const map = (await page.locator('.mini').boundingBox())!
  await clickTeamMap(page,map,1450,980)
  await expect(page.locator('.summon')).toContainText('伏魔')
  await capture(page,'navigation')
  await page.keyboard.press('t')
  await expect(page.locator('.summon b')).toBeEmpty()
  await page.locator('.rally').click()
  await clickTeamMap(page,map,2500,980)
  await expect(page.locator('.rally')).toContainText(/\ds/)
  await page.keyboard.press('Tab')
  await expect(page.locator('.team-row')).toHaveCount(10)
  await expect(page.locator('.team-row.self')).toContainText('雷朔')
  await expect(page.locator('.camp-status span')).toHaveCount(6)
  await expect(page.locator('.camp-status')).toContainText('玄渊龙王')
  await page.keyboard.press('Tab')
  await expect(page.locator('dialog')).not.toBeVisible()
  await expect(page.locator('time')).toHaveText(/00:0[5-8]/,{timeout:10000})
  await capture(page,'scouting')
  for(const key of ['t','q','e','r'])await page.keyboard.press(key)
  await expect(page.locator('.summon b')).not.toBeEmpty()
  await expect(page.locator('.spell b').last()).not.toBeEmpty()
  await expect(page.locator('.shop b')).toHaveText(/^[6-9]\d$/,{timeout:6000})
  await expect(page.locator('.boon .blue')).toContainText('蓝')
  await page.locator('.scoreboard').click()
  await expect(page.locator('.camp-status span').first()).toContainText(/霜麒麟 · \d+s/)
})

test('navigate to red camp and rally at the river boss',async({page})=>{
  await page.locator('[data-hero="8"]').click()
  // Keep a jungler in the team and reserve the warrior's strike for the boss.
  await page.locator('.prepare').click()
  await page.locator('[data-talent="2"]').click()
  await page.locator('.save-build').click()
  await page.locator('.start').click()
  const map=(await page.locator('.mini').boundingBox())!
  const visit=(x:number,button:'left'|'right'='left')=>clickTeamMap(page,map,x,2220,button)
  await visit(1450)
  await expect(page.locator('time')).toHaveText(/00:0[6-8]/,{timeout:12000})
  await page.locator('.spell').first().click()
  await expect(page.locator('.boon .red')).toContainText('红',{timeout:9500})
  await capture(page,'red-buff')
  await visit(2500)
  await visit(2500,'right')
  await expect(page.locator('.rally')).toContainText(/\ds/)
  // Confirm that the player has actually reached the boss. The extended
  // jungle and the curved path around the red camp can change arrival time.
  await expect(page.locator('time')).toHaveText(/00:1[7-9]/,{timeout:12000})
  await page.locator('.spell').nth(1).click()
  await page.locator('.spell').last().click()
  await page.locator('.spell').first().click()
  await capture(page,'boss')
  await page.keyboard.press('Tab')
  await expect(page.locator('.camp-status .boss')).toContainText(/玄渊龙王 · \d{1,2}%/)
  await page.keyboard.press('Tab')
  await expect(page.locator('time')).toHaveText(/00:2[1-3]/,{timeout:9500})
  if(!await page.locator('.boon .boss').textContent()) await page.locator('.summon').click()
  await expect(page.locator('.boon .boss')).toContainText('龙王',{timeout:11500})
  await capture(page,'boss-victory')
})

for(const mode of ['duel','trio','team','squad'] as const) test(`full ${mode} match using ordinary inputs saves result and allows replay`, async ({ page }) => {
  // Software WebGL still draws thousands of full frames in this scenario.
  test.setTimeout(180_000)
  await page.setViewportSize({width:760,height:420})
  // Mute before selecting a mode, which can already play a cue.
  await page.locator('.sound').click()
  const size={duel:1,trio:3,team:5,squad:10}[mode]
  if(mode==='trio'||mode==='squad'){
    await page.locator('.mode').click()
    await page.locator(`[data-size="${size}"]`).click()
    await page.locator('.confirm-mode').click()
    await expect(page.locator('.mode')).toContainText(size+'V'+size)
  } else if(mode==='duel'){
    await page.locator('.mode').click()
    await page.locator('[data-mode="duel"]').click()
    await page.locator('.confirm-mode').click()
    await expect(page.locator('.mode')).toContainText('1V1')
    await expect(page.locator('.innate')).toBeHidden()
  }
  const result = await page.evaluate(async mode => {
    // Drive the animation clock deterministically. Leave the simulation and rendering intact.
    const nativeFrame = window.requestAnimationFrame
    const queue:FrameRequestCallback[] = []
    window.requestAnimationFrame = cb => queue.push(cb)
    const click = (selector:string) => document.querySelector<HTMLButtonElement>(selector)!.click()
    click('.start')
    let now = performance.now()
    const key = (code:string) => {
      for (const type of ['keydown','keyup']) window.dispatchEvent(new KeyboardEvent(type,{code}))
    }
    let bought = false
    // A full team build invests in movement for the longer route and armor
    // for the siege. Check its actual reduction on the result card below.
    const upgrades=mode==='team'?['1','4','2','5','6','3']:['1','2','3']
    // A 10v10 siege can still be attacking a live core at 7:30.
    const maxFrames = mode === 'squad' ? 9000 : 4500
    for (let i=0;i<maxFrames && !document.querySelector('dialog.result');i++) {
      if (i%5===0) {
        key('Space')
        if(mode==='team') {
          // Hold the combo until the opposing laner has a visible health bar.
          if(document.querySelector('.foe .health b')?.textContent?.includes('/')) {
            for(const k of ['KeyQ','KeyE','KeyR','KeyT']) key(k)
          }
        } else if(i>40) for (const k of ['KeyQ','KeyE','KeyR']) key(k)
        if(document.querySelector('.shop.affordable')) {
          if (!bought) {
            click('.shop')
            click('[data-buy="0"]')
            bought = !!document.querySelector('[data-buy="0"] small')?.textContent?.includes('1 / 5')
            click('.continue')
            // The resumed game has requested a fresh frame. Drop the pre-pause callback.
            queue.splice(0,queue.length-1)
          } else {
            for (const n of upgrades) key('Digit'+n)
          }
        }
      }
      now+=101
      queue.splice(0).forEach(f=>f(now))
      if(i%50===0) await new Promise<void>(resolve=>nativeFrame(()=>resolve()))
    }
    window.requestAnimationFrame = nativeFrame
    return {bought,title:document.querySelector('#modal-title')?.textContent}
  }, mode)
  expect(result).toEqual({bought:true,title:mode==='squad'?expect.stringMatching(/^(胜利|战败)$/):'胜利'})
  await expect(page.locator('.team-row')).toHaveCount(size*2)
  if(mode==='team') {
    await expect(page.locator('.result [data-stat=defense]')).toHaveText('28% / 0%')
    await expect(page.locator('.result [data-stat=taken]')).toHaveText(/^[1-9]\d*$/)
    await expect(page.locator('.result .kill-assists').first()).toContainText('助攻')
  }
  if(mode!=='duel'){
    const losingSide=page.locator('.teams section').nth(result.title==='胜利'?1:0)
    await expect(losingSide.locator('.defenses span').filter({hasNot:page.locator('.intact')}).first()).toBeVisible()
    await expect(losingSide.locator('h3')).toContainText('水晶 0%')
    await page.setViewportSize({width:1366,height:864})
    await capture(page,mode==='team'?'siege-result':mode+'-result')
  }
  await page.locator('.again').click()
  await expect(page.locator('.scene')).toBeVisible()
  await page.reload()
  await page.locator('.records-btn').click()
  await expect(page.locator('.match')).toHaveCount(1)
  await expect(page.locator('.match')).toContainText(result.title!)
  await expect(page.locator('.match')).toContainText('照夜')
  await expect(page.locator('.match')).toContainText(mode==='duel'?'1V1':size+'V'+size+' · 上路')
})

test('unavailable audio output does not interrupt selection or combat', async ({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(window,'AudioContext',{value:class {
      constructor(){ throw new DOMException('Audio device unavailable','NotSupportedError') }
    }})
  })
  await page.reload()
  await page.locator('[data-hero="9"]').click()
  await expect(page.locator('h1')).toHaveText('澜灯')
  await expect(page.locator('.sound')).toHaveAttribute('aria-label','开启音效')
  await page.locator('.start').click()
  await page.keyboard.press('q')
  await expect(page.locator('.spell b').first()).not.toBeEmpty()
})

test.describe('touch screen', () => {
  test.use({ hasTouch:true, isMobile:true, viewport:{width:390,height:844} })
  test('touch selection, joystick, ability, pause and resume', async ({page}) => {
    await page.locator('.sound').tap()
    await page.locator('[data-hero="2"]').tap()
    await expect(page.locator('h1')).toHaveText('凝霜')
    await page.locator('.prepare').tap()
    await page.locator('[data-talent="3"]').tap()
    await page.locator('.save-build').tap()
    await page.locator('.start').tap()
    await page.locator('.summon').tap()
    await expect(page.locator('.summon b')).not.toBeEmpty()
    const stick = page.locator('.joystick')
    const r = (await stick.boundingBox())!
    const cdp = await page.context().newCDPSession(page)
    const touch = async(type:'touchStart'|'touchMove'|'touchEnd', dx=0) =>
      cdp.send('Input.dispatchTouchEvent', {type,touchPoints:type==='touchEnd'?[]:[{x:r.x+r.width/2+dx,y:r.y+r.height/2}]})
    await touch('touchStart')
    await touch('touchMove',28)
    await expect(stick.locator('div')).toHaveAttribute('style',/translate/)
    await touch('touchEnd')
    await expect(stick.locator('div')).not.toHaveAttribute('style')
    await page.locator('.spell').first().tap()
    await expect(page.locator('.spell b').first()).not.toBeEmpty()
    await page.locator('.attack').tap()
    const recall=(await page.locator('.recall').boundingBox())!
    expect(recall.x+recall.width).toBeLessThan((await page.locator('.spell').first().boundingBox())!.x)
    expect(recall.x).toBeGreaterThan(r.x+r.width)
    await page.locator('.recall').tap()
    await expect(page.locator('.channel')).toBeVisible()
    await capture(page,'mobile-recall')
    await page.locator('.pause').tap()
    await expect(page.locator('dialog')).toBeVisible()
    await page.locator('.continue').tap()
    await expect(page.locator('dialog')).not.toBeVisible()
  })
})

