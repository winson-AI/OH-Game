import './planEditor.css'
import { overlay, portrait, sound } from './common.ts'
import { heroes } from './game/heroes.ts'
import { roleNames, type Role, type TeamSize } from './game/map.ts'
import {
  chooseHero, chooseRole, defaultPlan, difficultyNames, duelTacticHints, duelTacticNames, rolesFor, tacticHints, tacticNames,
  type Difficulty, type MatchPlan, type Tactic,
} from './game/plans.ts'
import { icon } from './icons.ts'
import { closePanel, panel } from './panels.ts'

const sides = ['蓝方', '红方']
const option = (id:string|number, name:string) => `<option value="${id}">${name}</option>`
const options = (choices:Record<string,string>) =>
  Object.entries(choices).map(([id,name])=>option(id,name)).join('')

function teamControls(side:string, index:number, size:TeamSize) {
  const heroOptions = heroes.map((h,i)=>option(i,h.name)).join('')
  const lanes = rolesFor(size).map(role=>option(role,roleNames[role])).join('')
  return `<section data-side="${index}" aria-label="${side}阵容">
    <div class="plan-settings">
      <h3>${icon('crystal')}${side}</h3>
      <label>AI 难度<span class="plan-select">
        <select data-difficulty aria-label="${side} AI 难度">${options(difficultyNames)}</select>
      </span></label>
      <label>战术策略<span class="plan-select">
        <select data-tactic aria-label="${side}战术">${options(size===1?duelTacticNames:tacticNames)}</select>
      </span></label>
    </div>
    <p class="tactic-hint" aria-live="polite"></p>
    ${Array.from({length:size},(_,slot)=>`<div class="plan-member">
      <span class="guide-face" aria-hidden="true"></span>
      <span class="plan-select"><select data-hero-slot="${slot}" aria-label="${side}第 ${slot+1} 位英雄">${heroOptions}</select></span>
      <span class="plan-class"></span>
      <span class="plan-select"><select data-role-slot="${slot}" aria-label="${side}第 ${slot+1} 位分路" ${size===1?'disabled':''}>${lanes}</select></span>
    </div>`).join('')}
  </section>`
}

export function editPlan(initial:MatchPlan, size:TeamSize, save:(plan:MatchPlan)=>void, back:()=>void) {
  let draft = structuredClone(initial)
  const hints = size===1 ? duelTacticHints : tacticHints
  const intro = size===1 ? '固定中路对决，可分别设置双方英雄、难度与战术。'
    : size===10 ? '每个位置两人。选中队内已有的英雄或分路时自动互换。'
    : '选中队内已有的英雄或分路时自动互换。'
  panel('自定义阵容',`
    <p class="plan-intro"><strong>${size}V${size} 全 AI 观战</strong>${intro}</p>
    <div class="plan-sides">${sides.map((side,i)=>teamControls(side,i,size)).join('')}</div>
    <p class="plan-lead" aria-live="polite"></p>
    <div class="plan-actions">
      <button class="reset-plan">恢复推荐</button>
      <button class="plain-btn cancel-plan">取消</button>
      <button class="gold-btn save-plan">保存阵容</button>
    </div>`, `plan-editor plan-${size}`, back)

  const sections = overlay.querySelectorAll<HTMLElement>('.plan-sides section')
  const lead = overlay.querySelector<HTMLElement>('.plan-lead')!

  // Update values in place so swaps preserve the focused control and scroll position.
  function sync(side:number) {
    const team = draft[side], section = sections[side]
    section.querySelector<HTMLSelectElement>('[data-difficulty]')!.value = team.difficulty
    section.querySelector<HTMLSelectElement>('[data-tactic]')!.value = team.tactic
    section.querySelector('.tactic-hint')!.textContent = hints[team.tactic]
    section.querySelectorAll('.plan-member').forEach((row,i)=>{
      const {hero,role} = team.picks[i]
      row.querySelector('.guide-face')!.innerHTML = portrait(hero)
      row.querySelector('.plan-class')!.textContent = heroes[hero].role
      row.querySelector<HTMLSelectElement>('[data-hero-slot]')!.value = String(hero)
      row.querySelector<HTMLSelectElement>('[data-role-slot]')!.value = role
    })
    if(side===0) {
      const {hero,role} = team.picks[0]
      lead.textContent = size===1 ? '单路仅开放三件基础装备，不携带召唤师技能和铭文。'
        : `蓝方首位同步到选人页，沿用${heroes[hero].name}的${roleNames[role]}备战配置。`
    }
  }

  sections.forEach((section,side)=>{
    sync(side)
    section.onchange = event=>{
      const control = event.target
      if(!(control instanceof HTMLSelectElement)) return
      const {heroSlot,roleSlot,difficulty,tactic} = control.dataset
      const team = draft[side]
      if(heroSlot!==undefined) chooseHero(team,Number(heroSlot),Number(control.value))
      else if(roleSlot!==undefined) chooseRole(team,Number(roleSlot),control.value as Role)
      else if(difficulty!==undefined) team.difficulty = control.value as Difficulty
      else if(tactic!==undefined) team.tactic = control.value as Tactic
      sound('click')
      sync(side)
    }
  })
  overlay.querySelector<HTMLButtonElement>('.reset-plan')!.onclick = ()=>{
    const {hero,role} = draft[0].picks[0]
    draft = defaultPlan(hero,role,size)
    sync(0)
    sync(1)
    sound('click')
  }
  overlay.querySelector<HTMLButtonElement>('.cancel-plan')!.onclick = ()=>{
    closePanel()
    back()
  }
  overlay.querySelector<HTMLButtonElement>('.save-plan')!.onclick = ()=>{
    sound('select')
    closePanel()
    save(draft)
  }
}
