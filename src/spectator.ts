import './spectator.css'
import { app, clock, portrait, utilities } from './common.ts'
import { icon } from './icons.ts'
import { keyCode, ignoreKey } from './keyboard.ts'
import { heroes } from './game/heroes.ts'
import { roleNames } from './game/map.ts'
import { drawDuelMap } from './duelMap.ts'
import type { Battle, Point, Unit } from './game/types.ts'
import type { Arena } from './game/arena.ts'
import { drawTeamMap, mapName } from './tactics.ts'
import { liveStats, mountLiveStats } from './liveStats.ts'
import { mountFeed } from './announcer.ts'

const sides=['蓝方','红方']
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
const select=(s:string)=>app.querySelector<HTMLElement>(s)!
function setText(el:Element,text:string) {
  if(el.textContent!==text) el.textContent=text
}

export function observerHud(game:Battle) {
  const team=game.mode==='team'
  const score=(side:number)=>`<span class="broadcast-side side-${side}">
      <span class="broadcast-faction">${sides[side]}<small title="全队累计收入">${icon('gold',14)}<span class="team-economy"></span></small></span>
      <span class="standing" title="剩余防御塔">${icon('castle',15)}<span></span></span>
      <strong></strong>
    </span>`
  const portraits=(side:number)=>game.units.filter(u=>u.kind==='hero' && u.team===side).map(u=>{
    const name=sides[side]+heroes[u.hero].name
    return `<button class="watch-face side-${side}" data-follow="${u.id}" title="${name} · ${roleNames[u.role!]}" aria-label="跟随${name}">
      <span class="guide-face">${portrait(u.hero)}<b></b></span><i></i></button>`
  }).join('')
  return `<div class="battle team spectator" data-size="${game.size}">
    <canvas class="scene" aria-label="${mapName[game.mode]}观战视角"></canvas>
    <div class="map-area">
      <canvas width="${team?440:420}" height="${team?440:160}" class="mini" aria-label="战场小地图" title="点击或拖动切换自由镜头"></canvas>
      <div class="cast-label">${icon('eye',16)} ${game.size}V${game.size} 全 AI 观战</div>
    </div>
    <button class="scoreboard broadcast" aria-label="对战数据" title="双方战况 Tab">
      ${score(0)}<span class="match-clock"><time></time><small>战况</small></span>${score(1)}
    </button>
    <div class="battle-tools">${utilities()}
      <button class="icon-button help" aria-label="游戏攻略">${icon('book')}</button>
      <button class="icon-button pause" aria-label="暂停观战" title="暂停与退出 Esc">${icon('pause')}</button>
    </div>
    ${liveStats(game)}
    <div class="kill-feed" role="log" aria-label="击杀播报" aria-live="polite"></div>
    <div class="watch-tip">点头像跟随英雄　·　拖动画面自由观察</div>
    <div class="camera-bar">
      <div class="camera-info"><span class="lens"></span><b></b><span class="performance"></span></div>
      <div class="watch-team" role="group" aria-label="蓝方阵容">${portraits(0)}</div>
      <div class="cast-controls">
        <button class="director" aria-pressed="true" title="自动切换至交战地点 · C">${icon('target',17)} 自动导播</button>
        <div role="group" aria-label="观战倍速" class="rates">
          ${[1,2,4].map(n=>`<button data-speed="${n}" aria-pressed="${n===1}" aria-label="${n} 倍速">${n}×</button>`).join('')}
        </div>
      </div>
      <div class="watch-team" role="group" aria-label="红方阵容">${portraits(1)}</div>
    </div>
  </div>`
}

// The director scores ongoing fights from the observer's perspective only.
// A healthy, walking hero is less interesting than a dive, siege or river fight.
function directorPick(roster:Unit[],objectives:Unit[],focus:Unit|undefined) {
  let best:Unit|undefined
  let high=-1
  for (const u of roster) {
    if (u.hp<=0) continue
    let score=u===focus?1.4:0
    for(const v of roster) {
      if(v.team===u.team || v.hp<=0) continue
      const d=distance(u,v)
      if(d<640) score+=(1-d/800)*6+(1-v.hp/v.maxHp)*2
    }
    for(const v of objectives) {
      if(v.team===u.team || v.hp<=0 || v.hp===v.maxHp || distance(u,v)>520) continue
      score+=v.kind==='core'?40:v.kind==='tower'?6:5
    }
    if(score>high) {best=u;high=score}
  }
  return best
}

// No player input handlers are installed for spectators. Only the clock and
// camera are mutable here, even when following the blue team's first hero.
export function watch(game:Battle,arena:Arena,scene:HTMLCanvasElement,map:CanvasRenderingContext2D,
                      signal:AbortSignal,paused:()=>boolean) {
  const roster=game.units.filter(u=>u.kind==='hero')
  const objectives=game.units.filter(u=>u.kind==='core' || u.kind==='tower' || u.elite)
  const cores=objectives.filter(u=>u.kind==='core')
  const buttons=roster.map(u=>{
    const el=select(`[data-follow="${u.id}"]`)
    return {u,el,counter:el.querySelector('b')!,bar:el.querySelector('i')!,health:-1}
  })
  const scores=sides.map((_,i)=>({
    kills:select(`.broadcast .side-${i} strong`),
    count:select(`.broadcast .side-${i} .standing span`),
    towers:objectives.filter(u=>u.team===i&&u.kind==='tower'),
  }))
  const director=select('.director')
  const lens=select('.lens'),label=select('.camera-info b'),detail=select('.performance')
  const timer=select('.broadcast time'),tip=select('.watch-tip')
  const rates=app.querySelectorAll<HTMLButtonElement>('[data-speed]')
  const updateDetails=mountLiveStats(game,signal)
  const announce=mountFeed(game)
  let speed=1,auto=true,focus:Unit|undefined=game.player
  let sinceCut=0,untilReview=0,untilHud=0
  let siege:Unit|undefined,siegeUntil=0
  let remaining=0,untilDetails=0
  let drag:{ id:number, start:Point, center:Point, moved:boolean }|undefined
  const held=new Set<string>()
  arena.observe(game.player)

  function aim(target:Point|Unit) {
    focus='kind' in target && target.kind==='hero'?target:undefined
    siege='kind' in target && target.kind==='core'?target:undefined
    arena.observe(siege?{x:siege.x,y:siege.y}:target)
    sinceCut=0
    untilHud=0
  }
  function manual(target:Point|Unit) {
    auto=false
    aim(target)
    director.setAttribute('aria-pressed','false')
    tip.hidden=true
  }
  function toggleDirector() {
    auto=!auto
    director.setAttribute('aria-pressed',String(auto))
    if(auto) {
      const chosen=directorPick(roster,objectives,focus)??game.player
      aim(chosen)
    } else if(siege) aim(center())
    untilHud=0
  }
  director.onclick=toggleDirector
  for(const {el,u} of buttons) el.onclick=()=>manual(u)
  for(const rate of rates) rate.onclick=()=>{
    speed=Number(rate.dataset.speed)
    for(const el of rates) el.setAttribute('aria-pressed',String(el===rate))
  }
  function pointMap(e:PointerEvent) {
    const canvas=map.canvas,r=canvas.getBoundingClientRect()
    const x=(e.clientX-r.left-canvas.clientLeft)*canvas.width/canvas.clientWidth
    const y=(e.clientY-r.top-canvas.clientTop)*canvas.height/canvas.clientHeight
    manual(map.getTransform().inverse().transformPoint({x,y}))
  }
  let mapPointer:number|undefined
  map.canvas.onpointerdown=e=>{
    if(paused() || e.button!==0 || mapPointer!==undefined || drag) return
    map.canvas.setPointerCapture(e.pointerId)
    mapPointer=e.pointerId
    pointMap(e)
  }
  map.canvas.onpointermove=e=>{if(!paused() && mapPointer===e.pointerId) pointMap(e)}
  map.canvas.onpointerup=map.canvas.onpointercancel=map.canvas.onlostpointercapture=e=>{
    if(mapPointer===e.pointerId) mapPointer=undefined
  }
  const center=(dx=0,dy=0)=>arena.world(scene.clientWidth/2+dx,scene.clientHeight/2+dy)
  scene.onpointerdown=e=>{
    if(paused() || e.button!==0 || drag || mapPointer!==undefined) return
    scene.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,start:{x:e.clientX,y:e.clientY},center:center(),moved:false}
  }
  scene.onpointermove=e=>{
    if(!drag || drag.id!==e.pointerId || paused()) return
    const dx=drag.start.x-e.clientX,dy=drag.start.y-e.clientY
    if(!drag.moved && Math.hypot(dx,dy)<5) return
    drag.moved=true
    const a=arena.world(0,0),b=arena.world(dx,dy)
    manual({x:drag.center.x+b.x-a.x,y:drag.center.y+b.y-a.y})
  }
  scene.onpointerup=e=>{
    if(!drag || drag.id!==e.pointerId) return
    if(!drag.moved && !paused()) {
      const hero=arena.pick(game,e.clientX,e.clientY)
      if(hero) manual(hero)
      else manual(arena.world(e.clientX,e.clientY))
    }
    drag=undefined
  }
  scene.onpointercancel=scene.onlostpointercapture=e=>{if(drag?.id===e.pointerId) drag=undefined}
  const arrows=/^(Arrow(Up|Down|Left|Right)|Key[WASD])$/
  window.addEventListener('keydown',e=>{
    if(paused() || ignoreKey(e)) return
    const code=keyCode(e)
    if(arrows.test(code)) {
      e.preventDefault()
      if(!e.repeat) held.add(code)
    }
    if(code==='KeyC' && !e.repeat) toggleDirector()
  },{signal})
  window.addEventListener('keyup',e=>held.delete(keyCode(e)),{signal})
  function clearDrag() {
    if(drag && scene.hasPointerCapture(drag.id)) scene.releasePointerCapture(drag.id)
    if(mapPointer!==undefined && map.canvas.hasPointerCapture(mapPointer)) map.canvas.releasePointerCapture(mapPointer)
    drag=undefined
    mapPointer=undefined
  }
  window.addEventListener('resize',clearInput,{signal})
  function clearInput() {held.clear();clearDrag()}

  function update() {
    if(game.mode==='duel') drawDuelMap(map,game)
    else drawTeamMap(map,game)
    const box=arena.viewport()
    map.beginPath()
    for(const p of box) map.lineTo(p.x,p.y)
    map.closePath()
    map.lineWidth=24
    map.strokeStyle='#fff1bd'
    map.fillStyle='#fff7c419'
    map.fill()
    map.stroke()
    if(focus && focus.hp>0) {
      map.beginPath()
      map.arc(focus.x,focus.y,122,0,Math.PI*2)
      map.lineWidth=32
      map.stroke()
    }
    for (const [i,{kills,count,towers}] of scores.entries()) {
      setText(kills,String(game.scores[i]))
      setText(count,String(towers.reduce((n,t)=>n+Number(t.hp>0),0)))
    }
    setText(timer,clock(game.time))
    if(!tip.hidden && (game.time>6 || game.killLog.length)) tip.hidden=true
    for(const button of buttons) {
      const {u,el,counter,bar}=button
      const pressed=String(focus===u)
      if(el.getAttribute('aria-pressed')!==pressed) el.setAttribute('aria-pressed',pressed)
      el.classList.toggle('out',u.hp<=0)
      setText(counter,u.hp<=0?String(Math.ceil(u.respawn)):'')
      const health=100*u.hp/u.maxHp
      if(health!==button.health) {
        bar.style.width=health+'%'
        button.health=health
      }
    }
    setText(lens,siege?'水晶告急':focus?(auto?roleNames[focus.role!]:'跟随'):'自由镜头')
    const side=focus?'side-'+focus.team:siege?'side-'+siege.team:''
    if(label.className!==side) label.className=side
    setText(label,focus?sides[focus.team]+' · '+heroes[focus.hero].name:siege?sides[siege.team]+'水晶':'')
    setText(detail,siege?Math.ceil(100*siege.hp/siege.maxHp)+'%':!focus?'点头像跟随英雄':focus.hp<=0?`${Math.ceil(focus.respawn)} 秒后复活`:
      `Lv.${focus.level}　${focus.kills}杀 ${focus.deaths}亡 ${focus.assists}助`)
  }

  function frame(dt:number,draw=true) {
    const previous=cores.map(u=>u.hp)
    // Speed changes only how many fixed simulation steps are shown per frame.
    remaining+=speed*dt
    while(remaining>=1/60) {
      game.tick(1/60)
      remaining-=1/60
    }
    announce(dt)
    untilDetails-=dt
    if((draw && untilDetails<=0) || game.winner!==null) {
      updateDetails()
      untilDetails=.25
    }
    sinceCut+=dt
    untilReview-=dt
    // Also cover a wave finishing the game when no hero is at the core.
    const attacked=cores.find((u,i)=>u.hp<previous[i])
    if(held.size) {
      const axis=(k:string,dir:string)=>Number(held.has('Key'+k)||held.has('Arrow'+dir))
      const x=axis('D','Right')-axis('A','Left'),y=axis('S','Down')-axis('W','Up')
      manual(center(x*dt*680,y*dt*680))
    } else if(auto && attacked) {
      if(siege!==attacked) aim(attacked)
      siegeUntil=game.time+2
    } else if(auto && (!siege || game.time>siegeUntil) && untilReview<=0 && (!focus?.hp || sinceCut>3.4)) {
      untilReview=.45
      const best=directorPick(roster,objectives,focus)
      if(best && best!==focus) aim(best)
    }
    untilHud-=dt
    if(!draw && game.winner===null) return
    arena.draw(game)
    if(untilHud<=0 || game.winner!==null) {update();untilHud=.08}
  }
  return { frame,clearInput,focus:()=>focus,get speed(){return speed} }
}
