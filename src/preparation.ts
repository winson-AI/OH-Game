import { overlay, portrait, recall, remember, sound } from './common.ts'
import { roleNames, type Role } from './game/map.ts'
import { recommendedRunes, runeSlots } from './game/loadout.ts'
import { recommendedSummoner, summoners } from './game/summoners.ts'
import { heroes } from './game/heroes.ts'
import { panel, closePanel } from './panels.ts'
import { icon, type Icon } from './icons.ts'

export type Preparation = { summoner:number, runes:number[] }
const keyFor=(hero:number,role:Role)=>`build.${hero}.${role}`
const defaults=(hero:number,role:Role):Preparation=>({summoner:recommendedSummoner(role),runes:recommendedRunes(hero)})

export function preparationFor(hero:number,role:Role):Preparation {
  try {
    const value=JSON.parse(recall(keyFor(hero,role)) ?? 'null')
    if(value && Number.isInteger(value.summoner) && summoners[value.summoner] &&
      Array.isArray(value.runes) && value.runes.length===runeSlots.length &&
      runeSlots.every((s,i)=>Number.isInteger(value.runes[i]) && s.choices[value.runes[i]])) {
      return {summoner:value.summoner,runes:value.runes}
    }
  } catch { /* An older or damaged save falls back to the hero's suggested build. */ }
  return defaults(hero,role)
}

const art=[
  ['#272389','#9762ff','#70f4ff','M1 51 35 11 25 31 40 29 63 10 34 52 41 34 25 36Z M6 56 28 39 19 51Z M39 23 51 7 60 6Z'],
  ['#075148','#17ae7b','#bdffc7','M27 9H37V26H54V36H37V53H27V36H10V26H27Z M4 43Q17 49 24 56Q10 55 4 43 M60 43Q47 49 40 56Q54 55 60 43'],
  ['#772516','#fb6427','#fff09b','M6 10 27 19 32 6 37 19 58 10 48 34 40 30 34 56 30 56 24 30 16 34Z M11 34 27 56 14 49Z M53 34 37 56 50 49Z'],
  ['#10378a','#137ee8','#98faff','M32 3 38 24 58 11 46 30 61 32 44 36 52 52 36 41 32 61 27 41 12 52 20 36 4 32 17 30 6 11 26 24Z'],
]
let seq=0
export function summonerIcon(slot:number) {
  const [dark,bright,light,shape]=art[slot]
  const id='summon'+(++seq)
  return `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
    <defs><radialGradient id="${id}"><stop stop-color="${bright}"/><stop offset=".78" stop-color="${dark}"/><stop offset="1" stop-color="#0a1125"/></radialGradient>
    <linearGradient id="${id}light" x2=".25" y2="1"><stop stop-color="white"/><stop offset=".55" stop-color="${light}"/><stop offset="1" stop-color="${bright}"/></linearGradient></defs>
    <circle cx="32" cy="32" r="32" fill="url(#${id})"/>
    <g stroke="${light}" fill="none"><circle cx="32" cy="32" r="27" opacity=".45"/><ellipse cx="32" cy="32" rx="32" ry="14" transform="rotate(-33 32 32)" opacity=".7"/></g>
    <path fill="url(#${id}light)" stroke="${light}" stroke-width=".6" d="${shape}"/>
    <path fill="white" d="M32 20 34 30 44 32 34 34 32 44 30 34 20 32 30 30ZM15 10 16 14 20 15 16 16 15 20 14 16 10 15 14 14Z"/>
  </svg>`
}

const glyphs:Icon[][]=[['sword','bolt'],['shield','crystal'],['bow','clock']]
function rune(i:number,j:number) {
  return `<span class="rune rune-${i}">${icon(glyphs[i][j],18)}</span>`
}

export function preparationButton(button:HTMLButtonElement,hero:number,role:Role) {
  const build=preparationFor(hero,role)
  button.innerHTML=`<span class="talent-art">${summonerIcon(build.summoner)}</span>
    <span>备战<small>${summoners[build.summoner].name}</small></span>
    <span class="rune-row">${build.runes.map((j,i)=>rune(i,j)).join('')}</span>${icon('right',16)}`
  button.title='召唤师技能与铭文 · '+build.runes.map((j,i)=>runeSlots[i].choices[j].name).join(' / ')
  button.onclick=()=>{
    const draft=preparationFor(hero,role)
    const suggested=defaults(hero,role)
    panel('战前配置',`<div class="prep-hero"><span class="guide-face">${portrait(hero)}</span>
      <strong>${heroes[hero].name} · ${roleNames[role]}</strong><small>按英雄与分路保存</small>
      <button class="reset-build">恢复推荐</button></div>
      <h3>召唤师技能 <small>四选一 · 按 T 施放</small></h3>
      <div class="talents">${summoners.map((s,i)=>`<button data-talent="${i}">
        <span class="talent-art">${summonerIcon(i)}</span><span>${s.name}<small>${s.cd} 秒</small></span></button>`).join('')}</div>
      <p class="talent-detail" aria-live="polite"></p>
      <h3>铭文 <small>每组选择一枚</small></h3>
      <div class="rune-slots">${runeSlots.map((s,i)=>`<section><b>${s.name}</b>
        ${s.choices.map((c,j)=>`<button data-rune="${i}-${j}">${rune(i,j)}<span>${c.name}<small>${c.desc}</small></span></button>`).join('')}</section>`).join('')}</div>
      <button class="gold-btn save-build">保存配置</button>`,'preparation',()=>{})
    const talents=[...overlay.querySelectorAll<HTMLButtonElement>('[data-talent]')]
    const runes=[...overlay.querySelectorAll<HTMLButtonElement>('[data-rune]')]
    function update(){
      talents.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===draft.summoner)))
      runes.forEach(b=>{
        const [i,j]=b.dataset.rune!.split('-').map(Number)
        b.setAttribute('aria-pressed',String(draft.runes[i]===j))
      })
      overlay.querySelector('.talent-detail')!.textContent=summoners[draft.summoner].desc
      sound('click')
    }
    talents.forEach((b,i)=>b.onclick=()=>{draft.summoner=i;update()})
    runes.forEach(b=>b.onclick=()=>{
      const [i,j]=b.dataset.rune!.split('-').map(Number)
      draft.runes[i]=j
      update()
    })
    overlay.querySelector<HTMLButtonElement>('.reset-build')!.onclick=()=>{
      draft.summoner=suggested.summoner
      draft.runes=[...suggested.runes]
      update()
    }
    overlay.querySelector<HTMLButtonElement>('.save-build')!.onclick=()=>{
      remember(keyFor(hero,role),JSON.stringify(draft))
      preparationButton(button,hero,role)
      sound('select')
      closePanel()
    }
    update()
  }
}
