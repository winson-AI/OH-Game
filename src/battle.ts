import { Game } from './game/engine.ts'
import { startStick, stickOffset, type Stick } from './thumbstick.ts'
import { Arena, type ViewMode } from './game/arena.ts'
import { board as projections } from './game/art.ts'
import { heroes } from './game/heroes.ts'
import { itemsFor, skillRank, skillCooldown } from './game/progression.ts'
import { recipes, recommendedCraft, runeSlots } from './game/loadout.ts'
import { summoners } from './game/summoners.ts'
import { preparationFor, summonerIcon } from './preparation.ts'
import { inBrush, canSeePoint } from './game/vision.ts'
import type { Point, Unit } from './game/types.ts'
import { skillIcon } from './skillIcons.ts'
import { icon } from './icons.ts'
import { keyCode, ignoreKey } from './keyboard.ts'
import { app, clock, keys, matches, observations, notify, overlay, orientationButton, portrait, recall, remember, sound, utilities } from './common.ts'
import { closePanel, guide, panel, shopContent } from './panels.ts'
import { camps, campNames, boardPoint, roleNames, towerNames, recallDuration, type Role, type Mode, type MatchOptions } from './game/map.ts'
import { drawDuelMap } from './duelMap.ts'
import { drawTeamMap, mapName, stats } from './tactics.ts'
import { observerHud, watch } from './spectator.ts'
import { heroSnapshot } from './game/telemetry.ts'
import { heroReport, kda, mountHeroReport } from './heroReport.ts'
import { finalStats } from './liveStats.ts'
import { killHistory } from './announcer.ts'
import { FrameStats } from './frameStats.ts'
import { MovementStats } from './movementStats.ts'
import { RenderPacing } from './renderPacing.ts'
import './renderPacing.css'

function playerBadge(i:number, team:string) {
  return `<div class="badge ${team}"><span class="guide-face">${portrait(i)}</span>
    <div class="badge-body"><div>${heroes[i].name}<small></small></div><div class="health"><i></i><b></b></div></div>
  </div>`
}

function hud(hero:number, enemy:number,game:Game) {
  if (game.spectator) return observerHud(game)
  const team=game.mode==='team'
  const talent=summoners[game.player.summoner]
  const row=(side:number)=>game.units.filter(u=>u.kind==='hero'&&u.team===side&&u!==game.player&&u!==game.enemy)
    .map(u=>`<span class="guide-face" data-id="${u.id}" title="${heroes[u.hero].name} · ${roleNames[u.role!]}">${portrait(u.hero)}<b></b><i></i></span>`).join('')
  return `<div class="battle ${game.mode}">
    <canvas class="scene" aria-label="${mapName[game.mode]}战场"></canvas>
    <div class="scoreboard" role="button" tabindex="0" aria-label="对战数据" title="对战数据 Tab">
      ${playerBadge(hero,'ally')}
      <div class="score"><span><b class="kills"></b><em>VS</em><b class="deaths"></b></span><time></time></div>
      ${playerBadge(enemy,'foe')}
      ${team?`<div class="line-status" data-size="${game.size}"><div>${row(0)}</div><strong>战况</strong><div>${row(1)}</div></div>`:''}
    </div>
    <div class="map-area">
      <canvas width="${team?440:420}" height="${team?440:160}" class="mini" aria-label="战场小地图" title="${team?'点击移动或攻击，右键召集队友':'云海古道'}"></canvas>
      ${team?`<button class="rally" aria-pressed="false" title="标记集合点 G">${icon('target',16)}<span>集合</span></button>
        <div class="boon"><span class="blue"></span><span class="red"></span><span class="dragon"></span><span class="boss"></span></div>`:''}
      <span class="next-wave"></span>
      <button class="shop" aria-label="装备商店" title="装备商店 B">${icon('gold',18)}<b></b><span>商店</span><kbd>B</kbd></button>
    </div>
    <div class="battle-tools">${utilities()}
      <button class="icon-button help" aria-label="游戏攻略">${icon('book')}</button>
      <button class="icon-button pause" aria-label="暂停对战" title="暂停 Esc">${icon('pause')}</button>
    </div>
    <div class="hero-popover">
      <button class="hero-toggle" aria-label="英雄数据" aria-expanded="false" title="查看英雄数据 I" aria-keyshortcuts="I">
        战绩 <b></b> ${icon('right',13)}
      </button>
      <div class="hero-flyout" hidden>${heroReport()}</div>
    </div>
    <div class="instructions"><span>W A S D</span> 移动　·　<span>右键</span> 移动或追击${team?'　·　<span>G</span> 集合':''}　·　<span>Tab</span> 战况</div>
    <div class="joystick" aria-label="移动摇杆"><div></div></div>
    <div class="cancel-aim" hidden>拖到此处<br>取消施法</div>
    <div class="objective"></div>
    <div class="field-status" role="status"></div>
    <div class="channel" hidden><span></span><i></i></div>
    <div class="combat">${heroes[hero].skills.map((s,i)=>
      `<button class="spell" aria-label="${keys[i]} ${s.name}" title="${s.name} · ${s.desc}"><span>${skillIcon(hero,i)}</span><b></b><kbd>${keys[i]}</kbd><em>${s.name}</em>
        ${team?'<i class="rank"><i></i><i></i><i></i></i>':''}</button>`).join('')}
      <button class="attack" aria-label="攻击" aria-keyshortcuts="J" title="攻击射程内的敌方英雄、小兵或野怪">${icon('sword',45)}<kbd>J</kbd><em>攻击</em></button>
      <button class="tower-attack" aria-label="点塔" aria-keyshortcuts="K" title="攻击射程内可摧毁的敌方防御塔或水晶">${icon('tower',32)}<kbd>K</kbd><em>点塔</em></button>
      <button class="recall" aria-label="回城" title="回城 F · 引导 4 秒，移动、攻击、施法或受击中断">${icon('castle',30)}<kbd>F</kbd><em>回城</em></button>
      ${team?`<button class="summon" aria-label="T ${talent.name}" title="${talent.name} · 冷却 ${talent.cd} 秒 · ${talent.desc}">
        ${summonerIcon(game.player.summoner)}<b></b><kbd>T</kbd><em>${talent.name}</em></button>`:''}
    </div>
    <div class="down"></div>
  </div>`
}

const sides=['蓝方','红方']
const select = (s:string) => app.querySelector<HTMLElement>(s)!

function screenVector(mode:Mode,dx:number,dy:number,length=1):Point {
  const raw=projections[mode].unproject(dx,dy)
  const scale=length/(Math.hypot(raw.x,raw.y)||1)
  return {x:raw.x*scale,y:raw.y*scale}
}

export function battle(hero:number,enemy:number,leave:()=>void,replay:()=>void,mode:Mode,role:Role,options:MatchOptions = {}) {
  sound('start')
  const team = mode==='team'
  const game = new Game(hero,enemy,mode,role,team?{...preparationFor(hero,role),...options}:options)
  const watching=game.spectator
  const rosterClass=game.size===10?' large-roster':''
  const title=mapName[mode]+` · ${game.size}V${game.size}`+(watching?' · 全 AI 观战':'')
  document.title = '云阙战纪 · '+title
  app.innerHTML = hud(hero,enemy,game)
  const scene = app.querySelector<HTMLCanvasElement>('.scene')!
  scene.tabIndex=-1
  scene.focus({preventScroll:true})
  const arena = new Arena(scene)
  const map = app.querySelector<HTMLCanvasElement>('.mini')!.getContext('2d')!
  const creatures = game.units.filter(u=>u.kind==='monster')
  const controller = new AbortController()
  const signal = controller.signal
  let timings=game.size===10 ? new FrameStats() : undefined
  const movementStats=new MovementStats(game.units,team)
  const views:Record<ViewMode,string>={'3d':'3D 标准',close:'3D 近景','2d':'2D 经典'}
  const saved=recall('battleView')
  function updateChoices() {
    for(const el of overlay.querySelectorAll<HTMLButtonElement>('[data-engine-choice]')) {
      el.setAttribute('aria-pressed',String(el.dataset.engineChoice===arena.viewMode))
    }
  }
  arena.onFallback=()=>{
    if(timings) timings=new FrameStats()
    updateChoices()
    notify('3D 渲染不可用，已切到 2D 经典，可在暂停菜单重试')
  }
  arena.setView(saved==='2d'||saved==='close'?saved:'3d')
  const pacing=new RenderPacing()
  pacing.reset(game.size===10 && recall('render10')==='eco')
  arena.light=pacing.light
  window.addEventListener('resize',()=>{
    timings?.interrupt()
    pacing.reset()
  },{signal})
  const quit = watching?'退出观战':'退出对战'
  let stopped = false, lastTime = performance.now(), frameId = 0
  const paused = () => stopped
  const view = watching ? watch(game,arena,scene,map,signal,paused) :
    play(game,arena,scene,map,signal,paused,freeze,resume,pause)

  function freeze() {
    timings?.interrupt()
    stopped = true
    cancelAnimationFrame(frameId)
    view.clearInput()
  }
  function resume() {
    if (game.winner!==null || !stopped) return
    closePanel()
    scene.focus({preventScroll:true})
    stopped = false
    pacing.reset()
    lastTime = performance.now()
    frameId = requestAnimationFrame(render)
  }
  function finish(next:()=>void) {
    freeze()
    controller.abort()
    arena.dispose()
    closePanel()
    next()
  }
  function pause() {
    freeze()
    panel(watching?'观战暂停':'对战暂停', `<div class="pause-info">${title}　 ·　 ${clock(game.time)}</div>
      <div class="pause-actions">
        <button class="gold-btn continue">${icon('play',17)} ${watching?'继续观战':'继续对战'}</button>
        <button class="plain-btn learn">游戏攻略</button>
        ${orientationButton(true)}
        <button class="plain-btn quit">${quit}</button>
      </div>
      <div class="render-choice engine-choice" role="group" aria-label="战场视角">
        ${Object.entries(views).map(([key,name])=>`<button data-engine-choice="${key}" aria-pressed="${key===arena.viewMode}">${name}</button>`).join('')}
      </div>
      ${timings?`<div class="render-choice" role="group" aria-label="10V10 画面设置">
        <button data-render="auto" aria-pressed="${!pacing.saving}">自适应</button>
        <button data-render="eco" aria-pressed="${pacing.saving}">省电 · 30 帧</button>
      </div><p class="render-note">自适应在持续掉帧时降低画面负载。省电模式减少特效，目标为每秒 30 帧。</p>`:''}
      ${timings?.panel()??''}${movementStats.panel(game.routeBends)}`, 'compact', resume)
    for(const el of overlay.querySelectorAll<HTMLButtonElement>('[data-engine-choice]')) el.onclick=()=>{
      const mode=el.dataset.engineChoice as ViewMode
      if(arena.viewMode!==mode) {
        arena.setView(mode)
        if(timings) timings=new FrameStats()
        view.frame(0)
        updateChoices()
        const stats=overlay.querySelector('.frame-stats')
        if(stats&&timings) stats.outerHTML=timings.panel()
      }
      if(arena.viewMode===mode) remember('battleView',mode)
    }
    if(timings) {
      const choices=overlay.querySelectorAll<HTMLButtonElement>('[data-render]')
      for(const choice of choices) choice.onclick=()=>{
        pacing.reset(choice.dataset.render==='eco')
        remember('render10',pacing.saving?'eco':'auto')
        for(const peer of choices) peer.setAttribute('aria-pressed',String(peer===choice))
      }
    }
    overlay.querySelector<HTMLButtonElement>('.continue')!.onclick = resume
    overlay.querySelector<HTMLButtonElement>('.learn')!.onclick = () => guide(view.focus()?.hero ?? hero,pause)
    overlay.querySelector<HTMLButtonElement>('.quit')!.onclick = () => {
      panel(quit, `<p class="exit-note">本局进度将丢失，不计入${watching?'观战':'对战'}记录。</p>
        <div class="end-actions"><button class="plain-btn back">取消</button><button class="gold-btn return">确认退出</button></div>`,'compact',pause)
      overlay.querySelector<HTMLButtonElement>('.back')!.onclick = pause
      overlay.querySelector<HTMLButtonElement>('.return')!.onclick = () => finish(leave)
    }
  }

  function end() {
    freeze()
    const won=game.winner===0, p=game.player
    const result = {hero:p.hero,enemy:game.enemy.hero,mode,role,size:game.size,scores:game.scores,won,kills:p.kills,deaths:p.deaths,assists:p.assists,cs:p.cs,time:game.time,date:Date.now(),
      summaries:game.units.filter(u=>u.kind==='hero').map(u=>heroSnapshot(u,mode))}
    const list=watching?observations:matches
    list.unshift(result)
    list.length = Math.min(list.length,30)
    remember(watching?'observations':'matches',JSON.stringify(list))
    sound(won || watching?'win':'lose')
    const headline=watching?sides[game.winner!]+'获胜':won?'胜利':'战败'
    const note=watching?`${game.size}V${game.size} 全 AI 观战　 ·　 ${sides[won?1:0]}水晶已被摧毁`:(won?'敌方':'我方')+'水晶已被摧毁'
    const personal = [p.kills,p.deaths,p.assists,p.cs,p.level].map((n,i)=>`<span><b>${n}</b>${['击杀','阵亡','助攻','补刀','等级'][i]}</span>`).join('')
    panel(headline,`<p class="end-note">${note}　 ·　 ${clock(game.time)}</p>
      ${timings?.panel(true)??''}
      ${watching?'':`<div class="result-stats">${personal}</div>`}
      ${stats(game)}
      ${watching?finalStats(game):''}
      ${killHistory(game)}
      <div class="end-actions"><button class="plain-btn return">选择英雄</button><button class="gold-btn again">${watching?'再看一局':'再来一局'}</button></div>`,
      (watching?'result observed':won?'result victory':'result defeat')+' team-end'+rosterClass)
    mountHeroReport(overlay,game,view.focus()??game.player)
    overlay.querySelector<HTMLButtonElement>('.return')!.onclick = () => finish(leave)
    overlay.querySelector<HTMLButtonElement>('.again')!.onclick = () => finish(replay)
  }

  function board(selected?:Unit) {
    freeze()
    const p=selected??view.focus()
    const timers = creatures.map((u,i)=>{
      const known = watching || (u.hp>0 ? game.visible(u) : canSeePoint(game.units,camps[i],0))
      const type=camps[i].camp
      return `<span class="${type}">${campNames[type]} · ${!known?'待探查':u.hp<=0?Math.ceil(u.respawn)+'s':Math.ceil(u.hp/u.maxHp*100)+'%'}</span>`
    })
    panel('对战数据',`${stats(game)}
      ${team?`<div class="camp-status">${timers.join('')}</div>`:''}
      ${watching?finalStats(game)+killHistory(game):''}
      <button class="plain-btn continue">返回战场</button>`,'team-board'+rosterClass,resume)
    // Free camera has no selected hero. Keep the overview neutral until a
    // portrait is chosen, then keep the build beside its owner's report.
    const inspector=overlay.querySelector<HTMLElement>('.hero-inspector')!
    const build=document.createElement('p')
    inspector.append(build)
    if(!p) build.textContent='选择下方英雄，查看个人战绩'
    mountHeroReport(overlay,game,p,u=>{
      if(!team) {build.remove();return}
      build.className='battle-build'
      build.hidden=!watching&&!game.visible(u)
      build.textContent=build.hidden?'':[
        sides[u.team]+' · '+heroes[u.hero].name,summoners[u.summoner].name,
        u.runes?.map((j,i)=>runeSlots[i].choices[j].name).join(' / '),
        ...recipes.filter((_,i)=>u.crafted?.[i]).map(r=>r.name),
      ].filter(Boolean).join('　·　')
    })
    overlay.querySelector<HTMLButtonElement>('.continue')!.onclick=resume
  }
  const score=select('.scoreboard')
  score.onclick=e=>{
    const target=(e.target as Element).closest<HTMLElement>('[data-id],.badge')
    const u=target?.classList.contains('foe')?game.enemy:
      target?.dataset.id?game.units.find(u=>u.id===Number(target.dataset.id)):undefined
    board(u)
  }
  score.onkeydown=e=>{ if(e.key==='Enter') {e.preventDefault();board()} }
  select('.pause').onclick = pause
  select('.help').onclick = () => { freeze();guide(view.focus()?.hero ?? hero,resume) }
  window.addEventListener('keydown',e=>{
    if(ignoreKey(e)) return
    const code=keyCode(e)
    if(overlay.open&&(code==='ArrowLeft'||code==='ArrowRight')&&
        (overlay.classList.contains('team-board')||overlay.classList.contains('result'))) {
      e.preventDefault()
      overlay.querySelector<HTMLButtonElement>(code==='ArrowRight'?'[data-cycle="1"]':'[data-cycle="-1"]')?.click()
      return
    }
    if(code==='Tab' && !e.shiftKey && (!stopped || overlay.classList.contains('team-board'))) {
      e.preventDefault()
      if(e.repeat) return
      if(stopped) resume()
      else board()
    }
    if(watching && !stopped && !e.repeat && code==='Escape') {e.preventDefault();pause()}
  },{signal})
  window.addEventListener('blur', ()=>{ if(!stopped) pause() },{signal})
  document.addEventListener('visibilitychange',()=>{ if(document.hidden && !stopped) pause() },{signal})

  function render(now:number) {
    if(stopped) return
    const draw=pacing.draw(now)
    arena.light=pacing.light
    arena.lowResolution=pacing.lowResolution
    const dt=Math.max(0, Math.min(.1,(now-lastTime)/1000))
    lastTime=now
    view.frame(dt,draw)
    if(draw || game.winner!==null) movementStats.sample()
    if(draw || game.winner!==null) timings?.sample(now,view.speed,arena.inTeamFight,pacing.saving)
    if(game.winner!==null) return end()
    frameId=requestAnimationFrame(render)
  }
  // Paint the initial state synchronously. Start timing with the first rAF.
  view.frame(0)
  frameId=requestAnimationFrame(render)
}

function play(game:Game,arena:Arena,scene:HTMLCanvasElement,map:CanvasRenderingContext2D,signal:AbortSignal,
              paused:()=>boolean,freeze:()=>void,resume:()=>void,pause:()=>void) {
  const {player:p,enemy:bot,mode}=game
  const {hero,role}=p
  const team=mode==='team'
  const upgrades=itemsFor(mode)
  const spells = [...app.querySelectorAll<HTMLButtonElement>('.spell')]
  const skillKeys=team?[...keys,'T']:keys
  const actions=team?[...spells,select('.summon') as HTMLButtonElement]:spells
  const ally = select('.ally'), foe = select('.foe')
  const toggle=select('.hero-toggle'), currentScore=select('.hero-toggle b')
  const flyout=select('.hero-flyout')
  const details=mountHeroReport(flyout,game,p)
  function showReport() {
    flyout.hidden=!flyout.hidden
    toggle.setAttribute('aria-expanded',String(!flyout.hidden))
    if(!flyout.hidden) details.inspect(p)
  }
  toggle.onclick=showReport
  const towers = game.units.filter(u=>u.kind==='tower')
  const teamMates = game.units.filter(u=>u.kind==='hero'&&u!==p&&u!==bot).map(u=>({u,el:select(`[data-id="${u.id}"]`)}))
  const fallen = new Set<number>()
  const creatures = game.units.filter(u=>u.kind==='monster')
  const core=game.units.find(u=>u.team===0&&u.kind==='core')!
  const enemyCore=game.units.find(u=>u.team===1&&u.kind==='core')!
  const channel=select('.channel'), recallButton=select('.recall') as HTMLButtonElement
  const field=select('.field-status')
  let pendingCamp=-1
  let critical=false
  const lanes=['上路','中路','下路']
  let marking=false
  const info = select('.objective')
  const held = new Set<string>()
  let cursor:Point|undefined, slot:number|undefined, aimOffset:Point|undefined
  let drag: {id:number,point:Point,time:number}|undefined
  let hintUntil = 0, hint = ''
  const stick = select('.joystick')
  const touchControls = matchMedia('(pointer: coarse)')
  const finePointer = matchMedia('(any-pointer: fine)')
  const touchOnly = () => touchControls.matches && !finePointer.matches
  if(touchOnly()) map.canvas.title = team ? '查看战况 · 点「集合」后标记位置' : '云海古道'
  const cancelAim = select('.cancel-aim')
  let cancelBounds:DOMRect|undefined
  const knob=stick.querySelector('div')!
  let grip:Stick|undefined
  let spellId:number|undefined

  function aim():Point|undefined {
    // Hold the same range and bearing while the other thumb moves the hero.
    if (spellId!==undefined) return aimOffset && {x:p.x+aimOffset.x,y:p.y+aimOffset.y}
    if (!cursor) return
    if (slot!==undefined) {
      const target = arena.pick(game, cursor.x, cursor.y)
      if (target) return target
    }
    return arena.world(cursor.x, cursor.y)
  }
  function release(el:HTMLElement,id?:number) {
    if(id!==undefined && el.hasPointerCapture(id)) el.releasePointerCapture(id)
  }
  function clearAim() {
    if(slot!==undefined) {
      actions[slot].classList.remove('aiming')
      release(actions[slot],spellId)
    }
    slot = undefined
    aimOffset = undefined
    spellId = undefined
    cancelBounds=undefined
    cancelAim.hidden=true
    cancelAim.classList.remove('armed')
  }
  function releaseStick() {
    release(stick,grip?.id)
    grip = undefined
    stick.classList.remove('active')
    knob.removeAttribute('style')
    direction()
  }
  function endDrag() {
    release(scene,drag?.id)
    drag=undefined
  }
  function clearInput() {
    held.clear()
    endAttack()
    releaseStick()
    endDrag()
    clearAim()
    cursor = undefined
    if(marking) toggleMarker()
  }
  // A held keyboard spell has a slot but no pointer id. Both kinds of aim
  // become invalid when the camera is rescaled under the pointer.
  window.addEventListener('resize',clearInput,{signal})
  function buy(i:number) {
    if (game.buy(i)) {
      sound('coin')
      update()
      return true
    }
    if (!overlay.open) notify(p.upgrades[i]>=upgrades[i].max?'装备已满级':'金币不足')
    return false
  }
  function shop(forge=false) {
    freeze()
    const scroll=forge && overlay.querySelector('.forge') ? overlay.scrollTop : 0
    panel('装备商店',shopContent(mode,p,forge)+'<button class="plain-btn continue">返回战场</button>','store '+mode,resume)
    overlay.scrollTop=scroll
    overlay.querySelectorAll<HTMLButtonElement>('[data-shop]').forEach(b=>{
      b.onclick = () => shop(b.dataset.shop==='forge')
    })
    overlay.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach(b=>{
      b.onclick = () => {if (buy(Number(b.dataset.buy))) shop(forge)}
    })
    overlay.querySelectorAll<HTMLButtonElement>('[data-craft]').forEach(b=>{
      b.onclick = () => {
        const i=Number(b.dataset.craft)
        if(!game.craft(i)) return
        sound('coin')
        announce('合成成功 · '+recipes[i].name)
        update()
        shop(true)
      }
    })
    overlay.querySelector<HTMLButtonElement>('.continue')!.onclick = resume
  }
  function cast() {
    if (slot!==undefined && !paused()) {
      const success=slot===3 ? game.summon(aim()) : game.cast(slot, aim())
      if (success) sound('cast')
      else if (p.hp>0) notify(p.stunned>0 && !(slot===3 && p.summoner===3)?'受控中':
        slot===3 && p.summoner===2 && !p.summonerCd?'伏魔范围内没有可见野怪':'技能冷却中')
    }
    clearAim()
  }

  function toggleMarker() {
    marking=!marking
    select('.rally').setAttribute('aria-pressed',String(marking))
  }
  function rally(point:Point) {
    if(marking) toggleMarker()
    game.rally(point)
    sound('select')
    announce('已发出集合信号')
  }
  function order(point:Point,target?:Unit) {
    if (marking) return rally(point)
    if(p.hp<=0) return
    if(target && !game.unlocked(target)){
      announce(target.kind==='tower'?'先摧毁敌方'+lanes[target.lane]+towerNames[target.tier===2?1:0]:
        team?'先攻破任意一路敌方高地塔':'先摧毁敌方防御塔')
      return
    }
    pendingCamp=-1
    if(target) game.attack(target)
    else game.move(point)
  }
  function beginPointOrder(e:PointerEvent) {
    if(paused() || (e.button!==0 && e.button!==2)) return false
    e.preventDefault()
    // Map touches never steer, even before the first drag or after a release.
    // An explicit rally is a team signal, not a movement order.
    if(grip) return false
    return marking || (e.pointerType==='mouse' && !touchOnly())
  }
  let dismissMiss:(()=>void)|undefined
  const combat=select('.combat')
  const attackButtons={unit:select('.attack'),structure:select('.tower-attack')}
  type Attack=keyof typeof attackButtons
  let hold:{button:HTMLElement,input:number|string}|undefined
  function endAttack(input?:number|string) {
    if(!hold || (input!==undefined && input!==hold.input))return
    const previous=hold
    hold=undefined
    game.releaseAttack()
    previous.button.classList.remove('pressed')
    if(typeof previous.input==='number')release(previous.button,previous.input)
  }
  function attack(kind:Attack,input?:number|string) {
    pendingCamp=-1
    endAttack()
    game.attackInRange(kind,input!==undefined)
    if(p.hp<=0) return
    if(input!==undefined) {
      const button=attackButtons[kind]
      hold={button,input}
      if(typeof input==='number') button.setPointerCapture(input)
      button.classList.add('pressed')
    }
    if(p.focus) {
      dismissMiss?.()
      dismissMiss=undefined
    } else {
      dismissMiss=notify(kind==='structure'?'射程内没有可攻击的敌塔或水晶':'射程内没有敌人或野怪')
    }
  }
  function recall() {
    if(game.recall()) {
      clearInput()
      pendingCamp=-1
      sound('select')
      update()
    } else if(p.stunned) notify('受控中')
  }
  // Keep edge taps on the map. WebViews can otherwise retarget them to
  // the nearby shop or rally button, especially on the short duel map.
  map.canvas.onclick=e=>e.preventDefault()
  if(team) {
    select('.rally').onclick=()=>{
      if(game.rallyPoint && !marking) {
        game.rally(null)
        announce('集合已取消')
      } else toggleMarker()
    }
    map.canvas.oncontextmenu=e=>e.preventDefault()
    map.canvas.onpointerdown=e=>{
      if(!beginPointOrder(e)) return
      const r=map.canvas.getBoundingClientRect()
      const canvas=map.canvas
      const x=(e.clientX-r.left-canvas.clientLeft)*canvas.width/canvas.clientWidth
      const y=(e.clientY-r.top-canvas.clientTop)*canvas.height/canvas.clientHeight
      const point=boardPoint(map.getTransform().inverse().transformPoint({x,y}))
      if (e.button===2 || marking) return rally(point)
      if(p.hp<=0) return
      const dist=(u:Point)=>Math.hypot(u.x-point.x,u.y-point.y)
      const hit=game.units.filter(u=>u.team!==0 && u.hp>0 && dist(u)<145 &&
        (u.kind==='tower'||u.kind==='core'||game.visible(u)))
        .sort((a,b)=>dist(a)-dist(b))[0]
      const index=hit?-1:camps.findIndex(c=>dist(c)<145)
      if(index===-1) return order(point,hit)
      order(camps[index])
      pendingCamp=index
    }
  }

  select('.shop').onclick = () => shop()
  // Browsers may omit click for a second finger while the first is steering.
  function bindAction(button:HTMLElement,act:()=>void) {
    button.onpointerdown=e=>{
      if(paused() || e.button!==0) return
      e.preventDefault()
      act()
    }
    button.onclick=e=>{ if(e.detail===0 && !paused()) act() }
  }
  for(const kind of ['unit','structure'] as const) {
    const button=attackButtons[kind]
    button.onpointerdown=e=>{
      if(paused()||e.button!==0)return
      e.preventDefault()
      attack(kind,e.pointerId)
    }
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=e=>endAttack(e.pointerId)
    button.onclick=e=>{if(!e.detail&&!paused())attack(kind)}
  }
  bindAction(recallButton,recall)
  select('.battle').oncontextmenu=e=>e.preventDefault()

  function pointOrder(e:PointerEvent) {
    order(arena.world(e.clientX,e.clientY),arena.pick(game,e.clientX,e.clientY))
  }
  scene.onpointerdown=e=>{
    if(!beginPointOrder(e)) return
    if(e.pointerType==='mouse') cursor={x:e.clientX,y:e.clientY}
    if(e.button===2 && slot!==undefined) return clearAim()
    if(e.button===2 && !marking && e.pointerType==='mouse') {
      scene.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,point:{x:e.clientX,y:e.clientY},time:e.timeStamp}
    }
    pointOrder(e)
  }
  scene.onpointermove=e=>{
    if(grip) return
    if(e.pointerType==='mouse') cursor={x:e.clientX,y:e.clientY}
    if(!drag || drag.id!==e.pointerId) return
    if(!(e.buttons & 2)) return endDrag()
    // Limit path recalculation during a right drag. Release still orders the final point.
    if(e.timeStamp-drag.time<100 || Math.hypot(e.clientX-drag.point.x,e.clientY-drag.point.y)<8) return
    drag.point={x:e.clientX,y:e.clientY}
    drag.time=e.timeStamp
    pointOrder(e)
  }
  scene.onpointerup=e=>{
    if(!drag || drag.id!==e.pointerId) return
    if(Math.hypot(e.clientX-drag.point.x,e.clientY-drag.point.y)>=8) pointOrder(e)
    endDrag()
  }
  scene.onpointercancel=scene.onlostpointercapture=e=>{if(drag?.id===e.pointerId) endDrag()}
  scene.onpointerleave=e=>{if(e.pointerType==='mouse') cursor=undefined}

  actions.forEach((b,i)=>{
    b.onpointerdown=e=>{
      if(paused() || e.button!==0 || slot!==undefined) return
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      slot=i
      spellId=e.pointerId
      b.classList.add('aiming')
      cancelAim.hidden=false
      cancelBounds=cancelAim.getBoundingClientRect()
    }
    function updateAim(e:PointerEvent) {
      const overCancel=cancelBounds && e.clientX>=cancelBounds.left && e.clientX<=cancelBounds.right &&
        e.clientY>=cancelBounds.top && e.clientY<=cancelBounds.bottom
      cancelAim.classList.toggle('armed',!!overCancel)
      const r=b.getBoundingClientRect()
      const dx=e.clientX-r.left-r.width/2, dy=e.clientY-r.top-r.height/2
      const length=Math.hypot(dx,dy)
      const range=i===3?summoners[p.summoner].range:heroes[hero].skills[i].range
      aimOffset=overCancel || length<r.width*.54 ? undefined :
        screenVector(game.mode,dx,dy,range*Math.min(1,length/(r.width*1.5)))
      return overCancel
    }
    b.onpointermove=e=>{ if(e.pointerId===spellId && slot===i) updateAim(e) }
    b.onpointerup=e=>{
      if(e.pointerId!==spellId || slot!==i) return
      if(updateAim(e)) clearAim()
      else cast()
    }
    b.onpointercancel=b.onlostpointercapture=e=>{
      if(e.pointerId===spellId && slot===i) clearAim()
    }
    b.onclick=e=>{ if(e.detail===0 && !paused() && slot===undefined) {slot=i;cast()} }
  })

  function steer(e:PointerEvent) {
    if(!grip || grip.id!==e.pointerId) return
    const {x,y}=stickOffset(grip,e.clientX,e.clientY)
    // Use the same attribute for updates and release. CSSOM writes can
    // otherwise leave a pending inline style during an orientation change.
    knob.setAttribute('style',`transform:translate(${x}px,${y}px)`)
    game.direction(screenVector(game.mode,x,y),'joystick')
  }
  stick.onpointerdown=e=>{
    if(paused() || e.button!==0 || grip) return
    e.preventDefault()
    stick.setPointerCapture(e.pointerId)
    grip=startStick(e.pointerId,stick.getBoundingClientRect(),e.clientX,e.clientY)
    endDrag()
    held.clear()
    pendingCamp=-1
    cursor=undefined
    stick.classList.add('active')
    steer(e)
  }
  stick.onpointermove=steer
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
    if(grip?.id===e.pointerId) releaseStick()
  }

  function direction() {
    if(grip) return
    const axis=(k:string,arrow:string)=>Number(held.has('Key'+k)||held.has('Arrow'+arrow))
    game.direction(screenVector(game.mode,axis('D','Right')-axis('A','Left'),axis('S','Down')-axis('W','Up')))
  }
  const movement=/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/
  window.addEventListener('keydown',e=>{
    if(ignoreKey(e)) return
    const code=keyCode(e)
    if(!paused() && (movement.test(code) || code==='Space')) e.preventDefault()
    if(e.repeat) return
    const purchase=/^(Digit|Numpad)[1-6]$/.test(code)?Number(code.slice(-1))-1:-1
    if(purchase>=0 && purchase<upgrades.length && (!paused()||overlay.classList.contains('store'))) {
      e.preventDefault()
      if(buy(purchase)&&paused()) shop(!!overlay.querySelector('.forge'))
      return
    }
    if(paused()) {
      if(code==='KeyB' && overlay.classList.contains('store')) resume()
      return
    }
    if(team && code==='KeyG') {
      if(marking) toggleMarker()
      else if(cursor) rally(arena.world(cursor.x,cursor.y))
      else toggleMarker()
      return
    }
    if(code==='Escape') {
      e.preventDefault()
      if(marking) toggleMarker()
      else if(slot!==undefined) clearAim()
      else if(!flyout.hidden) showReport()
      else pause()
      return
    }
    if(movement.test(code) && !grip) {pendingCamp=-1;held.add(code);direction()}
    if(code==='KeyB') shop()
    if(code==='KeyI') showReport()
    if(code==='KeyF') recall()
    if(code==='KeyJ') attack('unit',code)
    if(code==='KeyK') attack('structure',code)
    if(code==='Space') {
      if(grip || touchOnly()) attack('unit',code)
      else { pendingCamp=-1; game.attack() }
    }
    const i=skillKeys.findIndex(key=>'Key'+key===code)
    if(i!==-1 && slot===undefined) slot=i
  },{signal})
  window.addEventListener('keyup',e=>{
    if(paused()) return
    const code=keyCode(e)
    endAttack(code)
    if(held.delete(code)) direction()
    if(slot!==undefined && code==='Key'+skillKeys[slot] && spellId===undefined) {
      if(ignoreKey(e)) clearAim()
      else cast()
    }
  },{signal})
  function bar(root:HTMLElement,u:Unit) {
    const health = root.querySelector<HTMLElement>('.health i')!
    const known=game.visible(u)
    health.style.width = (known?100*u.hp/u.maxHp:0)+'%'
    root.querySelector('small')!.textContent = known?'Lv.'+u.level:''
    root.querySelector('b')!.textContent = u.hp<=0 ? Math.ceil(u.respawn)+' 秒复活' : known?Math.ceil(u.hp)+' / '+u.maxHp:'视野外'
  }
  let lastRank=0, lastCooldown=-1
  let recharging=false
  function update() {
    // Attack and siege share one cooldown. Show it on both buttons.
    if(p.cooldown>0 || recharging) {
      recharging=p.cooldown>0
      combat.style.setProperty('--recovery',Math.min(1,p.cooldown/game.attackInterval(p))+'turn')
    }
    const score=kda(p)
    if(currentScore.textContent!==score) currentScore.textContent=score
    if(!flyout.hidden) details.update()
    bar(ally,p)
    bar(foe,bot)
    if(team) {
      drawTeamMap(map,game,role,game.rallyPoint,game.destination)
      for (const {u,el} of teamMates) {
        el.classList.toggle('defeated',u.hp<=0)
        el.querySelector('b')!.textContent=u.hp<=0?String(Math.ceil(u.respawn)):''
        el.querySelector('i')!.style.width=(game.visible(u)?100*u.hp/u.maxHp:0)+'%'
      }
      select('.rally span').textContent=marking?'选点':game.rallyPoint?game.rallyRemaining+'s':'集合'
      select('.rally').title=game.rallyPoint?'取消集合':'标记集合点 G'
      select('.boon .blue').textContent=p.blueBuff?'蓝 '+Math.ceil(p.blueBuff)+'s':''
      select('.boon .red').textContent=p.redBuff?'红 '+Math.ceil(p.redBuff)+'s':''
      select('.boon .dragon').textContent=p.buff?'赤金龙 '+Math.ceil(p.buff)+'s':''
      select('.boon .boss').textContent=p.bossBuff?'龙王 '+Math.ceil(p.bossBuff)+'s':''
      const hidden=p.hp>0 && inBrush(p)
      const revealed=hidden && game.visible(p,1)
      field.classList.toggle('revealed',revealed)
      field.textContent=hidden?(revealed?'草丛 · 已被发现':p.revealed>0?'草丛 · 显形 '+p.revealed.toFixed(1)+'s':'草丛 · 隐蔽'):''
    } else drawDuelMap(map,game)
    recallButton.disabled=p.hp<=0 || p.recallTime>0
    channel.hidden=p.recallTime<=0
    if (!channel.hidden) {
      channel.querySelector('span')!.textContent='回城中　'+p.recallTime.toFixed(1)+' 秒　·　移动取消'
      channel.querySelector('i')!.style.width=(1-p.recallTime/recallDuration)*100+'%'
    }
    select('time').textContent=clock(game.time)
    select('.next-wave').textContent='出兵 '+Math.ceil(game.nextWave)+'s'
    select('.kills').textContent=String(game.scores[0])
    select('.deaths').textContent=String(game.scores[1])
    select('.shop b').textContent=String(Math.floor(p.gold))
    const ready=team && recommendedCraft(p)>=0
    select('.shop span').textContent=ready?'可合成':'商店'
    select('.shop').classList.toggle('affordable',ready||upgrades.some((u,i)=>p.gold>=u.cost && p.upgrades[i]<u.max))
    select('.down').textContent=p.hp>0?'':`${Math.ceil(p.respawn)} 秒后复活`
    scene.classList.toggle('dead',p.hp<=0)
    const rank=skillRank(mode,p)
    if(lastRank && rank>lastRank) announce('技能进阶 · 全部主动技能升至 '+rank+' 阶')
    const cooldown=skillCooldown(mode,p,0)
    actions.forEach((b,i)=>{
      if(i<3 && (rank!==lastRank || lastCooldown!==cooldown)) {
        const skill=heroes[hero].skills[i]
        b.title=`${skill.name}${team?' · '+rank+' 阶':''} · 冷却 ${skillCooldown(mode,p,i).toFixed(1)} 秒\n${skill.desc}`
        b.querySelectorAll('.rank i').forEach((dot,j)=>dot.classList.toggle('active',j<rank))
      }
      b.classList.toggle('aiming',slot===i)
      const cd=i===3?p.summonerCd:p.cds[i]
      b.querySelector('b')!.textContent=cd>0?(cd<1?cd.toFixed(1):String(Math.ceil(cd))):''
    })
    lastRank=rank
    lastCooldown=cooldown
    const danger=game.unlocked(core) && game.units.some(u=>
      u.team===1 && u.hp>0 && game.visible(u) && Math.hypot(u.x-core.x,u.y-core.y)<830)
    if (danger!==critical) {
      critical=danger
      info.classList.toggle('urgent',critical)
      if(critical) sound('hit')
    }
    info.textContent=critical?`水晶告急 · 剩余 ${Math.ceil(core.hp/core.maxHp*100)}% · 立即回防`:
      marking?'点击小地图或战场，标记集合点':game.time<hintUntil?hint:
      p.recallTime?'':game.time<7?(team?roleNames[role!]+(touchControls.matches?' · 推摇杆前往':' · 点击小地图前往')+(role==='jungle'?'红蓝野怪营地':lanes[p.lane]+'兵线'):'跟随小兵向右推进，摧毁敌方防御塔'):
      p.hp>0&&p.hp<p.maxHp*.3?'生命值过低，退至安全处回城':
      game.unlocked(enemyCore)?'敌方水晶已可攻击':''
  }
  function announce(message:string) {
    hint=message
    hintUntil=game.time+3
  }
  let nextUpdate=0
  function frame(dt:number,draw=true) {
    const hp=p.hp, attack=p.attackAnim, kills=p.kills, recalls=game.completedRecalls
    const {buff,redBuff,blueBuff,bossBuff}=p
    game.tick(dt)
    if(p.hp<=0) {pendingCamp=-1;endAttack()}
    if(dismissMiss && p.focus) {dismissMiss();dismissMiss=undefined}
    if(pendingCamp!==-1) {
      const mob=creatures[pendingCamp]
      if(mob.hp>0 && game.visible(mob)) {
        game.attack(mob)
        pendingCamp=-1
      } else if(!game.destination) pendingCamp=-1
    }
    if(game.completedRecalls>recalls) announce('回城成功 · 已返回出生点')
    if (attack<p.attackAnim) sound('attack')
    if (p.hp<hp) sound('hit')
    if (p.kills>kills) announce('击败敌方英雄，趁机推进')
    if (!buff && p.buff) announce('获得赤金龙加成，伤害提高 20%')
    if (!redBuff && p.redBuff) announce('红 BUFF · 普攻增伤并减速')
    if (!blueBuff && p.blueBuff) announce('蓝 BUFF · 技能冷却缩短 15%')
    if (!bossBuff && p.bossBuff) announce('击败玄渊龙王 · 全队伤害提高 12%')
    for (const u of towers) if (!u.hp && !fallen.has(u.id)) {
      fallen.add(u.id)
      const name=team?lanes[u.lane]+towerNames[u.tier!]:'防御塔'
      announce(u.team===1?'摧毁敌方'+name+(game.unlocked(enemyCore)?'，进攻水晶':'，继续推进'):
        '我方'+name+'失守'+(game.unlocked(core)?'，保护水晶':'，注意回防'))
    }
    if(!draw && game.winner===null) return
    arena.draw(game,aim(),slot,game.rallyPoint)
    if(game.time>=nextUpdate || game.winner!==null) {update();nextUpdate=game.time+.08}
  }
  return {frame, clearInput, focus:()=>p,speed:1}
}
