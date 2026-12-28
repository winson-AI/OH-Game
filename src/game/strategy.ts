import type { Point, Team, Unit } from './types.ts'
import type { Tactic } from './plans.ts'
import { bases, brushes, camps, paths, type Lane, type Role, type TeamSize } from './map.ts'

export const lanes = [0, 1, 2] as const
export const laneOf: Record<Role, Lane> = { top: 0, mid: 1, bot: 2, jungle: 1, support: 2 }
const laners = ['top', 'mid', 'bot'] as const
const roles = [...laners, 'jungle', 'support'] as const
const draft: Record<Role, number[]> = {
  top: [3, 8, 6, 0, 4], mid: [2, 9, 6, 0, 1], bot: [7, 1, 2, 6, 4],
  jungle: [4, 0, 6, 3, 2], support: [5, 3, 2, 0, 6],
}

const opposingDraft = { ...draft, top: [8, 3, 6, 4, 0], mid: [9, 2, 6, 7, 1], bot: [1, 7, 2, 6, 4], jungle: [6, 0, 4, 3, 2] }

export function rolesFor(size: TeamSize): readonly Role[] {
  return size === 1 ? ['mid'] : size === 3 ? laners : roles
}

export function teamRole(role: Role, size: TeamSize): Role {
  return size === 1 ? 'mid' : size === 3 ? laners[laneOf[role]] : role
}

// Two complete rotations in top / mid / bot / jungle / support order.
// Draft all ten together to avoid using up the marksmen or supports early.
const fullDraft = [
  [3, 2, 7, 4, 5, 8, 9, 1, 6, 0],
  [8, 9, 1, 6, 0, 3, 2, 7, 4, 5],
]

export function lineup(lead: number, role: Role, team: Team = 0, size: TeamSize = 5) {
  const pool = team === 0 ? draft : opposingDraft
  role = teamRole(role, size)
  if (size === 10) {
    const picks = fullDraft[team].map((hero, i) => ({hero, role: roles[i % roles.length]}))
    const owner = picks.find(p => p.hero === lead)!
    const seat = owner.role === role ? owner : picks.find(p => p.role === role)!
    owner.hero = seat.hero
    seat.hero = lead
    return [seat, ...picks.filter(p => p !== seat)]
  }
  const result = [{ hero: lead, role }]
  for (const job of rolesFor(size)) {
    if (role === job) continue
    const hero = pool[job].find(id => !result.some(member => member.hero === id))!
    result.push({ hero, role: job })
  }
  return result
}

export type Plan = {
  kind: 'hunt' | 'defend' | 'push' | 'gank' | 'ambush'
  lane: Lane
  target: Unit | Point
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const hostile = (unit: Unit, team: Team) => unit.team !== team && unit.team !== 2 && unit.hp > 0

/** Only visible actors are supplied. Roads, camp locations and structures are public. */
export function strategy(actor: Unit, units: Unit[], towers: Unit[][], cores: Unit[], time: number,
                         readyForCamp: boolean, explored: (p: Point) => boolean, size: TeamSize = 5,
                         tactic: Tactic = 'balanced'): Plan {
  const team = actor.team as Team
  const opponent = team === 0 ? 1 : 0
  const home = cores[team]
  const away = cores[opponent]
  const role = actor.role!
  const lane = actor.lane
  const enemy = units.filter(u => hostile(u, team) && (u.kind === 'hero' || u.kind === 'minion' || u.kind === 'ranged'))
  // On jungle duty, mid helps the jungler between waves, or starts with a
  // buff in a trio. A visible enemy advancing in mid cancels that rotation.
  const control = tactic === 'hunt'
  const group = tactic === 'group' && time > 14
  const jungleWindow = (size === 3 && control) || (time > 14 && (size === 3 || control))
  const rotate = role === 'mid' && jungleWindow &&
    !enemy.some(u => u.lane === lane && dist(u, home) < dist(u, away))
  const roamer = role === 'jungle' || role === 'support' || rotate
  const invader = enemy.filter(u => dist(u, home) < 610).sort((a,b) => dist(a, home) - dist(b, home))[0]
  const sieging = dist(actor, away) < 600 && units.includes(away) && away.hp < away.maxHp * 0.45
  if (invader && !sieging) return { kind: 'defend', target: invader, lane: invader.lane }

  // Rotate toward an exposed friendly tower, prioritizing the assigned lane.
  const danger = towers[team].filter(t => t.hp > 0 && (t.lane === lane || roamer || t.tier === 2)
    && enemy.some(u => dist(u, t) < 405))
    .sort((a, b) => (b.tier! - a.tier!) || (dist(actor, a) - dist(actor, b)))[0]
  if (danger && (danger.lane === lane || dist(actor, danger) < 1450 || danger.tier === 2) && !sieging)
    return { kind: 'defend', target: danger, lane: danger.lane }

  const fronts = lanes.map(l => towers[opponent].find(t => t.lane === l && t.hp) ?? away)
  const open = lanes.filter(l => fronts[l] === away)
  const escort = units.filter(u => u.team === team && u.hp > 0 && (u.kind === 'minion' || u.kind === 'ranged'))
  if (tactic === 'siege' || group) {
    // Keep a lane assignment for the opening wave, then converge on a
    // breach. Choose shared objectives from friendly troops and vision.
    if (time <= 14) return { kind: 'push', lane, target: fronts[lane] }
    if (group && !open.length) {
      const allies = units.filter(u => u.team === team && u.kind === 'hero' && u.hp > 0)
      const clash = enemy.filter(u => u.kind === 'hero' && dist(u, away) > 450 &&
        allies.some(ally => dist(ally, u) < 440))
        .sort((a,b) => a.hp / a.maxHp - b.hp / b.maxHp)[0]
      if (clash) return { kind: 'gank', lane: clash.lane, target: clash }
    }
    // Group picks one rally point for the team. Siege favors a nearby
    // advanced wave, allowing simultaneous pushes on multiple lanes.
    const score = (u: Unit) => dist(u, fronts[u.lane]) - (fronts[u.lane].tier ?? 3) * 380
      + (group ? 0 : dist(actor, u) * 0.33)
    const lead = escort.filter(u => !open.length || open.includes(u.lane))
      .sort((a,b) => score(a) - score(b))[0]
    const push = lead?.lane ?? open[0] ?? (group ? 1 : lane)
    return { kind: 'push', lane: push, target: fronts[push] }
  }

  // Jungle control also reinforces contested upper river fights.
  if (actor.hp > actor.maxHp * 0.45 && (control || roamer || role === 'mid' || (size === 3 && role === 'bot'))) {
    const boss = units.find(u => (u.camp === 'boss' || (control && u.camp === 'dragon')) &&
      u.hp > 0 && u.hp < u.maxHp && dist(u, actor) < (control ? 1500 : 1180))
    if (boss && units.some(u => u.team === team && u.kind === 'hero' && u !== actor && u.hp > 0 && dist(u, boss) < 360))
      return { kind: 'hunt', target: boss, lane: boss.lane }
  }

  if (role === 'jungle' || rotate) {
    if (readyForCamp && !(control && open.length)) {
      // Paired junglers split the river, including scouting while camps are hidden.
      const eligible = camps.filter(p => (size !== 10 || role !== 'jungle' || (p.y < home.y ? 0 : 2) === lane)
        && dist(p, home) <= dist(p, away)
        && (p.camp === 'boss' ? actor.level >= 4 : !p.elite || actor.level >= 2 || time > 30))
      const score = (p: typeof camps[number]) => dist(actor, p) - (p.camp === 'boss' ? 1000 : p.elite ? 430 : 0)
        - (control && p.elite ? 880 : 0)
      for (const spot of eligible.sort((a, b) => score(a) - score(b))) {
        // A hidden camp is a scouting destination, never a lock on an unseen monster.
        const camp = units.find(u => u.kind === 'monster' && u.hp > 0 && dist(u, spot) < 420)
        if (camp || !explored(spot))
          return { kind: 'hunt', target: camp ?? spot, lane: spot.y < home.y ? 0 : 2 }
      }
    }
    // Look for a wounded or overextended opponent, accounting for travel cost.
    const vulnerable = enemy.filter(u => u.kind === 'hero' && dist(u, away) > 1120
      && (u.hp < u.maxHp * 0.7 || dist(u, home) < dist(u, away)))
    const score = (u: Unit) => dist(actor, u) + 730 * u.hp / u.maxHp
    vulnerable.sort((a, b) => score(a) - score(b))
    const mark = vulnerable[0]
    if (mark) {
      // Cut through brush for an ambush while an overextended target is still beyond cast range.
      if (dist(actor, mark) > 360 && !actor.revealed && time % 12 < 5) {
        const hiding = brushes.filter(p => dist(actor, p) < 650 && dist(p, mark) < 515)
        hiding.sort((a, b) => dist(a, actor) - dist(b, actor))
        if (hiding.length) return { kind: 'ambush', target: hiding[0], lane: mark.lane }
      }
      return { kind: 'gank', target: mark, lane: mark.lane }
    }
  }

  // Each lane advances independently. Send reinforcements where a wave is about to arrive.
  if (open.length && (roamer || open.includes(lane) || time > 185)) {
    const vanguard = escort.filter(u => open.includes(u.lane)).sort((a,b) => dist(a, away) - dist(b, away))[0]
    return { kind: 'push', target: away, lane: vanguard?.lane ?? open[0] }
  }
  if (roamer || (time > 135 && fronts[lane].tier === 0)) {
    const score = (u: Unit) => dist(u, fronts[u.lane]) + dist(actor, u) * 0.26 - 320 * (fronts[u.lane].tier ?? 3)
    const lead = escort.filter(u => dist(u, fronts[u.lane]) < 670).sort((a,b) => score(a) - score(b))[0]
    if (lead && (lead.lane === lane || dist(actor, lead) < 1580 || time > 135))
      return {kind: 'push', lane: lead.lane, target: fronts[lead.lane]}
  }
  if (role === 'support') {
    const ally = units.find(u => u.team === team && u.role === laners[lane] && u.hp > 0)
    if (ally && dist(ally, home) > 360 && dist(actor, ally) > 210)
      return { kind: 'push', target: ally, lane: ally.lane }
  }
  return { kind: 'push', target: fronts[lane], lane }
}

// Travel from a base along the actual lane before converging on the next objective.
export function approach(actor: Unit, plan: Plan): Point {
  const team = actor.team as Team
  const route = paths[plan.lane]
  const side = team === 0 ? 1 : -1
  if (plan.kind === 'push' && plan.lane !== 1 && dist(actor, bases[team]) < 1250) {
    for (const i of team === 0 ? [1, 2] : [5, 4]) {
      if ((route[i].x - actor.x) * side > 22) {
        // Pass along the inside edge of allied towers instead of running into their centers.
        const via={ x: route[i].x, y: route[i].y + (plan.lane === 0 ? 100 : -100) }
        // An intruder may already be between this tower and our core.
        // Sending the chaser out of base and immediately back to the
        // intruder would alternate goals across the base-radius boundary.
        if ((plan.target.x-via.x)*side<=0 || dist(via,plan.target)>=dist(actor,plan.target)) return plan.target
        return via
      }
    }
  }
  return plan.target
}
