// Black-box controls on the installed game, with a read-only observer to
// cross-check the scoreboard. This clock-driven match is never used for FPS.
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { observeMatch } from './desktop-siege.mjs'
import { clearPath, walkable } from '../src/game/navigation.ts'
import { width } from '../src/game/map.ts'

function snapshot() {
  const p=this.player
  const foes=this.units.filter(u=>u.team===1&&u.kind==='hero'&&u.hp>0&&this.visible(u))
  return { x:p.x,y:p.y,hp:p.hp,radius:p.radius,range:p.range,hero:p.hero,clock:this.time,
    id:p.id,heroDamage:p.stats.heroDamage,damage:p.stats.totalDamage,taken:p.stats.taken,
    gold:p.gold,kda:[p.kills,p.deaths,p.assists].join(' / '),bends:this.routeBends,
    enemy:Math.min(1e5,...foes.map(u=>Math.hypot(u.x-p.x,u.y-p.y))),
    focus:p.focus?.kind,route:this.route.map(q=>({x:q.x,y:q.y})) }
}

async function targetMap(page,x,y) {
  const target=await page.locator('.mini').evaluate((c,point)=>{
    const p=c.getContext('2d').getTransform().transformPoint(point)
    const r=c.getBoundingClientRect()
    return [r.left+c.clientLeft+p.x*c.clientWidth/c.width,r.top+c.clientTop+p.y*c.clientHeight/c.height]
  },{x,y})
  await page.mouse.click(...target)
}

export async function checkBattle(page,size,out) {
  const click=s=>page.locator(s).click()
  for (const s of ['.sound','.mode',`[data-size="${size}"]`,'[data-spectator=false]','.confirm-mode','.card[data-hero="1"]'])
    await click(s)
  const start=Date.now()
  await page.clock.install({time:start})
  await page.clock.pauseAt(start+1800)
  const keys=page.keyboard
  await keys.press('Enter')
  const cdp=await page.context().newCDPSession(page)
  try {
    const read=await observeMatch(cdp,snapshot)
    const initial=await read()
    let last=initial
    const tick=async()=>{
      await page.clock.fastForward(100)
      const p=await read()
      if(size!==1){
        assert.ok(walkable(p,p.radius),'Player entered a rock')
        if(Math.hypot(last.x-p.x,last.y-p.y)<50)
          assert.ok(clearPath(last,p,p.radius),'Short step crossed terrain')
      }
      last=p
      return p
    }
    const map={}
    if(size!==1) {
      // Both routes go through a jungle ridge's bounding area. The minimap
      // must produce a bent path, and the hero must actually follow it.
      const dest={x:1625,y:initial.y<1600?995:2205}
      assert.equal(clearPath(initial,dest),false)
      await targetMap(page,dest.x,dest.y)
      map.route=(await read()).route
      assert.ok(map.route.length>=3,'Expected a real detour')
      assert.ok(map.route.every((q,i)=>!i||clearPath(map.route[i-1],q)))
      for(let i=0;i<125&&Math.hypot(last.x-dest.x,last.y-dest.y)>1;i++) await tick()
      map.error=Math.hypot(last.x-dest.x,last.y-dest.y)
      assert.ok(map.error<=1,'The detour failed: '+JSON.stringify(last))
      await targetMap(page,width/2,initial.y<1600?410:2790)
    } else {
      await keys.down('d')
      for(let i=0;i<28;i++)await tick()
      await keys.up('d')
      map.direct=last.x-initial.x
      assert.ok(map.direct>340,'Duel lane blocked')
    }
    // Advance with ordinary lane controls, then attack a hero in range.
    // Observe actual HP damage, not an icon state or animation.
    let locked=false,previousDamage=0
    for(let i=0;i<380;i++) {
      if(last.hp>0&&last.enemy<=last.range) {
        if(!locked) {
          previousDamage=last.heroDamage
          await keys.down('j')
          locked=(await read()).focus==='hero'
        }
      } else {
        if(locked)await keys.up('j')
        locked=false
        if(i%5===0 && (size===1 || i>=36))await keys.press('Space')
      }
      await tick()
      if(locked&&last.heroDamage>previousDamage)break
    }
    await keys.up('j')
    assert.ok(locked&&last.heroDamage>previousDamage,'No hero hit: '+JSON.stringify(last))
    await keys.press('Tab')
    const card=page.locator('.team-board .hero-report')
    const result=await read()
    assert.equal(await card.getAttribute('data-hero-id'),String(result.id))
    assert.equal(await card.locator('.report-kda b').textContent(),result.kda)
    for(const key of ['heroDamage','gold','taken','totalDamage'])
      assert.equal(await card.locator(`[data-stat="${key}"]`).textContent(),String(key==='totalDamage'?result.damage:result[key]))
    const defense=await card.locator('[data-stat=defense]').innerText()
    assert.match(defense,/^[.\d]+% \/ [.\d]+%$/)
    assert.equal(await page.locator('.team-row').count(),size*2)
    await page.screenshot({path:join(out,`battle-${size}-stats.jpg`),animations:'disabled'})
    await keys.press('ArrowLeft')
    assert.equal(await card.getAttribute('data-side'),'1')
    await keys.press('Tab')
    await keys.press('Escape')
    const panel=page.locator('.movement-stats')
    await panel.locator('summary').evaluate(s=>s.click())
    const rows=await panel.locator('span').allTextContents()
    const check=Object.fromEntries(rows.map(s=>{const [name,value]=s.split(' ');return [name,Number(value)]}))
    assert.ok(check.采样帧>=30 && check.最小间距>=56,JSON.stringify(check))
    for(const k of ['重叠','连续折返','进入岩石'])assert.equal(check[k],0,k)
    if(size!==1)assert.ok(check.绕行拐点>0)
    await panel.screenshot({path:join(out,`battle-${size}-movement.png`),animations:'disabled'})
    return {map,defense,kda:result.kda,gold:result.gold,damage:result.damage,heroDamage:result.heroDamage,
      hit:result.heroDamage-previousDamage,taken:result.taken,checks:check}
  } finally {await cdp.detach()}
}
