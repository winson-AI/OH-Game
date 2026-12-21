import './style.css'
import './panels.css'
import './battle.css'
import './team.css'
import './expansion.css'
import './preparation.css'
import './formats.css'
import { preparationButton } from './preparation.ts'
import { app, art, keys, notify, overlay, portrait, sound, utilities, remember } from './common.ts'
import { icon, type Icon } from './icons.ts'
import { ignoreKey, keyCode } from './keyboard.ts'
import { heroes } from './game/heroes.ts'
import { passives } from './game/progression.ts'
import { skillIcon } from './skillIcons.ts'
import { guide, records } from './panels.ts'
import { battle } from './battle.ts'
import { recommended, settings, savedPlan, type MatchSelection } from './tactics.ts'
import { defaultPlan, chooseHero, opponentFor, tacticNames, duelTacticNames, difficultyNames } from './game/plans.ts'
import { editPlan } from './planEditor.ts'
import { teamRole } from './game/strategy.ts'
import { roleNames } from './game/map.ts'
import './responsive.css'

const roles:Icon[] = ['sword','bow','crystal','shield','assassin','shield','bolt','bow','swords','crystal']
let hero = 0
let selection:MatchSelection = {mode:'team',role:recommended[hero],size:5,spectator:false}
let selecting = true
let matchCount = 0
function applySelection(value:MatchSelection) {
  selection=value
  if(value.plan) {
    const lead=value.plan[0].picks[0]
    hero=lead.hero
    selection.role=lead.role
    remember('roster.'+value.size,JSON.stringify(value.plan))
  }
  choose(hero,true)
}

// Closing a dialog restores focus to its opener. After confirming a lineup,
// Enter should launch the selected match instead of reopening that dialog.
function confirmSelection(value:MatchSelection) {
  applySelection(value)
  app.querySelector<HTMLButtonElement>('.start')?.focus({preventScroll:true})
}

function displayMode() {
  const {mode,size,spectator}=selection
  const role=teamRole(selection.role,size)
  app.classList.toggle('duel-mode',mode==='duel')
  if (mode==='duel' && app.querySelector('.innate[aria-pressed=true]')) showSkill(0)
  const button = app.querySelector<HTMLButtonElement>('.mode')!
  if(mode==='team') preparationButton(app.querySelector<HTMLButtonElement>('.prepare')!,hero,role)
  const lane=mode==='team'?'<span></span>'+roleNames[role]:''
  button.innerHTML = icon('map',18)+`${size}V${size} <em>${spectator?'观战':'人机'}</em>${lane}`+icon('right',16)
  button.onclick=()=>{
    sound('click')
    settings(hero,selection,confirmSelection)
  }
  const toggle=app.querySelector<HTMLButtonElement>('.watch-toggle')!
  toggle.innerHTML=spectator?icon('sword',18)+'参战':icon('eye',18)+'观战'
  toggle.title=spectator?'切换为亲自上场':'切换为全 AI 观战'
  toggle.onclick=()=>{
    sound('click')
    applySelection({...selection,spectator:!spectator,plan:spectator?undefined:savedPlan(size)})
    notify(spectator?'已切换为亲自上场':`全 AI 观战 · 蓝方${heroes[hero].name}`)
  }
  const custom=app.querySelector<HTMLButtonElement>('.custom-plan')!
  custom.hidden=!spectator
  if(spectator) {
    const plan=selection.plan??defaultPlan(hero,role,size)
    const tactics=mode==='duel'?duelTacticNames:tacticNames
    custom.innerHTML=`<span>${icon('swords',19)} 自定义阵容 ${icon('right',16)}</span>
      <small>${plan.map((p,i)=>`<b>${i?'红':'蓝'} · ${difficultyNames[p.difficulty]} ${tactics[p.tactic]}</b>`).join('')}</small>`
    custom.onclick=()=>{
      sound('click')
      editPlan(plan,size,picked=>confirmSelection({...selection,plan:picked}),()=>{})
    }
  }
  app.querySelector('.start span')!.innerHTML=spectator?icon('eye',30)+'开始观战':icon('swords',30)+'开始对战'
}

function selectScreen() {
  document.title = '云阙战纪 · 英雄选择'
  selecting = true
  app.innerHTML = `<div class="selection">
    <div class="illustration" aria-hidden="true"></div>
    <div class="sparks" aria-hidden="true">${Array.from({length:28},(_,i) =>
      `<i style="left:${(i*37)%100}%;top:${98-(i*59)%76}%;animation-delay:-${i*.93}s;animation-duration:${6+i%7}s"></i>`).join('')}</div>
    <header>
      <div class="logo"><img src="${import.meta.env.BASE_URL}crest.svg" alt=""/>云阙战纪</div>
      <nav aria-label="主菜单">
        <span aria-current="page">${icon('hero')}英雄选择</span>
        <button class="guide-btn">${icon('book')}游戏攻略</button>
        <button class="records-btn">${icon('history')}对战记录</button>
      </nav>
      ${utilities()}
    </header>
    <div class="hero-info"></div>
    <button class="custom-plan" aria-label="自定义阵容" aria-haspopup="dialog" hidden></button>
    <footer>
      <div class="roster" role="group" aria-label="选择英雄">${heroes.map((h,i) =>
        `<button aria-label="选择${h.name}" class="card" data-hero="${i}">
          <span class="frame">${portrait(i)}<span class="card-title">${h.name}</span></span>
          <span class="selected">${icon('check',16)}</span>
        </button>`).join('')}
      </div>
      <div class="launch">
        <div class="match-tools">
          <button class="mode" title="对战设置 · 1V1 / 3V3 / 5V5 / 10V10 · 选择分路" aria-haspopup="dialog"></button>
          <button class="watch-toggle"></button>
        </div>
        <button class="prepare" aria-label="备战 · 召唤师技能与铭文" aria-haspopup="dialog"></button>
        <button class="start" title="方向键选择英雄，按 Enter 开局"><span></span></button>
      </div>
    </footer>
  </div>`
  app.querySelectorAll<HTMLButtonElement>('.card').forEach((b,i) => {
    b.onclick = () => choose(i)
  })
  app.querySelector<HTMLButtonElement>('.guide-btn')!.onclick = () => { sound('click');guide(hero,()=>{}) }
  app.querySelector<HTMLButtonElement>('.records-btn')!.onclick = () => { sound('click');records() }
  app.querySelector<HTMLButtonElement>('.start')!.onclick = launch
  choose(hero, true)
}
function choose(i: number, initial=false) {
  if (!initial) sound('select')
  if (hero!==i) {
    if(selection.plan) chooseHero(selection.plan[0],0,i)
    else selection.role = recommended[i]
  }
  hero = i
  displayMode()
  const h = heroes[hero]
  const image = new Image()
  image.src = art[hero]
  image.alt = ''
  image.className = 'splash'
  app.querySelector('.illustration')!.replaceChildren(image)
  app.querySelectorAll('.card').forEach((card,j) => card.setAttribute('aria-pressed',String(i===j)))
  const info = app.querySelector<HTMLElement>('.hero-info')!
  info.innerHTML = `<section>
    <div class="epithet">${h.title}<span class="trail"></span></div>
    <div class="name-row"><h1>${h.name}</h1></div>
    <div class="properties">
      <strong>${icon(roles[i],21)}${h.role}</strong>
      <span>${h.tags.join(' · ')}</span>
      <span class="difficulty" aria-label="难度 ${h.ratings[3]} 级">难度 <b>${Array.from({length:5},(_,j)=>`<i class="${j<h.ratings[3]?'filled':''}"></i>`).join('')}</b></span>
    </div>
    <div class="ability-label">英雄技能<span class="trail"></span></div>
    <div class="abilities">${h.skills.map((s,j)=>
      `<button class="ability" aria-label="${keys[j]} ${s.name}"><span>${skillIcon(i,j)}</span><kbd>${keys[j]}</kbd></button>`).join('')}
      <button class="ability innate" aria-label="被动 ${passives[i].name}"><span>${skillIcon(i,3)}</span><kbd>被动</kbd></button>
    </div>
    <div class="skill-details" aria-live="polite"></div>
    <button class="read-guide">${icon('book',18)}英雄攻略 ${icon('right',16)}</button>
  </section>`
  info.querySelectorAll<HTMLButtonElement>('.ability').forEach((b,j)=>{
    b.onclick = () => {sound('click');showSkill(j)}
    b.onpointerenter = e => {if(e.pointerType==='mouse') showSkill(j)}
    b.onfocus = () => showSkill(j)
  })
  info.querySelector<HTMLButtonElement>('.read-guide')!.onclick = () => { sound('click');guide(hero,()=>{},1) }
  showSkill(0)
}
function showSkill(slot:number) {
  const skill = heroes[hero].skills[slot] ?? passives[hero]
  app.querySelectorAll('.ability').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===slot)))
  app.querySelector('.skill-details')!.innerHTML = `<div><strong>${skill.name}</strong>
    <span>${'cd' in skill ? icon('clock',15)+'冷却 '+skill.cd+' 秒' : '团队战 · 被动技能'}</span></div><p>${skill.desc}</p>`
}
function launch() {
  selecting = false
  // Drop any selection toast before drawing the initial battle instructions.
  document.getElementById('status')?.classList.remove('show')
  const {mode,size,spectator}=selection
  const role=teamRole(selection.role,size)
  const plan=spectator?selection.plan??defaultPlan(hero,role,size):undefined
  const duel=[4,3,2,1,0,7,6,5,8,9].filter(i=>i!==hero)
  const opponent=plan?.[1].picks[0].hero??(mode==='team'?opponentFor(hero,role,matchCount):duel[matchCount%duel.length])
  matchCount++
  battle(hero,opponent,selectScreen,launch,mode,role,{size,spectator,plan})
}
window.addEventListener('keydown', e => {
  if (!selecting || overlay.open || ignoreKey(e) || e.repeat) return
  const code=keyCode(e)
  if (code==='ArrowLeft' || code==='ArrowRight') {
    e.preventDefault()
    choose((hero + (code==='ArrowLeft'?-1:1) + heroes.length) % heroes.length)
    app.querySelector<HTMLButtonElement>('.card[aria-pressed="true"]')?.focus({preventScroll:true})
  }
  const i = keys.findIndex(key=>'Key'+key===code)
  if (i>=0) showSkill(i)
  if ((code==='Enter' || code==='NumpadEnter') && (!(e.target instanceof HTMLButtonElement) || e.target.matches('.card[aria-pressed=true], .start'))) {
    e.preventDefault()
    launch()
  }
})
if (import.meta.env.MODE === 'harmony') {
  window.addEventListener('yunq-back', event => {
    if (overlay.open) {
      event.preventDefault()
      if (overlay.classList.contains('result')) overlay.querySelector<HTMLButtonElement>('.return')?.click()
      else overlay.dispatchEvent(new Event('cancel', {cancelable:true}))
    } else if (!selecting) {
      event.preventDefault()
      app.querySelector<HTMLButtonElement>('.pause')?.click()
    }
  })
}
selectScreen()

