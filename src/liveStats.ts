import './liveStats.css'
import { heroReport, mountHeroReport } from './heroReport.ts'
import { app, overlay, portrait } from './common.ts'
import { icon } from './icons.ts'
import { keyCode, ignoreKey } from './keyboard.ts'
import { itemIcon } from './itemIcons.ts'
import { heroes } from './game/heroes.ts'
import { roleNames } from './game/map.ts'
import { difficultyNames, duelTacticNames, rolesFor, tacticNames } from './game/plans.ts'
import { itemsFor } from './game/progression.ts'
import { freeComponents, recipes } from './game/loadout.ts'
import { earnedGold } from './game/telemetry.ts'
import type { Battle, Team, Unit } from './game/types.ts'

const sides = [0,1] as const
const metrics = {
  gold: ['经济', '累计收入 / 剩余金币'],
  heroDamage: ['伤害', '对敌方英雄造成的生命伤害'],
  taken: ['承伤', '受到的全部生命伤害'],
  towerDamage: ['推塔', '对防御塔和水晶造成的伤害'],
  gear: ['装备', '点装备查看名称与效果'],
}
type Metric = keyof typeof metrics
const parts = itemsFor('team')
const gear = [...parts,...recipes]

function roster(game:Battle, side:Team) {
  const order=rolesFor(game.size)
  return game.units.filter(u=>u.kind==='hero' && u.team===side)
    .sort((a,b)=>order.indexOf(a.role!)-order.indexOf(b.role!))
}

function teamLabel(game:Battle, side:Team) {
  const plan=game.plan?.[side]
  const tactics=game.mode==='duel'?duelTacticNames:tacticNames
  return `<b>${side===0?'蓝方':'红方'}</b><span>${difficultyNames[plan?.difficulty??'normal']} · ${tactics[plan?.tactic??'balanced']}</span>`
}

// Upgrades include ranks committed to a recipe. Only list the remaining
// components alongside the finished items, on both score sheets.
function inventory(u:Unit) {
  const result:{slot:number,count:number}[]=[]
  recipes.forEach((_,i)=>{if(u.crafted?.[i]) result.push({slot:parts.length+i,count:1})})
  parts.forEach((_,slot)=>{
    const count=freeComponents(u,slot)
    if(count) result.push({slot,count})
  })
  return result
}

function gearName(slot:number,count:number) {
  return gear[slot].name+(count>1?' ×'+count:'')
}

function equipment(u:Unit, el:HTMLElement) {
  // Inline item art contains SVG definitions. Rebuild only when the
  // inventory changes, keeping the current scroll and focus otherwise.
  const items=inventory(u)
  const key=items.map(({slot,count})=>slot+'-'+count).join(',')
  if(el.dataset.inventory===key) return
  el.dataset.inventory=key
  el.innerHTML=items.map(({slot,count})=>{
    const name=gearName(slot,count)
    return `<button class="live-item" data-item="${slot}" title="${name}" aria-label="${name}">
      ${itemIcon(slot)}${count>1?`<b>${count}</b>`:''}</button>`
  }).join('')||'暂无装备'
}

function value(u:Unit,metric:Metric,duel=false) {
  if(metric==='gear') return duel?u.upgrades.reduce((n,rank)=>n+rank,0):u.crafted?.filter(Boolean).length??0
  return metric==='gold'?earnedGold(u):u.stats[metric]
}

export function liveStats(game:Battle) {
  return `<div class="live-tools">
    <button class="live-toggle" aria-expanded="false" aria-controls="live-stats" title="开关实时数据 I">
      <svg class="icon" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path d="M2 11h4v7H2zm6-9h4v16H8zm6 5h4v11h-4z"/>
      </svg>实时数据<kbd>I</kbd>${icon('right',14)}
    </button>
    <section class="live-stats" id="live-stats" aria-label="双方实时数据" hidden>
      <div class="live-single" hidden><button class="live-back">‹ 返回双方数据</button>${heroReport()}</div>
      <div class="live-tabs" role="group" aria-label="数据分类">
        ${Object.entries(metrics).map(([key,[label]])=>
          `<button data-metric="${key}" aria-pressed="${key==='gold'}">${label}</button>`).join('')}
      </div>
      <div class="live-note"></div>
      <div class="live-scroll">
        ${sides.map(side=>`<section class="live-team" data-side="${side}">
          <div class="live-heading">${teamLabel(game,side)}<strong class="live-total"></strong></div>
          ${roster(game,side).map(u=>`<div class="live-row" data-hero="${u.hero}" data-unit="${u.id}">
            <span class="guide-face">${portrait(u.hero)}</span>
            <button class="live-who" data-peek="${u.id}" aria-label="查看${side?'红':'蓝'}方${heroes[u.hero].name}数据">${heroes[u.hero].name}<small>${roleNames[u.role!]}</small></button>
            <span class="live-bar"><i></i></span>
            <span class="live-number"><b class="live-value"></b><span class="live-wallet"></span></span>
            <div class="live-gear"></div>
          </div>`).join('')}
        </section>`).join('')}
      </div>
    </section>
  </div>`
}

export function mountLiveStats(game:Battle,signal:AbortSignal):()=>void {
  const toggle=app.querySelector<HTMLButtonElement>('.live-toggle')!
  const panel=app.querySelector<HTMLElement>('.live-stats')!
  const note=panel.querySelector<HTMLElement>('.live-note')!
  const single=panel.querySelector<HTMLElement>('.live-single')!
  const inspector=mountHeroReport(single,game,game.player)
  let previous:HTMLButtonElement|undefined
  const tabs=panel.querySelectorAll<HTMLButtonElement>('[data-metric]')
  const teams=sides.map(side=>({
    economy:app.querySelector<HTMLElement>(`.broadcast .side-${side} .team-economy`)!,
    total:panel.querySelector<HTMLElement>(`[data-side="${side}"] .live-total`)!,
    rows:roster(game,side).map(u=>{
      const row=panel.querySelector<HTMLElement>(`.live-row[data-unit="${u.id}"]`)!
      return {u,number:row.querySelector<HTMLElement>('.live-value')!,
        bar:row.querySelector<HTMLElement>('.live-bar i')!,
        wallet:row.querySelector<HTMLElement>('.live-wallet')!,
        equipment:row.querySelector<HTMLElement>('.live-gear')!}
    }),
  }))
  const duel=game.mode==='duel'
  let metric:Metric='gold'
  function update() {
    for(const {rows,economy} of teams) {
      economy.textContent=String(rows.reduce((total,{u})=>total+earnedGold(u),0))
    }
    if(panel.hidden) return
    if(!single.hidden) return inspector.update()
    const highest=metric==='gear'?1:Math.max(1,...teams.flatMap(team=>team.rows.map(({u})=>value(u,metric))))
    for(const {rows,total} of teams) {
      let sum=0
      for(const row of rows) {
        const n=value(row.u,metric,duel)
        sum+=n
        if(metric==='gear') equipment(row.u,row.equipment)
        else {
          row.number.textContent=String(n)
          row.wallet.textContent=metric==='gold'?' / '+row.u.gold:''
          row.bar.style.width=n/highest*100+'%'
        }
      }
      total.textContent=metric==='gear'?(duel?'总等级 ':'成装 ')+sum:String(sum)
    }
  }
  function setMetric(next:Metric) {
    metric=next
    panel.dataset.show=metric
    note.textContent=metrics[metric][1]+' · 点英雄看详情'
    for(const tab of tabs) tab.setAttribute('aria-pressed',String(tab.dataset.metric===metric))
    update()
  }
  function flip() {
    if(overlay.open) return
    panel.hidden=!panel.hidden
    toggle.setAttribute('aria-expanded',String(!panel.hidden))
    if(!panel.hidden) setMetric(metric)
  }
  toggle.onclick=flip
  window.addEventListener('keydown',e=>{
    if(keyCode(e)==='KeyI' && !e.repeat && !ignoreKey(e)) flip()
  },{signal})
  panel.onclick=e=>{
    const button=(e.target as Element).closest('button')
    if(button?.classList.contains('live-back')) {
      single.hidden=true
      setMetric(metric)
      previous?.focus({preventScroll:true})
      return
    }
    const row=(e.target as Element).closest<HTMLElement>('.live-row')
    if(row&&!button?.hasAttribute('data-item')) {
      const u=game.units.find(unit=>unit.id===Number(row.dataset.unit))
      if(!u) return
      previous=row.querySelector<HTMLButtonElement>('[data-peek]')!
      inspector.inspect(u)
      single.hidden=false
      single.querySelector<HTMLButtonElement>('.live-back')!.focus({preventScroll:true})
      panel.scrollTop=0
      return
    }
    if(button?.dataset.metric) setMetric(button.dataset.metric as Metric)
    if(button?.dataset.item) {
      const item=gear[Number(button.dataset.item)]
      note.textContent=item.name+' · '+item.desc
    }
  }
  return update
}

export function finalStats(game:Battle) {
  const columns=['gold','heroDamage','taken','towerDamage'] as const
  return `<details class="final-stats">
    <summary>经济、伤害与装备</summary>
    <div class="final-teams">${sides.map(side=>{
      const members=roster(game,side)
      return `<section data-side="${side}">
        <div class="live-heading">${teamLabel(game,side)}</div>
        <table><thead><tr><th>英雄</th>${columns.map(key=>`<th>${metrics[key][0]}</th>`).join('')}</tr></thead>
          <tbody>${members.map(u=>`<tr><th>${heroes[u.hero].name}</th>
            ${columns.map(key=>`<td>${value(u,key)}</td>`).join('')}</tr>
            <tr><td class="final-gear" colspan="5">${inventory(u).map(({slot,count})=>gearName(slot,count)).join(' · ')||'暂无装备'}</td></tr>`).join('')}</tbody>
          <tfoot><tr><th>合计</th>${columns.map(key=>`<td>${members.reduce((sum,u)=>sum+value(u,key),0)}</td>`).join('')}</tr></tfoot>
        </table>
      </section>`
    }).join('')}</div>
  </details>`
}
