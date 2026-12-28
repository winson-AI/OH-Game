import { portrait } from './common.ts'
import { heroes } from './game/heroes.ts'
import { roleNames } from './game/map.ts'
import { heroSnapshot, type HeroSnapshot } from './game/telemetry.ts'
import type { Battle, Unit } from './game/types.ts'
import './heroReport.css'

export const kda=(u:Pick<Unit,'kills'|'deaths'|'assists'>)=>[u.kills,u.deaths,u.assists].join(' / ')

const fields=[
  ['gold','可用金币'],['earned','累计金币'],['attack','攻击力'],
  ['heroDamage','对英雄伤害'],['towerDamage','推塔伤害'],['totalDamage','总伤害'],
  ['taken','承受伤害'],['absorbed','护盾吸收'],['defense','普攻 / 技能减伤'],
] as const

// The same card is used on the HUD, the scoreboard and the final result.
export function heroReport() {
  return `<div class="hero-report" role="region" aria-label="单英雄数据">
    <div class="report-head">
      <button data-cycle="-1" aria-label="上一位英雄">‹</button>
      <span class="guide-face"></span>
      <div class="report-who"><b></b><span></span></div>
      <div class="report-kda"><span>击杀 / 阵亡 / 助攻</span><b></b></div>
      <button data-cycle="1" aria-label="下一位英雄">›</button>
    </div>
    <dl>${fields.map(([key,label])=>`<div><dt>${label}</dt><dd data-stat="${key}"></dd></div>`).join('')}</dl>
    <div class="report-note"></div>
  </div>`
}

export function mountHeroReport(parent:HTMLElement,game:Battle,initial:Unit|undefined,onInspect?:(u:Unit)=>void) {
  const actors=game.units.filter(u=>u.kind==='hero')
  return inspector(parent,actors,initial,!game.spectator?game.player.id:undefined,game.mode==='duel',
    u=>game.spectator||game.winner!==null||game.visible(u)?heroSnapshot(u,game.mode):undefined,onInspect)
}

export function mountSavedReport(parent:HTMLElement,rows:HeroSnapshot[],watching:boolean) {
  return inspector(parent,rows,rows[0],watching?undefined:rows[0].id,rows.length===2,u=>u)
}

function inspector<T extends Unit|HeroSnapshot>(parent:HTMLElement,actors:T[],initial:T|undefined,playerId:number|undefined,
  duel:boolean,read:(actor:T)=>HeroSnapshot|undefined,onInspect?:(u:T)=>void) {
  const root=parent.querySelector<HTMLElement>('.hero-report')!
  let active=initial
  const medal=root.querySelector<HTMLElement>('.guide-face')!
  const name=root.querySelector<HTMLElement>('.report-who b')!
  const meta=root.querySelector<HTMLElement>('.report-who span')!
  const score=root.querySelector<HTMLElement>('.report-kda b')!
  const note=root.querySelector<HTMLElement>('.report-note')!
  const values=root.querySelectorAll<HTMLElement>('dd')
  const labels=parent.querySelectorAll<HTMLElement>('[data-inspect]')
  function set(el:HTMLElement,value:string) {
    if(el.textContent!==value) el.textContent=value
  }
  function update() {
    const u=active
    root.hidden=!u
    if(!u) return
    const known=read(u)
    if(root.dataset.heroId!==String(u.id)) {
      root.dataset.heroId=String(u.id)
      root.dataset.side=String(u.team)
      medal.innerHTML=portrait(u.hero)
      set(name,heroes[u.hero].name+(u.id===playerId?' · 我':''))
      for(const item of labels) item.setAttribute('aria-pressed',String(item.dataset.inspect===String(u.id)))
    }
    set(meta,(u.team?'红方':'蓝方')+' · '+roleNames[u.role!]+(known?' · Lv.'+u.level:''))
    set(score,kda(u))
    const data=known ? [known.gold,known.earned,known.damage,known.heroDamage,known.towerDamage,known.totalDamage,
      known.taken,known.absorbed,known.basicDefense+'% / '+known.skillDefense+'%'] : null
    values.forEach((el,i)=>set(el,data?String(data[i]):'—'))
    set(note,!known?'视野外 · 暂不显示经济、伤害和防御':
      '防御 · '+(duel?'单路无装备减伤':'减伤不含建筑攻击与固定伤害')+'　当前护盾 '+u.shield)
  }
  function inspect(unit:T) {
    active=unit
    update()
    onInspect?.(unit)
  }
  for(const button of root.querySelectorAll<HTMLButtonElement>('[data-cycle]')) {
    button.onclick=()=>{
      const step=Number(button.dataset.cycle)
      const current=active?actors.indexOf(active):step>0?-1:0
      const i=(current+step+actors.length)%actors.length
      inspect(actors[i])
      if(root.closest('dialog')) root.scrollIntoView({block:'nearest'})
    }
  }
  for(const button of labels) button.onclick=()=>{
    const u=actors.find(unit=>String(unit.id)===button.dataset.inspect)
    if(!u) return
    inspect(u)
    root.scrollIntoView({block:'nearest'})
  }
  update()
  if(initial) onInspect?.(initial)
  return {update,inspect}
}
