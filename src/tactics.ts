import { bases, brushes, camps, height, obstacles, paths, roleNames, towerSpots, width, type Mode, type Role, type TeamSize } from './game/map.ts'
import { canSeePoint, sightRadius } from './game/vision.ts'
import { heroes } from './game/heroes.ts'
import { lineup, teamRole } from './game/strategy.ts'
import type { Battle, Point, Unit } from './game/types.ts'
import { overlay, portrait, sound, recall } from './common.ts'
import { closePanel, panel } from './panels.ts'
import { icon } from './icons.ts'
import { chooseRole, defaultPlan, rolesFor, validPlan, type MatchPlan } from './game/plans.ts'
import { editPlan } from './planEditor.ts'

export const recommended:Role[] = ['top','bot','mid','top','jungle','support','jungle','bot','top','mid']
export const mapName = {team:'云海三境',duel:'云海古道'}
const roleHints:Record<Role,string> = {
  top:'沿上路推进，守好防御塔，牵制对手。',
  mid:'清理中路兵线，观察野区，支援上下路。',
  bot:'与辅助走下路，借助小兵的掩护远程拆塔。',
  jungle:'上半区拿蓝，下半区拿红。用伏魔收尾，召集队友争夺河道龙王。',
  support:'保护下路队友，团战时靠近同伴提供支援。',
}

const jobs = Object.keys(roleNames) as Role[]
export type MatchSelection = { mode:Mode, role:Role, size:TeamSize, spectator:boolean, plan?:MatchPlan }

export function savedPlan(size:TeamSize):MatchPlan|undefined {
  try {
    const plan=JSON.parse(recall('roster.'+size)??'null')
    if(validPlan(plan,size)) return plan
  } catch { /* An invalid saved draft falls back to automatic lineups. */ }
}

function matchHint(size:TeamSize, role:Role, hero:number, watching:boolean) {
  if(size===1) return watching ? '两名 AI 同路交锋。兵线进入塔下后，拆塔再攻破水晶。'
    : '独自迎战一名电脑对手。跟随兵线拆毁防御塔，再击破敌方水晶。'
  if(size===10) return '上、中、下、打野、辅助各两人。'+(watching?'双方 20 名英雄均由 AI 操控。':roleHints[role])
  if(watching) return `双方 ${size*2} 名英雄由 AI 操控。蓝方的${heroes[hero].name}沿用当前分路的备战配置。`
  return size===3 ? '上中下各一人。清完兵线可进野区拿增益，或支援相邻分路。' : roleHints[role]
}

function duelPair(hero:number, preview?:MatchPlan) {
  const rival=preview?.[1].picks[0].hero
  return `<div class="duel-pair">
    <div class="lineup"><span class="guide-face">${portrait(hero)}</span>
      <strong>${heroes[hero].name}</strong><small>${preview?'蓝方':'我方'}</small></div>
    ${icon('swords',26)}
    <div class="rival"><span class="guide-face">${rival===undefined?icon('hero'):portrait(rival)}</span>
      <strong>${rival===undefined?'电脑':heroes[rival].name}</strong><small>红方</small></div>
  </div>`
}

export function settings(hero:number, initial:MatchSelection, save:(selection:MatchSelection)=>void) {
  let {mode,role:preferred,size,spectator} = initial
  let plan=initial.plan && structuredClone(initial.plan)
  const draft = (focus?:string) => {
    const scroll = overlay.scrollTop
    const team = mode==='team'
    const lead=spectator?plan?.[0].picks[0]:undefined
    const active=lead?.hero??hero
    const role=lead?.role??teamRole(preferred,size)
    const preview=spectator ? plan??defaultPlan(active,role,size) : undefined
    const members=preview?.[0].picks??lineup(active,role,0,size)
    const hint=matchHint(size,role,active,spectator)
    const roster=team?`<div class="lineup">${members.map((m,i)=>
      `<div><span class="guide-face">${portrait(m.hero)}</span><div>${heroes[m.hero].name}</div><small>${i||spectator?roleNames[m.role]:'我'}</small></div>`).join('')}</div>`
      :duelPair(active,preview)
    panel('对战设置',`<div class="queue" role="group" aria-label="对战人数">
      <button data-mode="duel" data-size="1" aria-pressed="${size===1}">${icon('swords')}<strong>1V1</strong><small>单路对决</small></button>
      <button data-size="3" aria-pressed="${size===3}">${icon('castle')}<strong>3V3</strong><small>三路对线</small></button>
      <button data-mode="team" data-size="5" aria-pressed="${size===5}">${icon('map')}<strong>5V5</strong><small>五人协作</small></button>
      <button data-size="10" aria-pressed="${size===10}">${icon('crystal')}<strong>10V10</strong><small>十人团战</small></button>
    </div>
    <div class="draft draft-${size}">
      <div class="overview"><canvas width="550" height="${team?400:275}" aria-label="分路示意图"></canvas>
        ${team?'<div class="tower-order">外塔 → 二塔 → 高地塔 → 水晶</div><div class="map-legend"><span>● 蓝</span><span>● 红</span><span>◆ 赤金龙</span><span>◆ 龙王</span></div>':'<div class="tower-order">防御塔 → 水晶</div>'}</div>
      <div class="draft-intro">
        <div class="participation" role="group" aria-label="参与方式">
          <button data-spectator="false" aria-pressed="${!spectator}">${icon('sword',18)}亲自上场</button>
          <button data-spectator="true" aria-pressed="${spectator}">${icon('eye',18)}全 AI 观战</button>
        </div>
        <h3>${team?heroes[active].name+' · 选择分路':mapName.duel+' · 单路对决'}</h3>
        <div class="roles" role="group" aria-label="选择分路">${rolesFor(size).map(j=>
          `<button data-role="${j}" aria-pressed="${role===j}" ${team?'':'disabled'}>${roleNames[j]}${team?'':' · 固定分路'}</button>`).join('')}</div>
        <p>${hint}</p>
        <h3 class="preview-title">${!team?'对战':spectator?'蓝方':'我方'}阵容${spectator?`<button class="edit-plan" aria-haspopup="dialog">自定义双方阵容 ${icon('right',15)}</button>`:''}</h3>
        ${roster}
      </div>
    </div>
    <button class="gold-btn confirm-mode">确认选择</button>`,'wide settings',()=>{})
    const ctx = overlay.querySelector('canvas')!.getContext('2d')!
    if(team) drawTeamMap(ctx,undefined,role)
    else drawDuelPreview(ctx)
    const edit=overlay.querySelector<HTMLButtonElement>('.edit-plan')
    if(edit && preview) edit.onclick=()=>{
      sound('click')
      editPlan(preview,size,custom=>{
        save({mode,size,spectator:true,role:custom[0].picks[0].role,plan:custom})
      },()=>draft('.edit-plan'))
    }
    overlay.querySelectorAll<HTMLButtonElement>('[data-size]').forEach(b=>{
      b.onclick=()=>{
        sound('click')
        const next=Number(b.dataset.size) as TeamSize
        if(next!==size) {
          size=next
          mode=size===1?'duel':'team'
          plan=savedPlan(size)
        }
        draft('[data-size][aria-pressed=true]')
      }
    })
    overlay.querySelectorAll<HTMLButtonElement>('[data-spectator]').forEach(b=>{
      b.onclick=()=>{sound('click');spectator=b.dataset.spectator==='true';if(spectator) plan??=savedPlan(size);draft('[data-spectator][aria-pressed=true]')}
    })
    overlay.querySelectorAll<HTMLButtonElement>('[data-role]').forEach(b=>{
      b.onclick=()=>{
        sound('click')
        preferred=b.dataset.role as Role
        if(spectator && plan) chooseRole(plan[0],0,preferred)
        draft('[data-role][aria-pressed=true]')
      }
    })
    overlay.querySelector<HTMLButtonElement>('.confirm-mode')!.onclick=()=>{
      sound('select')
      closePanel()
      save({mode,role:lead?role:preferred,size,spectator,plan:spectator?plan:undefined})
    }
    if (focus) {
      overlay.scrollTop=scroll
      overlay.querySelector<HTMLButtonElement>(focus)?.focus({preventScroll:true})
    }
  }
  draft()
}

type Ctx=CanvasRenderingContext2D
function route(ctx:Ctx,path:Point[],color:string,weight:number) {
  ctx.lineWidth=weight
  ctx.lineCap='round'
  ctx.lineJoin='round'
  ctx.strokeStyle=color
  ctx.beginPath()
  for (const point of path) ctx.lineTo(point.x,point.y)
  ctx.stroke()
}
function pip(ctx:Ctx,p:Point,r:number,fill:string,edge='#09202e',shape:'dot'|'base'|'tower'='dot') {
  ctx.save()
  ctx.translate(p.x,p.y)
  ctx.fillStyle=fill
  ctx.strokeStyle=edge
  ctx.lineWidth=r*.22
  ctx.beginPath()
  if(shape==='dot') ctx.arc(0,0,r,0,Math.PI*2)
  else {
    if(shape==='base') ctx.rotate(Math.PI/4)
    ctx.rect(-r,-r,r*2,r*2)
  }
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}
const teamColors=['#55caff','#ff706b']
function drawDuelPreview(ctx:Ctx) {
  const scale=ctx.canvas.width/3000
  ctx.setTransform(scale,0,0,scale,0,ctx.canvas.height/2)
  route(ctx,[{x:1410,y:-800},{x:1590,y:800}],'#206783af',285)
  const road=[{x:200,y:0},{x:2800,y:0}]
  route(ctx,road,'#061c27',180)
  route(ctx,road,'#ffc36d',124)
  for (const [i,b] of road.entries()){
    pip(ctx,b,100,teamColors[i],'#fff5ca','base')
    pip(ctx,{x:i?2050:950,y:0},76,teamColors[i],'#fff5ca','tower')
  }
}
export function drawTeamMap(ctx:Ctx,game?:Battle,role?:Role,ping?:Point,marker?:Point) {
  ctx.setTransform(ctx.canvas.width/width,0,0,ctx.canvas.height/height,0,0)
  ctx.clearRect(0,0,width,height)
  route(ctx,[{x:2150,y:0},{x:2200,y:1100},{x:2200,y:2100},{x:2250,y:height}],'#206783af',350)
  const highlighted=role==='jungle'?-1:role==='top'?0:role==='mid'?1:2
  paths.forEach((path,i)=>{
    route(ctx,path,'#061c27',202)
    route(ctx,path,!game&&i===highlighted?'#ffc36d':'#658581',138)
  })
  for(const b of brushes) {
    ctx.beginPath()
    ctx.ellipse(b.x,b.y,b.rx,b.ry,0,0,2*Math.PI)
    ctx.fillStyle='#429467'
    ctx.fill()
  }
  ctx.fillStyle='#0c1923'
  ctx.strokeStyle='#91aca6'
  ctx.lineWidth=12
  for(const o of obstacles){
    ctx.fillRect(o.x,o.y,o.w,o.h)
    ctx.strokeRect(o.x,o.y,o.w,o.h)
  }
  if(game && !game.spectator) {
    ctx.fillStyle='#050d21aa'
    ctx.fillRect(0,0,width,height)
    ctx.beginPath()
    for(const u of game.units) if(u.team===0 && u.hp>0) {
      const r=sightRadius(u)
      ctx.moveTo(u.x+r,u.y)
      ctx.arc(u.x,u.y,r,0,2*Math.PI)
    }
    ctx.fillStyle='#58c5c245'
    ctx.fill()
  }
  for(const [team,b] of bases.entries()){
    const core=game?.units.find(u=>u.kind==='core'&&u.team===team)
    pip(ctx,b,118,teamColors[team],game&&core&&!game.unlocked(core)?'#889cad':'#fff6cc','base')
    for(const p of towerSpots[team]){
      const tower=game?.units.find(u=>u.kind==='tower'&&u.team===team&&u.lane===p.lane&&u.tier===p.tier)
      const destroyed=tower && tower.hp<=0
      const locked=game&&tower&&!game.unlocked(tower)
      pip(ctx,p,destroyed?48:67+p.tier*6,destroyed?'#38414b':locked?'#142937':teamColors[team],
          destroyed?'#131c23':locked?teamColors[team]:'#dff7ff','tower')
    }
  }
  const monsters=game?.units.filter(u=>u.kind==='monster')
  for(const [i,camp] of camps.entries()) {
    const monster=monsters?.[i]
    const cleared=monster && monster.hp<=0
    const active = !game && role==='jungle' && camp.x<width/2
    const known=!game || game.spectator || (monster && monster.hp>0 ? game.visible(monster) : canSeePoint(game.units,camp,0))
    const color={red:'#ff5542',blue:'#43acff',dragon:'#ffb049',boss:'#eb8aff'}[camp.camp]
    pip(ctx,known&&monster?monster:camp,active?130:camp.camp==='boss'?117:camp.elite?96:85,!known?'#102936':cleared?'#344647':color,
        active?'#fff9ce':known?'#132630':color,camp.elite?'base':'dot')
  }
  if (!game) return
  const seen=(u:Unit)=>game.spectator || game.visible(u)
  for(const core of game.units.filter(u=>u.kind==='core'&&seen(u))) {
    const x=core.x-175, y=core.y+248
    ctx.fillStyle='#05111e'
    ctx.fillRect(x-14,y-14,378,89)
    ctx.fillStyle=core.hp<core.maxHp*.4?'#ffbe47':teamColors[core.team]
    ctx.fillRect(x,y,350*core.hp/core.maxHp,61)
  }
  for(const u of game.units) if(u.hp>0 && (u.kind==='minion'||u.kind==='ranged') && seen(u)) pip(ctx,u,38,teamColors[u.team])
  for(const u of game.units) if(u.kind==='hero' && u.hp>0 && (game.spectator || u!==game.player) && seen(u)) pip(ctx,u,84,teamColors[u.team],'#f0f9ff')
  if (marker) {
    const itinerary=game.route
    route(ctx,itinerary.length>1?itinerary:[game.player,marker],'#fff7c7',20)
    pip(ctx,marker,52,'#fff3b2')
  }
  if(!game.spectator && game.player.hp>0) pip(ctx,game.player,106,'#27ffc8','#fff3b4')
  if(ping) {
    pip(ctx,ping,145+Math.sin(game.time*6)*36,'#ffe05b51','#ffe092')
    pip(ctx,ping,54,'#fff6ae')
  }
}
export function stats(game: Battle) {
  const seen=(u:Unit)=>game.spectator || game.winner!==null || game.visible(u)
  const row = (u:Unit)=>{
    const known=seen(u)
    const state=u.hp<=0?Math.ceil(u.respawn)+'s 复活':!known?'视野外':u.recallTime?'回城中':Math.ceil(100*u.hp/u.maxHp)+'%'
    const self=!game.spectator && u===game.player
    return `<div class="team-row ${self?'self':''}">
      <div class="guide-face">${portrait(u.hero)}</div>
      <div><strong>${heroes[u.hero].name}${self?' · 我':''}</strong><small>${roleNames[u.role!]}　${known?'Lv.'+u.level:''}</small></div>
      <div>${u.kills} / ${u.deaths}<small>补刀 ${known?u.cs:'—'}</small></div>
      <div>${state}<small>${!known?'—':u.buff?'赤金龙 '+Math.ceil(u.buff)+'s':Math.floor(u.gold)+' 金'}</small></div>
    </div>`
  }
  return `<div class="teams">${[0,1].map(team=>{
    const towers=game.units.filter(u=>u.kind==='tower'&&u.team===team)
    const standing=towers.filter(t=>t.hp>0).length
    const core=game.units.find(u=>u.kind==='core'&&u.team===team)!
    const members=game.units.filter(u=>u.team===team&&u.kind==='hero')
      .sort((a,b)=>jobs.indexOf(a.role!)-jobs.indexOf(b.role!))
    const label=game.spectator?(team===0?'蓝方':'红方'):(team===0?'我方':'敌方')
    const defenses=['上','中','下'].map((name,lane)=>{
      const line=towers.filter(t=>t.lane===lane).sort((a,b)=>(a.tier??0)-(b.tier??0))
      return line.length?`<span>${name}路 ${line.map(t=>`<i class="${t.hp>0?'intact':''}"></i>`).join('')}</span>`:''
    })
    return `<section><h3>${label}　${game.scores[team]} 击杀 <small>防御塔 ${standing}/${towers.length}　水晶 ${seen(core)?Math.ceil(core.hp/core.maxHp*100)+'%':'—'}</small></h3>
      <div class="defenses" title="${game.mode==='duel'?'中路防御塔':'依次为外塔、二塔、高地塔'}">${defenses.join('')}</div>${members.map(row).join('')}</section>`
  }).join('')}</div>`
}
