import { heroes } from './heroes.ts'
import type { Role, TeamSize } from './map.ts'
import { lineup, rolesFor, teamRole } from './strategy.ts'
export { rolesFor }

export type Difficulty = 'easy' | 'normal' | 'hard'
export type Tactic = 'balanced' | 'siege' | 'hunt' | 'group'
export type Pick = { hero:number, role:Role }
export type TeamPlan = { picks:Pick[], difficulty:Difficulty, tactic:Tactic }
export type MatchPlan = [TeamPlan, TeamPlan]

export const difficultyNames:Record<Difficulty,string>={easy:'简单',normal:'标准',hard:'困难'}
export const tacticNames:Record<Tactic,string>={balanced:'均衡',siege:'推塔',hunt:'控野',group:'抱团'}
export const tacticHints:Record<Tactic,string>={
  balanced:'分路发育，兼顾守塔与支援。',
  siege:'跟随优势兵线，优先推进防御塔。',
  hunt:'争夺野区增益，伺机支援邻路。',
  group:'靠近队友，集中人数争夺目标。',
}

export const duelTacticNames:Record<Tactic,string>={balanced:'均衡',siege:'推塔',hunt:'追击',group:'跟兵'}
export const duelTacticHints:Record<Tactic,string>={
  balanced:'兼顾清兵、压制对手和拆塔。',
  siege:'小兵进塔后优先攻击建筑。',
  hunt:'主动追击对手，扩大交战距离。',
  group:'跟随己方兵线，避免孤身深入敌阵。',
}

export function validPlan(plan:unknown,size:TeamSize):plan is MatchPlan {
  if(!Array.isArray(plan) || plan.length!==2) return false
  for(const side of plan) {
    if(!side || typeof side.difficulty!=='string' || !Object.hasOwn(difficultyNames,side.difficulty)
      || typeof side.tactic!=='string' || !Object.hasOwn(tacticNames,side.tactic)
      || !Array.isArray(side.picks) || side.picks.length!==size) return false
    const ids=new Set<number>(), roles=new Map<Role,number>()
    for(const pick of side.picks) {
      if(!pick || !Number.isInteger(pick.hero) || !heroes[pick.hero] || !rolesFor(size).includes(pick.role)
         || ids.has(pick.hero)) return false
      ids.add(pick.hero)
      const count=(roles.get(pick.role)??0)+1
      if(count>(size===10?2:1)) return false
      roles.set(pick.role,count)
    }
  }
  return true
}

export function chooseHero(plan:TeamPlan,index:number,hero:number) {
  const previous=plan.picks.find(p=>p.hero===hero)
  if(previous) previous.hero=plan.picks[index].hero
  plan.picks[index].hero=hero
}

export function chooseRole(plan:TeamPlan,index:number,role:Role) {
  const source=plan.picks[index].role
  if(source===role) return
  // Swap with the corresponding partner when each position has a second player.
  const rank=plan.picks.slice(0,index).filter(p=>p.role===source).length
  const previous=plan.picks.filter(p=>p.role===role)[rank]
  if(previous) previous.role=plan.picks[index].role
  plan.picks[index].role=role
}

const counters:Record<Role,number[]> = { top:[3,8,6,0],mid:[2,9,6,0],bot:[7,1],jungle:[4,8,0,6],support:[5,9,3] }
export function opponentFor(hero:number,role:Role,match:number) {
  const pool=counters[role].filter(id=>id!==hero)
  return pool[match%pool.length]
}

export function defaultPlan(hero:number,role:Role,size:TeamSize):MatchPlan {
  role=teamRole(role,size)
  return [
    {picks:lineup(hero,role,0,size),difficulty:'normal',tactic:'balanced'},
    {picks:lineup(opponentFor(hero,role,0),role,1,size),difficulty:'normal',tactic:'balanced'},
  ]
}
