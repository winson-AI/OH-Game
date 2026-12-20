import { itemsFor } from './progression.ts'
import { recipes } from './loadout.ts'
import type { Unit,Team } from './types.ts'

// Crafting reserves existing ranks without removing them, so add only the
// recipe fee to the cost of the purchased ranks. There is no selling.
export function earnedGold(u:Unit):number {
  const items=itemsFor('team')
  const spent=u.upgrades.reduce((sum,n,i)=>sum+n*items[i].cost,0)
  return u.gold+spent+recipes.reduce((sum,r,i)=>sum+(u.crafted?.[i]?r.cost:0),0)
}

export function recordDamage(source:Unit,target:Unit,lost:number) {
  if(target.kind==='hero') {
    target.stats.taken+=lost
    if(source.kind==='hero') source.stats.heroDamage+=lost
  } else if(source.kind==='hero' && (target.kind==='tower' || target.kind==='core')) {
    source.stats.towerDamage+=lost
  }
}

export type KillEvent = {
  time:number
  team:Team|2
  source:Unit['kind']
  camp?:Unit['camp']
  killer?:number
  victimTeam:Team
  victim:number
  first:boolean
  multi:number
}

// Store snapshots rather than actors. A death by a tower or minion may
// credit a nearby hero, but neutral monsters cannot score for either side.
export function logKill(log:KillEvent[],time:number,source:Unit,victim:Unit,credit?:Unit) {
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
  log.push({time,team,source:source.kind,camp:source.camp,killer,victimTeam:victim.team as Team,victim:victim.hero,first,multi})
}
