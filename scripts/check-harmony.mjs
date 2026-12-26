// Test the packaged web client with keyboard and mouse without an HTTP server.
// Native ArkWeb and the system Back button are verified separately on device.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium, expect } from '@playwright/test'

const main = new URL('../harmony/entry/src/main/', import.meta.url)
const source = await readFile(new URL('ets/GameFiles.ets',main),'utf8')
const assets = new Map()
for(const [,name,mime] of source.matchAll(/gameFiles\.set\('([^']+)', '([^']+)'\)/g)) {
  const body=await readFile(new URL('resources/rawfile/game/'+name,main))
  assets.set('/'+name,{body,contentType:mime})
}
assert.equal([...assets.keys()].filter(url=>url.endsWith('.webp')).length,10)
const models = [...assets].filter(([path])=>path.endsWith('.glb'))
assert.equal(models.length,10)
for (const [path,file] of models) {
  assert.equal(file.contentType,'model/gltf-binary',path)
  assert.equal(file.body.toString('ascii',0,4),'glTF',path)
}
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH})
try {
  const page=await browser.newPage({viewport:{width:1366,height:820}})
  const offline='https://yunq.invalid'
  const first='https://p-'+'a'.repeat(48)+'.yunq.invalid'
  const second='https://p-'+'b'.repeat(48)+'.yunq.invalid'
  let origin=offline
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.route('**/*',async route=>{
    const url=route.request().url()
    const file=url.startsWith(origin+'/') && assets.get(url.slice(origin.length))
    if(file) return route.fulfill(file)
    errors.push('Unexpected network request '+url)
    await route.abort()
  })
  const click=selector=>page.locator(selector).click()
  async function capture(name) {
    const folder=process.env.HARMONY_PLAYTEST_DIR
    if(folder) await page.screenshot({path:join(folder,name+'.jpg'),quality:90,animations:'disabled'})
  }
  const back=()=>page.evaluate(()=>window.dispatchEvent(new Event('yunq-back',{cancelable:true})))
  // Use the same browser context for two player sites, then return to the
  // first account and the original offline save. No Game Service calls here.
  for(const [site, expected] of [[first,null],[second,null],[first,'off'],[offline,null]]) {
    origin=site
    await page.goto(origin+'/index.html')
    await expect(page.locator('h1')).toHaveText('照夜')
    assert.equal(await page.evaluate(()=>localStorage.getItem('yunq.sound')),expected)
    if(site===first && expected===null) await click('.sound')
  }
  console.log('Player sites and offline preferences are isolated.')
  await expect(page.locator('h1')).toHaveText('照夜')
  await expect(page.locator('.fullscreen')).toHaveCount(0)
  await expect(page.locator('.rotate-screen')).toHaveCount(0)
  await click('.sound')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('h1')).toHaveText('烬羽')
  assert.equal(await back(),true)
  const press=key=>page.keyboard.press(key)
  const scene=page.locator('.scene')
  // Focusing a separate browsing context makes Chromium send a real blur,
  // even in headless mode where switching tabs can leave both "focused".
  async function loseFocus(key) {
    const trusted=await page.evaluate(()=>{
      let lost=false
      window.addEventListener('blur',e=>{lost=e.isTrusted},{once:true})
      const other=document.createElement('iframe')
      document.body.append(other)
      try { other.contentWindow.focus() } finally { other.remove() }
      return lost
    })
    assert.ok(trusted)
    await expect(page.locator('dialog')).toContainText('暂停')
    await page.keyboard.up(key)
    await click('.continue')
    await expect(scene).toBeFocused()
  }

  async function resize(width,height,observe) {
    await page.setViewportSize({width,height})
    await expect(scene).toHaveCSS('width',width+'px')
    await expect(scene).toHaveCSS('height',height+'px')
    const controls=observe ? '.director,.live-toggle,.rates button,.watch-face' : '.spell,.attack,.tower-attack,.shop,.recall,.rally,.summon'
    const blocked=await page.locator('.mini,.pause,.help,'+controls).evaluateAll(nodes=>nodes.filter(el=>{
      const r=el.getBoundingClientRect()
      const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
      return !r.width || r.left<0 || r.top<0 || r.right>innerWidth || r.bottom>innerHeight || !el.contains(hit)
    }).map(el=>el.className))
    assert.deepEqual(blocked,[],`Clipped or blocked controls at ${width} × ${height}: ${blocked}`)
    if(observe) await expect(page.locator('.camera-bar')).toBeInViewport({ratio:1})
  }

  async function play(size) {
    const q=page.locator('.spell').first(), cd=q.locator('b')
    const channel=page.locator('.channel')
    for(const key of ['d','ArrowUp','j','k','Space']) {
      await press('f')
      await expect(channel).toBeVisible()
      await press(key)
      await expect(channel).toBeHidden()
    }
    await press('f')
    await page.mouse.move(770,435)
    await page.keyboard.down('q')
    await expect(q).toHaveClass(/aiming/)
    await page.mouse.click(770,435,{button:'right'})
    await page.keyboard.up('q')
    await expect(q).not.toHaveClass(/aiming/)
    await expect(cd).toBeEmpty()
    await expect(channel).toBeVisible()
    await page.mouse.down({button:'right'})
    await page.mouse.move(890,360,{steps:4})
    await page.mouse.up({button:'right'})
    await expect(channel).toBeHidden()

    await page.keyboard.down('q')
    await expect(q).toHaveClass(/aiming/)
    await loseFocus('q')
    await expect(q).not.toHaveClass(/aiming/)
    await expect(cd).toBeEmpty()
    await page.keyboard.down('q')
    await expect(q).toHaveClass(/aiming/)
    await resize(960,600,false)
    await expect(q).not.toHaveClass(/aiming/)
    await page.keyboard.up('q')
    await expect(cd).toBeEmpty()
    await page.mouse.click(550,290)
    await press('q')
    await expect(cd).toHaveText(/\d/)
    if(size>1) {
      await press('g')
      await expect(page.locator('.rally span')).toHaveText(/\d+s/)
      await click('.rally')
      await expect(page.locator('.rally span')).toHaveText('集合')
      await page.locator('.mini').click({button:'right'})
      await expect(page.locator('.rally span')).toHaveText(/\d+s/)
    }
    await press('b')
    await expect(page.locator('.store')).toBeVisible()
    assert.equal(await back(),false)
    await expect(scene).toBeFocused()
  }

  async function watch(size) {
    const director=page.locator('.director'),lens=page.locator('.lens')
    await expect(page.locator('.watch-face')).toHaveCount(2*size)
    await page.locator('.watch-face.side-1').last().click()
    await expect(page.locator('.camera-info')).toContainText('红方')
    await page.mouse.move(770,435)
    await page.mouse.down()
    await page.mouse.move(640,420,{steps:4})
    await page.mouse.up()
    await expect(lens).toHaveText('自由镜头')
    await press('c')
    await expect(director).toHaveAttribute('aria-pressed','true')
    await page.keyboard.down('w')
    await expect(director).toHaveAttribute('aria-pressed','false')
    await loseFocus('w')
    await press('c')
    await expect(lens).not.toHaveText('自由镜头')
    await page.keyboard.down('ArrowRight')
    await expect(lens).toHaveText('自由镜头')
    await resize(960,600,true)
    await press('c')
    await expect(lens).not.toHaveText('自由镜头')
    await page.keyboard.up('ArrowRight')
    await click('.mini')
    await expect(lens).toHaveText('自由镜头')
    // Also support ArkWeb keyboards that omit the physical code.
    await page.evaluate(()=>{
      for(const key of ['c','i']) window.dispatchEvent(new KeyboardEvent('keydown',{key}))
    })
    await expect(director).toHaveAttribute('aria-pressed','true')
    await expect(page.locator('.live-stats')).toBeVisible()
    await press('i')
    await expect(page.locator('.live-stats')).toBeHidden()
    await press('i')
    await expect(page.locator('.live-stats')).toBeVisible()
    await expect(page.locator('.live-row')).toHaveCount(2*size)
    await click('[data-metric="heroDamage"]')
    await expect(page.locator('.live-note')).toContainText('英雄')
    await click('[data-speed="4"]')
    await expect(page.locator('[data-speed="4"]')).toHaveAttribute('aria-pressed','true')
  }

  for(const size of [1,3,5,10]) for(const observe of [false,true]) {
    await click('.mode')
    await click('[data-size="'+size+'"]')
    await click('[data-spectator="'+observe+'"]')
    await click('.confirm-mode')
    await expect(page.locator('.mode')).toContainText(size+'V'+size)
    await press('ArrowLeft')
    await expect(page.locator('h1')).toHaveText('照夜')
    await press('ArrowRight')
    await expect(page.locator('h1')).toHaveText('烬羽')
    await press('Enter')
    await expect(scene).toBeFocused()
    if(observe) await watch(size)
    else await play(size)
    for(const [w,h] of [[720,900],[1920,1080],[1366,820]]) {
      await resize(w,h,observe)
      if(w===1366 || (w===720 && size===10)) {
        await capture('desktop-'+size+'-'+(observe?'watch':'play')+'-'+w)
      }
    }
    if(observe || size>1) {
      await press('Tab')
      await expect(page.locator('.team-row')).toHaveCount(2*size)
      assert.equal(await back(),false)
      await expect(scene).toBeFocused()
    }
    await press('Escape')
    await expect(page.locator('dialog')).toContainText('暂停')
    if(size===10) {
      await click('.frame-stats summary')
      await expect(page.locator('.frame-stats p').filter({hasText:'动画回调'})).toBeVisible()
    } else await expect(page.locator('.frame-stats')).toHaveCount(0)
    assert.equal(await back(),false)
    await expect(scene).toBeFocused()
    assert.equal(await back(),false)
    await click('.quit')
    await click('.return')
    await expect(page.locator('.start')).toBeVisible()
    console.log(size+'V'+size+(observe?' observer':' player')+' passed')
  }

  // Optional real-time run, kept separate from smoke tests so no fake clock,
  // window change or modal interrupts the FPS sample.
  if(process.argv.includes('--benchmark')) {
    await page.reload()
    await click('.mode')
    await click('[data-size="10"]')
    await click('[data-spectator="true"]')
    await click('.edit-plan')
    for(const team of await page.locator('.plan-sides section').all()) {
      await team.locator('[data-difficulty]').selectOption('hard')
      await team.locator('[data-tactic]').selectOption('group')
    }
    await click('.save-plan')
    await expect(page.locator('.custom-plan b')).toHaveText([/困难.*抱团/,/困难.*抱团/])
    await click('.start')
    const start=Date.now()
    await expect(page.locator('.match-clock time')).toHaveText(/^01:/,{timeout:130000})
    await click('[data-speed="4"]')
    await expect(page.locator('.result .frame-stats table')).toBeVisible({timeout:200000})
    const rows=page.locator('.result .frame-stats tbody tr')
    for(const name of ['1× 团战','4× 团战']) {
      const fight=rows.filter({hasText:name})
      await expect(fight.locator('td')).toHaveCount(4)
      await expect(fight.locator('td').last()).toHaveText(/^[1-9]\d*$/)
    }
    console.log('Headless Chromium',browser.version(),process.platform,process.arch,
      page.viewportSize(),Math.round((Date.now()-start)/1000)+' seconds')
    console.log(await page.locator('.end-note').innerText())
    console.log(await page.locator('.frame-stats table').innerText())
    await capture('desktop-benchmark')
    await click('.return')
  }

  // Exercise the phone controls with a bridge stub. Rotation on ArkWeb is
  // checked separately by installing the HAP on a HarmonyOS emulator.
  await page.setViewportSize({width:390,height:844})
  await page.addInitScript(()=>{
    window.yunqScreen={rotate:detail=>window.dispatchEvent(new CustomEvent('yunq-orientation',{detail}))}
  })
  await page.reload()
  await click('button[aria-label="切换横屏"]')
  await page.setViewportSize({width:844,height:390})
  await expect(page.locator('.rotate-screen')).toHaveAttribute('aria-label','切换竖屏')
  await click('.start')
  await click('.pause')
  await click('dialog .rotate-screen')
  await page.setViewportSize({width:390,height:844})
  await expect(page.locator('dialog .rotate-screen')).toHaveText('跟随系统')
  await click('dialog .rotate-screen')
  await expect(page.locator('dialog .rotate-screen')).toHaveText('切换横屏')
  await click('.continue')
  await expect(page.locator('.scene')).toBeFocused()
  assert.deepEqual(errors,[])
  console.log('Packaged assets, desktop inputs, resize, rotation controls and return flow passed.')
} finally {
  await browser.close()
}
