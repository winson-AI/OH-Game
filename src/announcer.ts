import { app, clock, portrait, sound } from './common.ts'
import { heroes } from './game/heroes.ts'
import { campNames } from './game/map.ts'
import type { KillEvent } from './game/telemetry.ts'
import type { Battle } from './game/types.ts'
import { icon } from './icons.ts'

const sides=['蓝方','红方','野区']

function sourceLabel(kill:KillEvent) {
  if(kill.killer!==undefined) return heroes[kill.killer].name
  if(kill.camp) return campNames[kill.camp]
  if(kill.source==='tower') return '防御塔'
  if(kill.source==='core') return '水晶'
  return '小兵'
}

function entry(kill:KillEvent,detail=false) {
  const name=sourceLabel(kill)
  const victim=heroes[kill.victim].name
  const streak=kill.first?'首杀':kill.multi>1?(['','','双杀','三杀','四杀','五杀'][kill.multi]??kill.multi+' 连杀'):'击杀'
  return `<div class="kill-entry faction-${kill.team}">
    <span class="kill-time">${clock(kill.time)}</span>
    <span class="guide-face">${kill.killer===undefined?icon(kill.team===2?'crystal':'castle',16):portrait(kill.killer)}</span>
    <span>${sides[kill.team]} · ${name}</span>
    <strong>${streak}</strong>
    <span class="victim faction-${kill.victimTeam}">${sides[kill.victimTeam]} · ${victim}</span>
    <span class="guide-face faction-${kill.victimTeam}">${portrait(kill.victim)}</span>
    ${detail&&kill.assistants?.length?`<small class="kill-assists">助攻　${kill.assistants.map(id=>heroes[id].name).join('、')}</small>`:''}
  </div>`
}

export function killHistory(game:Battle) {
  if(!game.killLog.length) return ''
  return `<details class="kill-history"><summary>击杀记录 · ${game.killLog.length} 条</summary>
    <div>${game.killLog.slice().reverse().map(kill=>entry(kill,true)).join('')}</div></details>`
}

// Events use match time. Banner lifetimes use unpaused viewing time so each
// announcement stays readable even at 4x and vanishes only during playback.
export function mountFeed(game:Battle) {
  const feed=app.querySelector<HTMLElement>('.kill-feed')!
  let cursor=0,elapsed=0
  const expiry:number[]=[]
  return (dt:number)=>{
    elapsed+=dt
    if(cursor<game.killLog.length) sound('attack')
    while(cursor<game.killLog.length) {
      feed.insertAdjacentHTML('beforeend',entry(game.killLog[cursor++]))
      expiry.push(elapsed+4)
    }
    while(expiry.length>3 || expiry[0]<=elapsed) {
      expiry.shift()
      feed.firstElementChild?.remove()
    }
  }
}
