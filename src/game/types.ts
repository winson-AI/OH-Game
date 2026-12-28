import type { MatchPlan } from './plans.ts'
import type { KillEvent } from './telemetry.ts'
import type { Camp, Lane, Mode, Role, TeamSize, Tier } from './map.ts'
export type Team = 0 | 1 // blue (left), red (right)
export type Point = { x:number, y:number }
export type Skill = { name: string, desc: string, cd: number, range: number, kind: 'dash'|'aoe'|'line'|'buff'|'target' }
export type Hero = {
  name:string, title:string, role:string, tags:string[], intro:string, tactics:string, combo:string,
  ratings: [number,number,number,number], // 1-5 输出 生存 机动 难度
  skills: [Skill,Skill,Skill]
}
export interface Unit extends Point {
  id:number, team:Team|2, kind:'hero'|'minion'|'ranged'|'tower'|'core'|'monster',
  lane:Lane, role?:Role, tier?:Tier, elite?:boolean, buff?:number,
  camp?:Camp, redBuff?:number, blueBuff?:number, bossBuff?:number,
  summoner:number, summonerCd:number, runes?:number[], crafted?:boolean[],
  recallTime:number, revealed:number,
  hero:number, // roster index for hero, -1 otherwise
  hp:number,maxHp:number,radius:number,range:number,facing:number, // radians
  moving:boolean,attackAnim:number, // remaining seconds
  shield:number, stunned:number, slowed:number, respawn:number,level:number,
  gold:number, kills:number, deaths:number, assists:number, cs:number, // creeps killed
  cds:number[], upgrades:number[], // damage, hp, haste, movement, armor, lifesteal
  damage:number
  lastHeroDamageAt?:number
  stats:{totalDamage:number,heroDamage:number,taken:number,towerDamage:number,absorbed:number}
}
export interface Shot extends Point {team:Team|2, target:Point, kind:string, hero:number, sourceId?:number, targetId?:number}
export interface Effect extends Point {
  team:Team|2, kind:string, hero:number, age:number, duration:number,
  to?:Point, radius?:number, text?:string, angle?:number, recipient?:number, sourceId?:number
}
export interface Battle {
  mode:Mode, scores:[number,number],
  readonly size:TeamSize, readonly spectator:boolean,
  readonly plan?:MatchPlan, readonly killLog:KillEvent[],
  units:Unit[], shots:Shot[], effects:Effect[], player:Unit, enemy:Unit,
  time:number, winner:Team|null, nextWave:number, // seconds remaining
  move(p:Point):void, // click to move
  direction(p:Point):void, // WASD (-1..1) or zero, called on key changes
  attack(p?:Point):void, // approach + attack nearest / specified enemy
  cast(slot:number, aim?:Point):boolean, // 0,1,2, undefined auto aim
  summon(aim?:Point):boolean,
  craft(slot:number):boolean,
  readonly route: Point[],
  visible(u:Unit,team?:Team):boolean,
  unlocked(u:Unit):boolean,
  recall():boolean,
  buy(slot:number):boolean,
  tick(dt:number):void // seconds
}
