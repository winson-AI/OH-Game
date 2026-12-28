import { validSummaries, type HeroSnapshot } from './game/telemetry.ts'
import { icon } from './icons.ts'
import { heroes } from './game/heroes.ts'
import type { Mode, Role, TeamSize } from './game/map.ts'

export const app = document.querySelector<HTMLElement>('#app')!
export const overlay = document.querySelector<HTMLDialogElement>('#overlay')!
export const keys = ['Q', 'E', 'R']
export const art = ['zhaoye', 'jinyu', 'ningshuang', 'panyue', 'youlan','muge','leishuo','xianyue','yanjun','landeng'].map(name => `${import.meta.env.BASE_URL}art/${name}.webp`)
const faces = [
  [72, 28], [68, 21], [68, 20], [71, 11], [71, 26],
  [69, 18], [68, 24], [70, 21], [73, 24], [74, 21],
]
export function portrait(i: number) {
  const [x, y] = faces[i]
  return `<span class="portrait" style="background-image:url(${art[i]});background-position:${x}% ${y}%"></span>`
}

export function clock(seconds: number) {
  return [Math.floor(seconds/60), Math.floor(seconds%60)].map(n => String(n).padStart(2, '0')).join(':')
}

let timer = 0
export function notify(message: string) {
  const status = document.querySelector('#status')!
  status.textContent = message
  status.classList.add('show')
  clearTimeout(timer)
  timer = window.setTimeout(() => status.classList.remove('show'), 1800)
  const current = timer
  // A later success can dismiss its own warning, never a newer notification.
  return () => {
    if (timer !== current) return
    clearTimeout(current)
    status.classList.remove('show')
  }
}

export function remember(key:string, value:string) {
  try { localStorage.setItem('yunq.' + key, value) } catch { /* storage may be disabled */ }
}
export function recall(key:string) {
  try { return localStorage.getItem('yunq.' + key) } catch { return null }
}

export interface RecordEntry {
  hero: number, enemy: number, won: boolean, kills: number, deaths: number, assists?: number, cs: number, time: number, date: number
  mode?:Mode, role?:Role, size?:TeamSize, scores?:[number,number], summaries?:HeroSnapshot[]
}
function history(key:string): RecordEntry[] {
  try {
    const list = JSON.parse(recall(key) ?? '[]')
    return list.filter((r: RecordEntry) => r && typeof r.won === 'boolean' &&
      [r.hero, r.enemy, r.kills, r.deaths, r.assists??0, r.cs, r.time, r.date].every(n => Number.isFinite(n) && n >= 0) &&
      heroes[r.hero] && heroes[r.enemy])
      .map((r:RecordEntry)=>({...r,summaries:validSummaries(r.summaries)?r.summaries:undefined}))
  } catch { return [] }
}
export const matches = history('matches')
export const observations = history('observations').filter(r=>Array.isArray(r.scores) &&
  r.scores.length===2 && r.scores.every(score=>Number.isSafeInteger(score) && score>=0))

let soundEnabled = recall('sound') !== 'off'
let audio: AudioContext | undefined
// A disconnected audio device should leave controls and the animation loop live.
// Keep the saved preference so a fresh session can retry the output device.
function audioUnavailable(ctx?:AudioContext) {
  if (audio!==ctx) return
  audio=undefined
  soundEnabled=false
  if (ctx && ctx.state!=='closed') void ctx.close().catch(()=>{})
  refreshUtilities()
  notify('音频设备不可用，已临时静音')
}
function chime(freq:number, to:number, delay:number, duration:number, gain:number, type:OscillatorType) {
  if (!audio) return
  const osc = audio.createOscillator(), level = audio.createGain()
  const t = audio.currentTime + delay
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  osc.frequency.exponentialRampToValueAtTime(to, t + duration)
  level.gain.setValueAtTime(.0001, t)
  level.gain.linearRampToValueAtTime(gain, t + .012)
  level.gain.exponentialRampToValueAtTime(.0001, t + duration)
  osc.connect(level).connect(audio.destination)
  osc.start(t)
  osc.stop(t + duration)
}
export function sound(event: 'click'|'select'|'cast'|'attack'|'hit'|'coin'|'start'|'win'|'lose') {
  if (!soundEnabled || !window.AudioContext) return
  if (!audio) {
    try {
      const ctx=audio=new AudioContext()
      ctx.addEventListener('error',()=>audioUnavailable(ctx),{once:true})
    } catch {
      audioUnavailable(audio)
      return
    }
  }
  const ctx=audio
  if(ctx.state==='closed') return audioUnavailable(ctx)
  if(ctx.state==='suspended') void ctx.resume().catch(()=>audioUnavailable(ctx))
  if (event === 'attack') return chime(280, 75, 0, .15, .066, 'triangle')
  if (event === 'hit') return chime(145, 40, 0, .18, .073, 'sine')
  if (event === 'cast') {
    chime(620, 132, 0, .3, .09, 'triangle')
    chime(390, 990, .05, .45, .05, 'sine')
    return
  }
  const notes = {
    select: [440, 660], click:[780], coin:[988, 1318],
    start:[220, 330, 440, 660], win:[330, 440, 554, 660, 880], lose:[330, 293, 220, 165],
  }[event]
  notes.forEach((n,i) => chime(n, n*.997, i*(notes.length>2 ? .12 : .055), event==='click' ? .18 : .8, .062, 'sine'))
}
declare global {
  interface Window {
    yunqScreen?: { rotate: (mode: string) => void }
  }
}

// ArkWeb registers this single-purpose control on phones. Desktop windows
// keep their normal system resizing and the browser keeps fullscreen.
const directions = ['system', 'landscape', 'portrait']
const labels = ['跟随系统', '切换横屏', '切换竖屏']
let direction = 0
export function orientationButton(inMenu = false) {
  if (import.meta.env.MODE !== 'harmony' || !window.yunqScreen) return ''
  const next = labels[(direction + 1) % directions.length]
  return inMenu
    ? `<button class="plain-btn rotate-screen">${next}</button>`
    : `<button class="icon-button rotate-screen" aria-label="${next}" title="${next}">${icon('rotate')}</button>`
}
if (import.meta.env.MODE === 'harmony') {
  window.addEventListener('yunq-orientation', event => {
    const index = directions.indexOf((event as CustomEvent<string>).detail)
    if (index < 0) return notify('当前窗口无法切换方向')
    direction = index
    refreshUtilities()
    const button = overlay.querySelector('.rotate-screen')
    if (button) button.outerHTML = orientationButton(true)
    notify(['跟随系统旋转', '已选择横屏', '已选择竖屏'][direction])
  })
}
export function utilities() {
  return `<div class="utilities">
    <button class="icon-button sound" aria-label="${soundEnabled?'关闭音效':'开启音效'}">${icon(soundEnabled?'volume':'muted')}</button>
    ${orientationButton()}
    ${import.meta.env.MODE!=='harmony' && document.fullscreenEnabled ? `<button class="icon-button fullscreen" aria-label="${document.fullscreenElement?'退出全屏':'进入全屏'}">${icon(document.fullscreenElement?'shrink':'fullscreen')}</button>` : ''}
  </div>`
}
function refreshUtilities() {
  document.querySelectorAll('.utilities').forEach(el => el.outerHTML = utilities())
}
document.addEventListener('fullscreenchange', refreshUtilities)
document.addEventListener('click', (e) => {
  const target = (e.target as Element).closest('button')
  if (target?.matches('.rotate-screen')) {
    window.yunqScreen?.rotate(directions[(direction + 1) % directions.length])
  }
  if (target?.matches('.sound')) {
    soundEnabled = !soundEnabled
    remember('sound', soundEnabled ? 'on' : 'off')
    sound('click')
    refreshUtilities()
  }
  if (target?.matches('.fullscreen')) {
    const toggle = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
    toggle.catch(()=> notify('浏览器未允许全屏显示'))
  }
})

