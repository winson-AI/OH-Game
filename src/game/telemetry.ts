import { defense, itemsFor } from './progression.ts'
import { recipes } from './loadout.ts'
import type { Unit,Team } from './types.ts'
import { roleNames, type Mode } from './map.ts'
import { heroes } from './heroes.ts'

// Crafting reserves existing ranks without removing them, so add only the
// recipe fee to the cost of the purchased ranks. There is no selling.
export function earnedGold(u:Unit):number {
  const items=itemsFor('team')
  const spent=u.upgrades.reduce((sum,n,i)=>sum+n*items[i].cost,0)
  return u.gold+spent+recipes.reduce((sum,r,i)=>sum+(u.crafted?.[i]?r.cost:0),0)
}

// Store only the numeric scoreboard, never an actor's target graph.
export function heroSnapshot(u:Unit,mode:Mode) {
  const {id,team,hero,role,level,kills,deaths,assists,gold,damage,shield}=u
  const reduction=(basic:boolean)=>mode==='team'?Math.round(defense(u,basic)*10000)/100:0
  return {id,team,hero,role,level,kills,deaths,assists,gold,damage,shield,
    earned:earnedGold(u), ...u.stats, basicDefense:reduction(true),skillDefense:reduction(false)}
}

export type HeroSnapshot=ReturnType<typeof heroSnapshot>

export function validSummaries(data:HeroSnapshot[]|undefined):data is HeroSnapshot[] {
  return Array.isArray(data)&&[2,6,10,20].includes(data.length)&&data.every(u=>
    u&&Number.isInteger(u.hero)&&!!heroes[u.hero]&&[0,1].includes(u.team)&&Object.hasOwn(roleNames,u.role!)&&
    [u.id,u.level,u.kills,u.deaths,u.assists,u.gold,u.damage,u.shield,u.earned,u.totalDamage,u.heroDamage,
      u.towerDamage,u.taken,u.absorbed,u.basicDefense,u.skillDefense].every(n=>Number.isFinite(n)&&n>=0))
    &&new Set(data.map(u=>u.id)).size===data.length
}

export function recordDamage(source:Unit,target:Unit,lost:number,absorbed=0) {
  if(source.kind==='hero') source.stats.totalDamage+=lost
  if(target.kind==='hero') {
    target.stats.taken+=lost
    target.stats.absorbed+=absorbed
    if(source.kind==='hero') source.stats.heroDamage+=lost
  } else if(source.kind==='hero' && (target.kind==='tower' || target.kind==='core')) {
    source.stats.towerDamage+=lost
  }
}

export const assistWindow=8

// Only roster members are stored. Repeated hits refresh one timestamp.
// Starting a new life discards all contributions to the previous one.
export class Assists {
  private damage=new Map<Unit,Map<Unit,number>>()
  private support=new Map<Unit,Map<Unit,number>>()

  record(source:Unit,target:Unit,now:number) {
    if(source===target||source.kind!=='hero'||target.kind!=='hero')return
    const ledger=source.team===target.team?this.support:this.damage
    let row=ledger.get(target)
    if(!row) ledger.set(target,row=new Map())
    row.set(source,now)
  }

  settle(victim:Unit,killer:Unit|undefined,now:number) {
    const contributors=new Set<Unit>()
    if(killer) {
      for(const row of [this.damage.get(victim),this.support.get(killer)]) {
        if(!row) continue
        for(const [u,at] of row)
          if(u!==killer&&u.team===killer.team&&now-at<=assistWindow) contributors.add(u)
      }
    }
    this.damage.delete(victim)
    this.support.delete(victim)
    for(const u of contributors) u.assists++
    return [...contributors].map(u=>u.hero)
  }
}

export type KillEvent = {
  time:number
  team:Team|2
  source:Unit['kind']
  camp?:Unit['camp']
  killer?:number
  assistants?:number[]
  victimTeam:Team
  victim:number
  first:boolean
  multi:number
}

// Store snapshots rather than actors. A death by a tower or minion may
// credit a nearby hero, but neutral monsters cannot score for either side.
export function logKill(log:KillEvent[],time:number,source:Unit,victim:Unit,credit?:Unit,assistants?:number[]) {
  const team=source.team, killer=credit?.hero
  let multi=1
  if(killer!==undefined) {
    for(let i=log.length-1;i>=0;i--) {
      const event=log[i]
      if(time-event.time>8 || (event.victimTeam===team && event.victim===killer)) break
      if(event.team===team && event.killer===killer) {
        multi=event.multi+1
        break
      }
    }
  }
  const first=team!==2 && !log.some(e=>e.team!==2)
  log.push({time,team,source:source.kind,camp:source.camp,killer,assistants,victimTeam:victim.team as Team,victim:victim.hero,first,multi})
}
