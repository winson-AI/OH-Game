import { Assists, logKill, recordDamage, type KillEvent } from './telemetry.ts'
import type { Battle, Effect, Point, Shot, Team, Unit } from './types.ts'
import { heroes, skillWidths } from './heroes.ts'
import { bases, camps, width, duelPoint, duelCore, duelSpawn, duelTower, duelWidth, paths, towerSpots, boardPoint, recallDuration, type Lane, type Mode, type Role, type TeamSize, type MatchOptions } from './map.ts'
import { canSeePoint, inBrush, visibleTo } from './vision.ts'
import { afterDamage, combatPower, itemsFor, movementFactor, recommendedItem, skillCooldown } from './progression.ts'
import { recommendedSummoner, summoners } from './summoners.ts'
import { applyRunes, recommendedRunes, recipes, craftItem, recommendedCraft } from './loadout.ts'
import { passHero, resolveHeroes, type Passing } from './contacts.ts'
import { clearPath, clipMove, nearestWalkable, nextWaypoint, pathTo } from './navigation.ts'
import { approach, laneOf, lanes, lineup, strategy, type Plan } from './strategy.ts'
import { validPlan, type MatchPlan, type Difficulty } from './plans.ts'

const stats = [
  // hp, attack, reach, movement, basic attack interval
  [1180, 100, 108, 224, 0.82],
  [940,   89, 309, 209, 0.74],
  [980,   93, 274, 202, 0.93],
  [1550,  86, 112, 193, 0.96],
  [995,  109,  98, 239, 0.79],
  [1050,  82, 265, 212, 0.88],
  [1220,  98, 120, 219, 0.85],
  [955,   93, 305, 213, 0.80],
  [1360, 102, 116, 201, 0.89],
  [970,   91, 282, 208, 0.89],
]

type Loadout = { summoner?: number, runes?: number[] }
type AttackKind = 'unit' | 'structure'
type Actor = Unit & {
  speed: number
  interval: number
  cooldown: number
  focus: Actor | null
  laneY: number
  shieldTime: number
  shieldSource?: Actor
  rapid: number
  xp: number
  life: number
  returning: boolean
  reaction: number
  spawn: Point
  waypoint: number
  plan?: Plan
  decisionAt: number
  huntAfter: number
  hitAt: number
  waitingAt?: Actor
  passing?: Passing
  heading?: number
  turnedAt?: number
  movedAt?: number
  detour?: { via: Point, goal: Point, until: number }
}
type Missile = Shot & { source: Actor, target: Actor, damage: number, life: number }

type Field = {
  source: Actor, center: Point, radius: number, pulses: number, delay: number,
  interval: number, factor: number, slow: number, stun: number, life: number
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n))
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
const project = (a: Point, dir: number, len: number) => ({
  x: a.x + Math.cos(dir) * len, y: a.y + Math.sin(dir) * len,
})
const point = (a: Point) => ({ x: a.x, y: a.y })
const sign = (team: Unit['team']) => team === 0 ? 1 : -1
const creep = (a: Actor) => a.kind === 'minion' || a.kind === 'ranged'
const building = (a: Actor) => a.kind === 'tower' || a.kind === 'core'
const alive = (a: Actor) => a.hp > 0
const wavePeriod = 13
const epsilon = 1e-8
const countdown = (time: number, dt: number) => time - dt < epsilon ? 0 : time - dt

// Difficulty changes decisions, never hero attributes, cooldowns or visibility.
const difficultySettings = {
  easy:   { review: 0.82, reaction: 1.65, retreat: 0.16 },
  normal: { review: 0.42, reaction: 1,    retreat: 0.24 },
  hard:   { review: 0.24, reaction: 0.62, retreat: 0.29 },
}

/** Deterministic, renderer-independent combat. Durations use simulation seconds. */
export class Game implements Battle {
  mode: Mode
  readonly size: TeamSize
  readonly spectator: boolean
  readonly plan?: MatchPlan
  scores: [number, number] = [0, 0]
  readonly killLog: KillEvent[] = []
  private assists=new Assists()
  units: Actor[] = []
  shots: Missile[] = []
  effects: Effect[] = []
  player: Actor
  enemy: Actor
  time = 0
  nextWave = wavePeriod
  completedRecalls = 0
  routeBends = 0
  winner: Team | null = null

  private towers: Actor[][]
  private roster: Actor[]
  private structures: Actor[]
  private cores: [Actor, Actor]
  private fields: Field[] = []
  private serial = 0
  private sight: [Map<Unit, boolean>, Map<Unit, boolean>] = [new Map(), new Map()]
  private known: [Actor[]?, Actor[]?] = []
  private candidates: [Actor[], Actor[]] = [[], []]
  private simulating = false
  private ping?: { point: Point, helpers: Actor[], until: number }
  private goal: Point | null = null
  private routeCache?: { from: Point, dest: Point, path: Point[] }
  private pursuit: 'direct' | 'lane' | AttackKind = 'direct'
  // A tap survives the gap between input and the next few simulation steps.
  // A held button keeps looking only for its target class, without steering.
  private attackPressed = false
  private acquireUntil = -Infinity
  private stick: Point = { x: 0, y: 0 }

  constructor(heroIndex: number, enemyIndex: number, mode: Mode = 'duel', role: Role = 'mid', loadout: Loadout & MatchOptions = {}) {
    this.mode = mode
    this.size = mode === 'duel' ? 1 : loadout.size === 3 || loadout.size === 10 ? loadout.size : 5
    this.spectator = loadout.spectator === true
    if (this.spectator && validPlan(loadout.plan, this.size)) this.plan = structuredClone(loadout.plan)
    if (mode === 'duel') {
      this.cores = [this.spawn(0, 'core', duelCore), this.spawn(1, 'core', duelWidth-duelCore)]
      this.towers = [[this.spawn(0, 'tower', duelTower)], [this.spawn(1, 'tower', duelWidth-duelTower)]]
      this.player = this.spawn(0, 'hero', duelSpawn, 500, this.plan?.[0].picks[0].hero ?? heroIndex)
      this.enemy = this.spawn(1, 'hero', duelWidth-duelSpawn, 500, this.plan?.[1].picks[0].hero ?? enemyIndex)
      this.player.role = this.enemy.role = 'mid'
    } else {
      this.cores = [this.spawn(0, 'core', bases[0].x, bases[0].y), this.spawn(1, 'core', bases[1].x, bases[1].y)]
      this.towers = towerSpots.map((spots, team) => spots.map(p => {
        const t = this.spawn(team as Team, 'tower', p.x, p.y, -1, 1, p.lane)
        t.tier = p.tier
        t.hp = t.maxHp = [1340, 1510, 1740][p.tier]
        t.damage = [124, 138, 153][p.tier]
        return t
      }))
      this.player = this.draft(0, heroIndex, role, loadout)
      this.enemy = this.draft(1, enemyIndex, role)
      for (const camp of camps) {
        const lane = camp.y < bases[0].y ? 0 : 2
        const monster = this.spawn(2, 'monster', camp.x, camp.y, -1, 1, lane, camp.elite)
        monster.camp = camp.camp
        if (camp.camp === 'boss') {
          monster.hp = monster.maxHp = 2900
          monster.damage = 125
          monster.interval = 1
        }
      }
    }
    this.structures = this.units.filter(building)
    this.roster = this.units.filter(u => u.kind === 'hero')
    this.wave()
  }

  private draft(team: Team, hero: number, role: Role, loadout: Loadout = {}) {
    const base = bases[team]
    const startingY = { top: -156, jungle: -78, mid: 0, bot: 78, support: 156 }
    const picks = this.plan?.[team].picks ?? lineup(hero, role, team, this.size)
    const deployed = new Set<Role>()
    return picks.map((member, i) => {
      // A second column keeps all ten spawns distinct even after role swaps.
      const second = deployed.has(member.role)
      deployed.add(member.role)
      const post = second && member.role === 'support' ? 'jungle' :
        second && member.role === 'jungle' ? 'support' : member.role
      const lane = this.size === 10 && post === 'jungle' ? 0 : laneOf[post]
      const a = this.spawn(team, 'hero', base.x + sign(team) * (second ? 235 : 155),
        base.y + startingY[post], member.hero, 1, lane)
      a.role = member.role
      const build = i === 0 ? loadout : {}
      applyRunes(a, build.runes ?? recommendedRunes(a.hero))
      a.summoner = build.summoner !== undefined && summoners[build.summoner]
        ? build.summoner : recommendedSummoner(member.role)
      return a
    })[0]
  }

  private onMap(p: Point) {
    return this.mode === 'team' ? boardPoint(p) : duelPoint(p)
  }

  private spawn(team: Unit['team'], kind: Actor['kind'], x: number, y = 500, hero = -1,
                scale = 1, lane: Lane = 1, elite = false): Actor {
    const teamMode = this.mode === 'team'
    const [hp, damage, range, speed, interval] =
      kind === 'hero' ? stats[hero] :
      kind === 'monster' ? (elite ? [1540, 95, 118, 142, 1.05] : [740, 57, 102, 132, 1.12]) :
      kind === 'core' ? (teamMode ? [3280, 144, 345, 0, 1] : [1850, 115, 270, 0, 1.1]) :
      kind === 'tower' ? (teamMode ? [1340, 124, 302, 0, 1.05] : [1680, 142, 330, 0, 0.98]) :
      kind === 'ranged' ? [Math.round(175 * scale), Math.round(31 * scale), 205, 118, 1.12] :
      [Math.round(310 * scale), Math.round(23 * scale), 83, 118, 1]
    const radius = { hero: 28, core: 50, tower: 39, minion: 19, ranged: 17, monster: elite ? 41 : 29 }[kind]
    const a: Actor = {
      id: ++this.serial, kind, team, hero, x, y, hp, maxHp: hp, damage, range, speed, radius,
      interval, cooldown: 0, focus: null, laneY: y, facing: team === 0 ? 0 : Math.PI,
      moving: false, attackAnim: 0, shield: 0, shieldTime: 0, rapid: 0,
      stunned: 0, slowed: 0, respawn: 0, level: 1, xp: 0, life: 0, gold: 0,
      returning: false, reaction: 0, lane, elite, buff: 0,
      recallTime: 0, revealed: 0, hitAt: -Infinity, summoner: -1, summonerCd: 0,
      redBuff: 0, blueBuff: 0, bossBuff: 0,
      spawn: { x, y }, waypoint: team === 0 ? 1 : 5, decisionAt: 0, huntAfter: 0,
      stats: {totalDamage: 0, heroDamage: 0, taken: 0, towerDamage: 0, absorbed: 0},
      kills: 0, deaths: 0, assists: 0, cs: 0, cds: [0, 0, 0], upgrades: Array(itemsFor(this.mode).length).fill(0),
    }
    this.units.push(a)
    return a
  }

  private wave() {
    for (const team of [0, 1] as const) {
      if (this.mode === 'team') {
        for (const lane of lanes) this.teamWave(team, lane)
        continue
      }
      const base = this.cores[team].x
      const lead = base + sign(team) * (this.time === 0 ? 550 : 150)
      // Taking the opposing tower empowers future waves. Both sides scale after 90 s.
      const tier = clamp(Math.floor((this.time - 60) / 30), 0, 12)
      // Mutual super waves in mirrored bot matches can stalemate indefinitely.
      // Keep the siege bonus only while holding a tower advantage.
      const siege = !alive(this.towers[team === 0 ? 1 : 0][0]) && (!this.spectator || alive(this.towers[team][0]))
      const scale = siege ? 2 + tier * 0.65 : 1 + tier * 0.2
      const troops = [
        this.spawn(team, 'minion', lead, 466, -1, scale),
        this.spawn(team, 'minion', lead, 534, -1, scale),
        this.spawn(team, 'ranged', lead - sign(team) * 77, 500, -1, scale),
      ]
      if (this.spectator) for (const u of troops) u.speed += tier * 10
    }
  }

  private teamWave(team: Team, lane: Lane) {
    const route = paths[lane]
    const start = team === 0 ? 0 : route.length - 1
    const dir = sign(team)
    const tier = clamp(Math.floor((this.time - 30) / 20), 0, 15)
    const lost = this.towers[team === 0 ? 1 : 0].filter(t => t.lane === lane && t.hp === 0).length
    const scale = 1.12 + tier * 0.19 + lost * (0.42 + tier * 0.12)
    const lead = this.time === 0 ? 2 : 1
    const junction = route[start + lead * dir]
    const heading = angle(junction, route[start + (lead + 1) * dir])
    // Spawn beyond tower footprints to keep the formation intact.
    const dest = project(junction, heading, 176)
    for (const offset of [-34, 34, 0]) {
      const spawn = offset ? project(dest, heading + Math.PI / 2, offset) : project(dest, heading, -78)
      const a = this.spawn(team, offset ? 'minion' : 'ranged', spawn.x, spawn.y, -1, scale, lane)
      a.waypoint = start + (lead + 1) * dir
      a.laneY = offset
      a.speed = 138 + tier * 5
    }
  }

  visible(u: Unit, team: Team = 0) {
    if (this.mode === 'duel' || u.team === team) return true
    if (!this.simulating) return visibleTo(this.units, u, team)
    const seen = this.sight[team].get(u)
    if (seen !== undefined) return seen
    const result = visibleTo(this.units, u, team)
    this.sight[team].set(u, result)
    return result
  }

  unlocked(u: Unit) {
    if (u.team === 2 || (u.kind !== 'tower' && u.kind !== 'core')) return true
    const defenders = this.towers[u.team]
    if (u.kind === 'tower') return !defenders.some(t => t.lane === u.lane && (t.tier ?? 0) < (u.tier ?? 0) && alive(t))
    if (this.mode === 'duel') return !alive(defenders[0])
    return lanes.some(l => !defenders.some(t => t.lane === l && alive(t)))
  }

  // In spectator games player identifies the blue captain but never receives input.
  private get human() { return this.spectator ? undefined : this.player }

  recall() {
    return !this.spectator && this.beginRecall(this.player)
  }

  private beginRecall(a: Actor) {
    if (this.winner !== null || !alive(a) || a.stunned || a.recallTime) return false
    if (a === this.human) {
      this.cancelOrders()
      this.stick = { x: 0, y: 0 }
    }
    a.focus = null
    a.moving = false
    a.recallTime = recallDuration
    return true
  }

  private interruptRecall(a: Actor) {
    if (!a.recallTime) return
    a.recallTime = 0
    this.label(a, '回城中断')
  }

  private channel(a: Actor, dt: number) {
    a.recallTime = countdown(a.recallTime, dt)
    if (a.recallTime) return
    if (a === this.human) this.completedRecalls++
    a.x = a.spawn.x
    a.y = a.spawn.y
    a.decisionAt = 0
    a.revealed = 0
    a.facing = a.team === 0 ? 0 : Math.PI
    this.fx(a, 'heal', a, 0.8, 95, { recipient: a.id })
  }

  private reveal(a: Actor) {
    if (this.mode === 'team' && a.kind === 'hero' && inBrush(a)) {
      a.revealed = 1.8
      const enemy = a.team === 0 ? 1 : 0
      this.sight[enemy].delete(a)
      this.known[enemy] = undefined
    }
  }

  rally(p: Point | null) {
    if (!p || this.spectator || this.mode !== 'team' || this.winner !== null) {
      this.ping = undefined
      return
    }
    const helpers = this.roster.filter(a => a.team === 0 && a !== this.player && !a.returning && !a.recallTime && a.hp > a.maxHp * 0.3)
      .sort((a, b) => distance(a, p) - distance(b, p)).slice(0, 2)
    this.ping = { point: this.onMap(p), helpers, until: this.time + 12 }
    for (const helper of helpers) this.label(helper, '支援')
  }

  get rallyPoint() { return this.ping?.point }
  get rallyRemaining() { return this.ping ? Math.ceil(this.ping.until-this.time) : 0 }
  private get heldAttack() {
    return this.pursuit === 'unit' || this.pursuit === 'structure' ? this.pursuit : undefined
  }

  get destination(): Point | undefined {
    if (this.spectator || this.heldAttack) return undefined
    const focus=this.player.focus
    return this.goal ?? (focus && alive(focus) && this.visible(focus) && distance(this.player,focus)>this.player.range ? focus : undefined)
  }

  get route(): Point[] {
    const a = this.player
    const dest = this.destination
    if (!dest || !alive(a) || this.mode !== 'team') return []
    const cached = this.routeCache
    if (cached && distance(cached.dest, dest) < 0.1 && distance(cached.from, a) < 18 &&
      clearPath(a, cached.path[0] ?? dest, a.radius)) return [point(a), ...cached.path]
    const path: Point[] = []
    let from: Point = a
    if (this.pursuit === 'lane' && distance(a, dest) > 560) {
      for (let hop = 0; hop < 2; hop++) {
        const via = approach({ ...a, ...point(from) }, {kind: 'push', lane: a.lane, target: dest})
        if (via === dest) break
        path.push(...pathTo(from, via, a.radius))
        from = via
      }
    }
    path.push(...pathTo(from, dest, a.radius))
    this.routeCache = {from: point(a), dest: point(dest), path}
    return [point(a), ...path]
  }

  move(p: Point) {
    if (this.spectator || this.winner !== null || !alive(this.player)) return
    this.interruptRecall(this.player)
    this.pursuit = 'direct'
    this.goal = this.mode === 'team' ? nearestWalkable(p, this.player.radius) : this.onMap(p)
    this.routeCache = undefined
    this.player.detour = undefined
    // A tap inside a building should stop at its near edge, not orbit its center.
    for (const obstacle of this.structures) {
      const clearance = obstacle.radius + this.player.radius
      if (alive(obstacle) && distance(this.goal, obstacle) <= clearance) {
        this.goal = this.onMap(project(obstacle, angle(obstacle, this.player), clearance + 5))
        break
      }
    }
    this.player.focus = null
    this.fx(this.player, 'move', this.goal, 0.45, 24)
  }

  // Taking the stick at its center cancels a route without interrupting recall.
  private cancelOrders() {
    this.goal = null
    this.player.focus = null
    this.routeCache = undefined
    this.player.detour = undefined
    this.pursuit = 'direct'
    this.attackPressed = false
    this.acquireUntil = -Infinity
  }

  direction(p: Point, source: 'keyboard' | 'joystick' = 'keyboard') {
    if (this.spectator) return
    this.stick = point(p)
    if (p.x || p.y) this.interruptRecall(this.player)
    // A stationary attack may be waiting for the next tick. It has no route to cancel.
    if (!this.heldAttack && (p.x || p.y || source === 'joystick')) this.cancelOrders()
  }

  attackInRange(kind: AttackKind = 'unit', pressed = false) {
    const a = this.player
    if (this.spectator || this.winner !== null || !alive(a)) return
    this.interruptRecall(a)
    this.cancelOrders()
    this.pursuit = kind
    this.attackPressed = pressed
    this.acquireUntil = this.time + .18
    a.focus = this.nearest(a, a, a.range, 'any', kind)
    if (a.focus) this.fx(a, 'target', a.focus, 0.45, a.focus.radius + 6)
  }

  releaseAttack() {
    this.attackPressed = false
  }

  attack(p?: Point) {
    const a = this.player
    if (this.spectator || this.winner !== null || !alive(a)) return
    this.interruptRecall(a)
    let target = this.nearest(a, p ?? a, p ? 110 : Infinity, 'any')
    this.pursuit = 'direct'
    // Far from any fight, the attack key advances toward the assigned lane or jungle.
    if (this.mode === 'team' && !p && (!target || distance(a, target) > 560)) {
      const farming = a.role === 'jungle' && distance(a, this.cores[0]) < width/2-bases[0].x
      const options = this.units.filter(b => this.valid(a, b) &&
        (farming ? b.kind === 'monster' && distance(a, b) < 1750 : b.lane === a.lane && b.kind !== 'monster'))
      options.sort((b, c) => distance(a, b) - distance(a, c))
      if (options.length) {
        target = options[0]
        if (!farming) this.pursuit = 'lane'
      } else {
        // Proceed toward a known location without tracking a hidden unit in the fog.
        const objective = this.towers[1].find(t => t.lane === a.lane && alive(t)) ?? this.cores[1]
        const scout = farming && camps.filter(c => !canSeePoint(this.units, c, 0) && c.x <= width/2)
          .sort((u, v) => distance(a, u) - distance(a, v))[0]
        this.move(scout || objective)
        if (!scout) this.pursuit = 'lane'
        return
      }
    }
    if (!target) {
      if (p) this.move(p)
      return
    }
    this.goal = null
    a.focus = target
    this.fx(a, 'target', target, 0.45, target.radius + 6)
  }

  cast(slot: number, aim?: Point) {
    return !this.spectator && this.useSkill(this.player, slot, aim)
  }

  summon(aim?: Point) {
    return !this.spectator && this.useSummoner(this.player, aim)
  }

  private useSummoner(a: Actor, aim?: Point) {
    const spell = summoners[a.summoner]
    if (this.winner !== null || !spell || !alive(a) || a.summonerCd > 0 || (a.stunned > 0 && a.summoner !== 3))
      return false
    let monster: Actor | undefined
    if (a.summoner === 2) {
      const choices = this.units.filter(b => b.kind === 'monster' && distance(a, b) <= spell.range && this.valid(a, b))
      const target = aim ?? (a.focus && choices.includes(a.focus) ? a.focus : a)
      monster = choices.sort((u, v) => distance(target, u) - distance(target, v))[0]
      if (!monster) return false
    }
    this.interruptRecall(a)
    this.reveal(a)
    a.summonerCd = spell.cd
    this.label(a, spell.name)
    if (a.summoner === 0) {
      const dir = aim && distance(a, aim) > 0.1 ? angle(a, aim) : a.facing
      const length = aim && distance(a, aim) > 0.1 ? Math.min(distance(a, aim), spell.range) : spell.range
      this.dash(a, this.onMap(project(a, dir, length)))
      a.facing = dir
    } else if (a.summoner === 1) {
      this.aid(a, spell.range, b => this.heal(b, 0.2))
    } else if (monster) {
      this.fx(a, 'line', a, 0.26, 35, { to: point(monster), recipient: monster.id })
      this.hurt(a, monster, 500 + 50 * a.level, false, true)
    } else {
      a.stunned = a.slowed = 0
      this.protect(a, 0.15, 3)
    }
    return true
  }

  craft(slot: number) {
    return !this.spectator && this.craftFor(this.player, slot)
  }

  private craftFor(a: Actor, slot: number) {
    if (this.winner !== null || this.mode !== 'team' || !craftItem(a, slot)) return false
    if (alive(a)) this.label(a, recipes[slot].name)
    return true
  }

  buy(slot: number) {
    return !this.spectator && this.purchase(this.player, slot)
  }

  private purchase(a: Actor, slot: number) {
    const item = itemsFor(this.mode)[slot]
    if (this.winner !== null || !item || a.gold < item.cost || a.upgrades[slot] >= item.max) return false
    a.gold -= item.cost
    a.upgrades[slot]++
    if (slot === 0) a.damage += 14
    if (slot === 1) {
      a.maxHp += 150
      if (alive(a)) a.hp += 150
    }
    if (alive(a)) this.label(a, item.name)
    return true
  }

  private fx(a: Actor, kind: string, pos: Point, duration: number, radius: number, extra?: Partial<Effect>) {
    this.effects.push({
      ...point(pos), team: a.team, hero: a.hero, sourceId: a.id, kind, duration, radius, age: 0, ...extra,
    })
  }

  private label(a: Actor, text: string) {
    this.fx(a, 'text', { x: a.x, y: a.y - a.radius }, 0.9, 0, { text, recipient: a.id })
  }

  // Ground casts and projectiles already in flight can connect without current vision.
  private vulnerable(a: Actor, b: Actor) {
    if (a.team === b.team || !alive(b)) return false
    if (b.team === 2) return a.kind === 'hero' && !b.returning
    return this.unlocked(b)
  }

  private valid(a: Actor, b: Actor) {
    return this.vulnerable(a, b) && (a.team === 2 || this.visible(b, a.team))
  }

  private nearest(a: Actor, center: Point, reach: number, mode: 'any' | 'basic' | 'skill' | 'guard', kind?: AttackKind) {
    let chosen: Actor | null = null
    let best = Infinity
    // Keep spawn order for tied scores. Manual commands can run between steps.
    const targets = this.simulating && a.team !== 2 ? this.candidates[a.team] : this.units
    for (const b of targets) {
      if (Math.abs(center.x - b.x) > reach || Math.abs(center.y - b.y) > reach) continue
      if (kind && building(b) !== (kind === 'structure')) continue
      if (!this.valid(a, b) || (mode === 'skill' && building(b))) continue
      // Neutral camps require a deliberate attack. A passing hero won't start a fight.
      if (b.kind === 'monster' && a.focus !== b && b.focus !== a) {
        if (mode !== 'any' || (center === a && distance(a, b) > 360)) continue
      }
      const d = distance(center, b)
      if (d > reach) continue
      const priority = this.mode === 'team' && a !== this.human && b.kind === 'hero'
        ? (1 - b.hp / b.maxHp) * 145 + (b.stunned > 0 ? 80 : 0) : 0
      const score = mode === 'guard' && creep(b) ? d - 1000 :
        (mode === 'basic' || mode === 'skill' || kind === 'unit') && b.kind === 'hero' ? d - 1000 - priority : d
      if (score < best) {
        best = score
        chosen = b
      }
    }
    return chosen
  }

  private useSkill(a: Actor, slot: number, aim?: Point) {
    const skill = heroes[a.hero].skills[slot]
    if (this.winner !== null || !alive(a) || a.stunned > 0 || !skill || a.cds[slot] > 0) return false

    this.interruptRecall(a)
    this.reveal(a)
    const target = aim ?? this.nearest(a, a, skill.range, 'skill')
      ?? this.nearest(a, a, 450, 'skill')
    const dir = target && distance(a, target) > 0.1 ? angle(a, target) : a.facing
    const length = target ? Math.min(distance(a, target), skill.range) : skill.range
    const end = this.onMap(project(a, dir, length))
    a.facing = dir
    a.cds[slot] = skillCooldown(this.mode, a, slot)
    a.attackAnim = 0.26

    // Every first ability is a piercing strike. The archer's fan hits each unit once.
    if (slot === 0) {
      const width = skillWidths[a.hero]
      const angles = a.hero === 1 ? [dir - 0.22, dir, dir + 0.22] : [dir]
      const hits = new Set<Actor>()
      for (const theta of angles) {
        const to = project(a, theta, skill.range)
        this.fx(a, 'line', a, 0.34, width, { to })
        this.inLine(a, a, to, width, b => hits.add(b))
      }
      for (const b of hits) {
        if (a.hero === 4) this.heal(a, 0.04)
        const slow = a.hero === 2 || a.hero === 3 || a.hero === 5 ? 2 : a.hero === 8 ? 1.5 : 0
        this.strike(a, b, [1.65, 1.55, 1.85, 1.8, 1.35, 1.6, 1.75, 1.7, 1.7, 1.75][a.hero], slow)
      }
    } else if (slot === 1) {
      switch (a.hero) {
        case 0:
        case 4:
        case 6: {
          const before = point(a)
          this.dash(a, end)
          this.inLine(a, before, a, 53, b => {
            if (a.hero === 0) this.strike(a, b, 0.9)
            else if (a.hero === 6) this.strike(a, b, 1.2, 0, 0.6)
            else this.strike(a, b, 1.15, 2)
          })
          if (a.hero === 0) this.protect(a, 0.16, 3)
          break
        }
        case 1:
        case 7:
          this.dash(a, this.onMap(project(a, dir, -skill.range)))
          a.rapid = 4
          a.cooldown = 0
          this.label(a, '疾射')
          break
        case 2:
          this.blast(a, end, 123, 0.95, 0, 1.2)
          break
        case 3:
          this.heal(a, 0.1)
          this.protect(a, 0.16, 4)
          break
        case 8:
          this.dash(a, end)
          this.blast(a, a, 125, 1.15, 0, 0.75)
          break
        case 9:
          this.blast(a, end, 145, 1.1, 2)
          this.protect(a, 0.12, 3)
          break
        case 5:
          this.aid(a, skill.range, b => this.heal(b, 0.14))
          break
      }
    } else {
      switch (a.hero) {
        case 8:
          this.field(a, a, skill.range, 5, 0, 0.4, 0.66, 0)
          break
        case 9:
          this.fx(a, 'warn', end, 0.8, 180)
          this.field(a, end, 180, 1, 0.8, 0, 3.4, 0, 1.2)
          break
        case 0:
          this.field(a, a, skill.range, 5, 0, 0.5, 0.65, 0)
          break
        case 1:
        case 6:
          this.fx(a, 'zone', end, 3, 175)
          this.field(a, end, 175, 6, 0.25, 0.5, a.hero === 1 ? 0.5 : 0.55, 0.7)
          break
        case 2:
        case 7:
          this.fx(a, 'warn', end, 0.8, 164)
          this.field(a, end, 164, 1, 0.8, 0, a.hero === 2 ? 3.65 : 3.2, 0, a.hero === 7 ? 1 : 0)
          break
        case 3:
          this.dash(a, end)
          this.blast(a, a, 162, 2.5, 0, 1.5)
          break
        case 5:
          this.aid(a, skill.range, b => this.protect(b, 0.18, 4, a))
          break
        case 4:
          this.fx(a, 'ring', a, 0.45, skill.range)
          for (const b of this.units) {
            if (this.canHit(a, b) && distance(a, b) <= skill.range + b.radius)
              this.strike(a, b, b.hp < b.maxHp * 0.4 ? 4.6 : 2.3)
          }
          break
      }
    }
    return true
  }

  private aid(a: Actor, radius: number, apply: (ally: Actor) => void) {
    this.fx(a, 'ring', a, 0.55, radius)
    for (const b of this.units) {
      if (b.kind !== 'hero' || b.team !== a.team || !alive(b) || distance(a,b)>radius) continue
      const before=b.hp
      apply(b)
      if(b.hp>before) this.assists.record(a,b,this.time)
    }
  }

  private dash(a: Actor, dest: Point) {
    const end = this.mode === 'team' ? clipMove(a, dest, a.radius) : dest
    a.detour = undefined
    this.fx(a, 'dash', a, 0.32, 48, { to: end })
    a.x = end.x
    a.y = end.y
    if (a === this.human) this.goal = null
  }

  private canHit(a: Actor, b: Actor) {
    return !building(b) && this.vulnerable(a, b)
  }

  private inLine(a: Actor, start: Point, end: Point, width: number, hit: (b: Actor) => void) {
    const dx = end.x - start.x
    const dy = end.y - start.y
    const squaredLength = dx * dx + dy * dy || 1
    for (const b of this.units) {
      if (!this.canHit(a, b)) continue
      const t = clamp(((b.x - start.x) * dx + (b.y - start.y) * dy) / squaredLength, 0, 1)
      if (Math.hypot(b.x - start.x - dx * t, b.y - start.y - dy * t) <= width + b.radius) hit(b)
    }
  }

  private strike(a: Actor, b: Actor, factor: number, slow = 0, stun = 0) {
    b.slowed = Math.max(b.slowed, slow)
    b.stunned = Math.max(b.stunned, stun)
    this.hurt(a, b, Math.round(a.damage * factor), false)
  }

  private blast(a: Actor, pos: Point, radius: number, factor: number, slow = 0, stun = 0) {
    this.fx(a, 'ring', pos, 0.4, radius)
    for (const b of this.units) {
      if (this.canHit(a, b) && distance(pos, b) <= radius + b.radius)
        this.strike(a, b, factor, slow, stun)
    }
  }

  private field(source: Actor, center: Point, radius: number, pulses: number, delay: number,
                interval: number, factor: number, slow: number, stun = 0) {
    this.fields.push({ source, center, radius, pulses, delay, interval, factor, slow, stun, life: source.life })
  }

  private protect(a: Actor, fraction: number, time: number, source?: Actor) {
    a.shieldSource = source
    a.shield = Math.round(fraction * a.maxHp)
    a.shieldTime = time
    this.fx(a, 'shield', a, 0.6, a.radius * 1.7)
  }

  private heal(a: Actor, fraction: number) {
    const gain = Math.min(a.maxHp - a.hp, Math.round(fraction * a.maxHp))
    if (gain <= 0) return
    a.hp += gain
    this.fx(a, 'heal', a, 0.5, a.radius * 1.5, { recipient: a.id })
    this.label(a, '♥' + gain)
  }

  attackInterval(a:Actor) {
    return a.interval / (1 + 0.12 * a.upgrades[2] + (a.rapid > 0 ? 0.6 : 0))
  }

  private fire(a: Actor, b: Actor) {
    if (a.cooldown > 0 || distance(a, b) > a.range) return
    this.reveal(a)
    a.facing = angle(a, b)
    a.attackAnim = 0.26
    a.cooldown = this.attackInterval(a)
    if (a.range > 120) {
      this.shots.push({ ...point(a), source: a, target: b, sourceId: a.id, targetId: b.id, team: a.team, hero: a.hero,
        kind: a.kind, damage: a.damage, life: b.life })
    } else {
      this.fx(a, 'slash', a, 0.23, a.range, { angle: a.facing })
      this.hurt(a, b, a.damage)
    }
  }

  private hurt(a: Actor, b: Actor, power: number, basic = true, fixed = false) {
    if (!this.vulnerable(a, b) || this.winner !== null) return
    this.interruptRecall(b)
    b.hitAt = this.time
    if (b.kind === 'monster' && alive(a)) b.focus = a
    if (!fixed && a.buff) power = Math.round(power * 1.2)
    if (!fixed && a.bossBuff) power = Math.round(power * 1.12)
    if (basic && a.redBuff && !building(b)) {
      power = Math.round(power * 1.15)
      b.slowed = Math.max(b.slowed, 1)
    }
    if (building(b) && !this.hasAttackingWave(b)) power = Math.round(power * 0.35)
    if (this.mode === 'team' && creep(a) && building(b)) power = Math.round(power * (this.time < 180 ? 1.2 : 1.9))
    if (!fixed && this.mode === 'team') power = combatPower(a, b, power, basic)
    const oldHp = b.hp
    const absorbed = Math.min(power, b.shield)
    b.shield -= absorbed
    b.hp = Math.max(0, b.hp - power + absorbed)
    recordDamage(a, b, oldHp - b.hp, absorbed)
    if(absorbed>0&&b.shieldSource) this.assists.record(b.shieldSource,b,this.time)
    if(oldHp>b.hp||absorbed>0) this.assists.record(a,b,this.time)
    if (a.kind==='hero' && b.kind==='hero' && oldHp>b.hp) a.lastHeroDamageAt=this.time
    if (!fixed && this.mode === 'team') {
      const gain = afterDamage(a, b, oldHp - b.hp, basic)
      if (gain > 0) this.heal(a, gain)
    }
    this.fx(a, 'hit', b, 0.19, b.radius, { recipient: b.id })
    if (a.kind === 'hero' || b.kind === 'hero' || building(b))
      this.fx(a, 'text', b, 0.65, 0, { text: absorbed === power ? '抵挡' : String(power - absorbed), recipient: b.id })

    if (alive(b)) return
    b.life++
    b.moving = false
    b.focus = null
    this.fx(b, 'death', b, 0.75, b.radius, { recipient: b.id })
    if (b.kind === 'monster') {
      b.respawn = b.camp === 'boss' ? 60 : b.elite ? 45 : 25
      b.x = b.spawn.x
      b.y = b.spawn.y
      a.cs++
      a.huntAfter = this.time + 22
      a.decisionAt = 0
      if (b.camp === 'boss') {
        this.reward(a, 120, 35)
        for (const ally of this.roster) {
          if (ally.team !== a.team) continue
          ally.bossBuff = 40
          if (alive(ally)) this.label(ally, '龙王之力')
        }
        return
      }
      this.reward(a, b.elite ? 100 : 55, b.elite ? 25 : 14)
      if (!alive(a)) return
      if (b.camp === 'dragon') {
        a.buff = 35
        this.label(a, '强攻')
      } else {
        this.heal(a, 0.12)
        if (b.camp === 'blue') a.blueBuff = 35
        if (b.camp === 'red') a.redBuff = 35
        this.label(a, b.camp === 'blue' ? '霜灵' : '炎灵')
      }
      return
    }
    if (b.kind === 'hero') {
      b.deaths++
      if (a.team === 2) {
        this.assists.settle(b,undefined,this.time)
        logKill(this.killLog, this.time, a, b)
      }
      b.respawn = this.mode === 'team' ? 6 + b.level : Math.min(9, 5 + b.level * 0.5)
      if (this.spectator && this.mode === 'duel')
        b.respawn += clamp(Math.floor((this.time - 150) / 15) * 2, 0, 21)
      b.returning = false
      b.buff = b.redBuff = b.blueBuff = 0
      b.decisionAt = 0
      if (b === this.human) this.cancelOrders()
    }
    if (a.team === 2) return
    if (b.kind === 'core') {
      this.winner = a.team
      return
    }

    const allies = this.roster.filter(u => u.team === a.team)
    const nearby = allies.filter(u => alive(u) && distance(u, b) <= 510)
    if (b.kind === 'tower') {
      for (const u of allies) this.reward(u, u === a || allies.length === 1 ? 125 : 60, 25)
    } else if (b.kind === 'hero') {
      this.scores[a.team]++
      // A structure or troop kill is credited only to a nearby ally.
      const victor = a.kind === 'hero' ? a : allies.length === 1 ? allies[0] :
        nearby.sort((u, v) => distance(u, b) - distance(v, b))[0]
      const assists=this.assists.settle(b,victor,this.time)
      logKill(this.killLog, this.time, a, b, victor,assists)
      if (victor) {
        victor.kills++
        this.reward(victor, 100, 22)
      }
      for (const u of nearby) if (u !== victor) this.reward(u, 35, 9)
    } else {
      if (a.kind === 'hero') {
        a.cs++
        this.reward(a, 30, 7)
      }
      for (const u of nearby) if (u !== a) this.reward(u, 12, 4)
    }
  }

  private reward(a: Actor, gold: number, xp: number) {
    a.gold += gold
    a.xp += xp
    if (alive(a)) this.label(a, '+' + gold)
  }

  private hasAttackingWave(a: Actor) {
    return this.units.some(b => creep(b) && b.team !== a.team && alive(b) && distance(a, b) <= a.range)
  }

  private advanceShots(dt: number) {
    this.shots = this.shots.filter(s => {
      const b = s.target
      if (!alive(b) || b.life !== s.life) return false
      const d = distance(s, b)
      const len = dt * 715
      if (d <= len + b.radius) {
        this.hurt(s.source, b, s.damage)
        return false
      }
      s.x += (b.x - s.x) * len / d
      s.y += (b.y - s.y) * len / d
      return true
    })
  }

  private advanceFields(dt: number) {
    this.fields = this.fields.filter(f => {
      if (f.source === f.center && f.source.life !== f.life) return false
      f.delay -= dt
      if (f.delay < epsilon) {
        this.blast(f.source, f.center, f.radius, f.factor, f.slow, f.stun)
        f.delay += f.interval
        f.pulses--
      }
      return f.pulses > 0
    })
  }

  private steer(a: Actor, dest: Point) {
    const d = a.detour
    if (d && d.until > this.time && distance(dest, d.goal) < 42 && distance(a, d.via) > 0.3 &&
        clearPath(a, d.via, a.radius)) return d.via
    const next = nextWaypoint(a, dest, a.radius)
    if (a.kind==='hero' && next!==dest && distance(next,dest)>1) this.routeBends++
    a.detour = next === dest ? undefined : { via: next, goal: point(dest), until: this.time + 0.4 }
    return next
  }

  private walk(a: Actor, dest: Point, dt: number, stopAt = 0, manual = false) {
    const remaining = distance(a, dest) - stopAt
    if (remaining <= 0.1) return
    const waypoint = this.mode === 'team' && !manual ? this.steer(a, dest) : dest
    const step = dt * a.speed * movementFactor(a) * (a.slowed > 0 ? 0.52 : 1)
    const facing = angle(a, waypoint)
    const stride = Math.min(step, remaining, distance(a, waypoint))
    let p = this.onMap(project(a, facing, stride))
    // Steer tangentially on contact, even when walking straight at a tower.
    for (const obstacle of this.structures) {
      const gap = a.radius + obstacle.radius
      if (Math.abs(p.x - obstacle.x) >= gap || Math.abs(p.y - obstacle.y) >= gap ||
          !alive(obstacle) || distance(p, obstacle) >= gap) continue
      const toward = angle(a, obstacle)
      const turn = Math.sin(facing - toward)
      if (Math.cos(facing - toward) <= 0) break
      const side = Math.abs(turn) < 0.001 ? sign(a.team) : Math.sign(turn)
      p = this.onMap(project(a, toward + side * Math.PI / 2, stride))
      break
    }
    const bot=a.kind==='hero' && a!==this.human
    if (bot) p=this.onMap(passHero(a,p,waypoint,this.roster,this.time))
    if (this.mode === 'team') p = clipMove(a, p, a.radius, manual)
    // A tangent around an ally or rock can lead straight back inside the
    // adjacent tower. Resolve this before accepting a new steering direction.
    if(a.kind==='hero') for(const s of this.structures) {
      const r=s.radius+a.radius
      if(!alive(s)||Math.abs(p.x-s.x)>=r||Math.abs(p.y-s.y)>=r||distance(s,p)>=r) continue
      const edge=project(s,angle(s,p),r)
      p=this.mode==='team'?clipMove(a,edge,a.radius):this.onMap(edge)
    }
    // A drifting target can pull the player forward a fraction of a pixel
    // each attack. Keep the exact displacement without restarting the walk
    // cycle or changing aim on those tiny automatic corrections.
    const precision = a===this.human && !manual && a.focus ? Math.min(.5,step*.3) : .01
    a.moving = distance(a, p) > precision
    if (a.moving) {
      const heading=manual ? facing : angle(a,p)
      if (bot) {
        // Competing steering constraints must not reverse an AI every tick.
        // Brake instead of undoing a just-completed turn. Direct player
        // controls, attacks and skill casts are never delayed.
        if(a.heading!==undefined && Math.cos(heading-a.heading)<-.35) {
          if(this.time-(a.turnedAt??-Infinity)<.18) {
            a.moving=false
            a.detour=undefined
            return
          }
          a.turnedAt=this.time
        }
        a.heading=heading
        a.movedAt=this.time
      }
      // Keep a strafe independent of the strike's bearing. Turning the model
      // back after one tick makes the swing face away from the victim.
      if(!a.attackAnim) a.facing=heading
    }
    a.x = p.x
    a.y = p.y
  }

  private control(dt: number) {
    const a = this.player
    const held = this.heldAttack
    const acquiring = held && (this.attackPressed || this.time <= this.acquireUntil)
    if (a.focus && !this.valid(a, a.focus)) a.focus = null
    // Take an available shot at the position where the button was pressed,
    // before a backwards stride can move us out of range. Cooldown and stun
    // still apply. A target entering range during this step is checked below.
    if (held && !a.cooldown) {
      if (acquiring && a.focus?.kind!=='hero')
        a.focus = this.nearest(a,a,a.range,'any',held)
      if (a.focus && distance(a,a.focus)<=a.range) this.fire(a,a.focus)
    }
    if (this.stick.x || this.stick.y) {
      this.walk(a, { x: a.x + this.stick.x * 100, y: a.y + this.stick.y * 100 }, dt, 0, true)
    } else if (this.goal) {
      const dest = this.pursuit === 'lane' ? approach(a, { kind: 'push', lane: a.lane, target: this.goal }) : this.goal
      this.walk(a, dest, dt)
      if (distance(a, this.goal) < 1) this.goal = null
    } else if (a.focus && !held) {
      const dest = this.pursuit === 'lane' && distance(a, a.focus) > 560
        ? approach(a, { kind: 'push', lane: a.lane, target: a.focus }) : a.focus
      this.walk(a, dest, dt, dest === a.focus ? a.range - 4 : 0)
    }
    const inReach = a.focus && alive(a.focus) && distance(a, a.focus) <= a.range
    if (held && !inReach) a.focus = null
    const b = inReach ? a.focus : this.nearest(a, a, a.range, acquiring?'any':'basic', held)
    if (acquiring && b) a.focus=b
    if (b) this.fire(a, b)
    // An empty tap or lost target must not hit the other class. Resume normal
    // automatic combat once the player has left this engagement.
    else if (held && !acquiring && !this.nearest(a, a, a.range, 'basic')) this.pursuit = 'direct'
  }

  private guard(a: Actor) {
    // A tower keeps firing at its first target until it dies or leaves range.
    if (!a.focus || !this.valid(a, a.focus) || distance(a, a.focus) > a.range)
      a.focus = this.nearest(a, a, a.range, 'guard')
    if (a.focus) this.fire(a, a.focus)
  }

  private march(a: Actor, dt: number) {
    // Siege troops reaching an exposed building commit to the structure instead of chasing a defender.
    if (this.mode === 'team' && (!a.focus || !building(a.focus))) {
      const siege = this.structures.find(b => b.team !== a.team && (b.kind === 'core' || b.lane === a.lane)
        && alive(b) && distance(a, b) < 235 && this.valid(a, b))
      if (siege) a.focus = siege
    }
    if (!a.focus || !this.valid(a, a.focus) || distance(a, a.focus) > 335)
      a.focus = this.nearest(a, a, 252, 'any')
    if (a.focus) {
      this.walk(a, a.focus, dt, a.range - 6)
      this.fire(a, a.focus)
    } else if (this.mode === 'duel') {
      this.walk(a, { x: this.cores[a.team === 0 ? 1 : 0].x, y: a.laneY }, dt)
    } else {
      const route = paths[a.lane]
      const p = route[a.waypoint]
      if ((distance(a, p) < 95 || (a.x - p.x) * sign(a.team) > 5) && a.waypoint > 0 && a.waypoint < route.length - 1) a.waypoint += sign(a.team)
      const next = route[a.waypoint]
      this.walk(a, { x: next.x, y: next.y + a.laneY }, dt)
    }
  }

  private monster(a: Actor, dt: number) {
    const target = a.focus
    if (target && (!alive(target) || distance(target, a.spawn) > 515 || distance(a, a.spawn) > 415)) {
      a.returning = true
      a.focus = null
      a.stunned = a.slowed = 0
    }
    if (a.returning || !a.focus) {
      this.walk(a, a.spawn, dt * 1.6)
      if (a.returning && distance(a, a.spawn) < 2) {
        a.returning = false
        a.hp = a.maxHp
        this.fx(a, 'heal', a, 0.6, a.radius * 1.4)
      }
      return
    }
    this.walk(a, a.focus, dt, a.range - 4)
    this.fire(a, a.focus)
  }

  private teamAI(a: Actor, dt: number) {
    const team = a.team as Team
    const home = this.cores[team]
    const policy = this.plan?.[team]
    const difficulty = policy?.difficulty ?? 'normal'
    const tactic = policy?.tactic ?? 'balanced'
    if (a.hp < a.maxHp * difficultySettings[difficulty].retreat) a.returning = true
    if (a.hp > a.maxHp * 0.86) a.returning = false
    const previous = a.plan?.target
    const vanished = previous && 'kind' in previous && (!previous.hp ||
      (previous.kind !== 'tower' && previous.kind !== 'core' && !this.visible(previous, team)))
    if (!a.plan || this.time >= a.decisionAt || vanished) {
      const hunt = a.huntAfter <= this.time && this.time < (tactic === 'hunt' ? 215 : 170) && a.hp > a.maxHp * 0.52
      const known = this.known[team] ??= this.units.filter(b => this.visible(b, team))
      a.plan = strategy(a, known, this.towers, this.cores, this.time, hunt, p => canSeePoint(this.units, p, team), this.size, tactic)
      a.decisionAt = this.time + difficultySettings[difficulty].review
    }
    const plan = a.plan
    const baseThreatened = plan.kind === 'defend' && distance(plan.target, home) < 680
    const ping = !baseThreatened && this.ping?.helpers.includes(a) ? this.ping.point : null
    // A river objective ping asks for damage as well as movement. Aim at
    // the public camp until an ally has vision, then stay with a pulled boss.
    const marked = ping && !a.returning ? this.units.find(m => m.kind === 'monster' && m.elite &&
      (distance(m.spawn, ping) < 175 || distance(m, ping) < 145) && this.valid(a, m)) : null
    const camp = marked ?? (!ping && !a.returning && plan.kind === 'hunt' && 'kind' in plan.target ? plan.target as Actor : null)
    a.focus = camp
    const threat = this.nearest(a, a, 480, 'skill')
    const route = marked ?? ping ?? approach(a, plan)
    // Hold the same siege while waiting outside tower range. The release
    // threshold must include the waiting position, even after crowding.
    const siege = this.structures.find(t => t.team !== team && alive(t) &&
      distance(a, t) <= t.range + (a.waitingAt===t ? 115 : 42))
    const avoid = siege && (!this.unlocked(siege) || !this.hasAttackingWave(siege) || siege.focus === a)
    a.waitingAt = avoid && !a.returning ? siege : undefined
    const charging = threat && threat.kind === 'hero' && threat.hp < 0.35 * threat.maxHp
    const assist = ping && !marked && distance(ping, a) > 285
    const canDive = !avoid && (!threat || !this.structures.some(t => t.team !== team && alive(t)
      && distance(t, threat) < t.range && !this.hasAttackingWave(t)))

    if (!a.summonerCd) {
      if (a.summoner === 0 && a.returning && threat && distance(a, threat) < 310) this.useSummoner(a, home)
      else if (a.summoner === 1 && this.roster.some(b => b.team === team && alive(b) &&
        b.hp < b.maxHp * 0.56 && distance(a, b) < summoners[1].range)) this.useSummoner(a)
      else if (a.summoner === 2 && camp && camp.hp <= 500 + 50 * a.level && this.useSummoner(a, camp)) return
    }
    if (a.returning) {
      if (!threat && this.time > a.hitAt + 1.2 && distance(a, home) > 1030 && this.beginRecall(a)) return
      this.walk(a, home, dt, 145)
    } else if (avoid && siege) {
      // Wait on the friendly side of the objective until troops are inside its range.
      const rank=this.roster.indexOf(a)%this.size
      const slot=rank%2 ? (rank+1)/2 : -rank/2
      const toward = angle(siege, home) + slot*.21
      this.walk(a, project(siege, toward, siege.range + 56), dt, 8)
    } else if (assist) {
      this.walk(a, ping, dt, 120)
    } else if (marked && (!threat || threat.kind !== 'hero' || marked.hp < marked.maxHp * 0.3)) {
      this.walk(a, marked, dt, a.range - 6)
    } else if (plan.kind === 'ambush' && !ping && (!threat || distance(a, threat) > 330)) {
      this.walk(a, route, dt, 18)
      return
    } else if (siege && (tactic === 'siege' || (!charging && (siege.kind === 'core' || siege.hp < siege.maxHp * 0.3)))) {
      this.walk(a, siege, dt, a.range - 5)
      a.focus = siege
    } else if (threat && (threat.kind === 'hero' || !camp || threat === camp)) {
      const d = distance(a, threat)
      if (a.range > 150 && d < 145 && threat.kind === 'hero' && distance(a, home) > 245)
        this.walk(a, home, dt, 155)
      else if (canDive || d > a.range) this.walk(a, threat, dt, a.range - 5)
    } else if (siege) {
      this.walk(a, siege, dt, a.range - 5)
      a.focus = siege
    } else {
      const ally = route === plan.target && 'team' in plan.target && plan.target.team === team
      const stop = camp ? a.range - 5 : ping ? 90 : ally ? 105 : 0
      this.walk(a, route, dt, stop)
    }

    // The support can heal between fights. Combat decisions always use live positions.
    if (a.hero === 5 && a.cds[1] === 0 && this.injuredAlly(a, heroes[5].skills[1].range))
      this.useSkill(a, 1)
    this.fight(a, threat, dt, canDive, difficulty)
  }

  private duelAI(a: Actor, dt: number) {
    if (this.time < 1.2) return
    const team = a.team as Team
    const opponent = team === 0 ? 1 : 0
    const dir = sign(team)
    const base = this.cores[team]
    const objective = alive(this.towers[opponent][0]) ? this.towers[opponent][0] : this.cores[opponent]
    const policy = this.plan?.[team]
    const difficulty = policy?.difficulty ?? 'normal'
    const tactic = policy?.tactic ?? 'balanced'
    const rival = team === 0 ? this.enemy : this.player
    const threat = tactic === 'hunt' && alive(rival) && distance(a, rival) < 680
      ? rival : this.nearest(a, a, 480, 'skill')
    const retreat = difficulty === 'normal' ? 0.21 : difficultySettings[difficulty].retreat
    if (a.hp < a.maxHp * retreat) a.returning = true
    if (a.hp >= a.maxHp * 0.86) a.returning = false

    const covered = this.hasAttackingWave(objective)
    const stayOut = !covered || objective.focus === a
    const safeX = objective.x - dir * (objective.range + 45)
    const ahead = (x: number, from: number) => (x - from) * dir
    // Stay near the leading troop without chasing a fresh wave back to base.
    let front = base.x + dir * 100
    if (tactic === 'group' && !covered) {
      for (const u of this.units)
        if (u.team === team && creep(u) && alive(u) && ahead(u.x, front) > 0) front = u.x
    }
    a.focus = null
    if (a.returning) {
      this.walk(a, { x: base.x + dir * 100, y: 500 }, dt, 20)
    } else if (this.spectator && this.time > 150 && !alive(rival) && a.hp > a.maxHp * .45) {
      a.focus = objective
      this.walk(a, objective, dt, a.range - 5)
    } else if (stayOut && ahead(a.x, safeX) > 1) {
      this.walk(a, { x: safeX, y: 500 }, dt)
    } else if (tactic === 'siege' && !stayOut) {
      a.focus = objective
      this.walk(a, objective, dt, a.range - 5)
    } else if (tactic === 'group' && !covered && ahead(a.x, front) > 60) {
      const defend = alive(this.towers[team][0]) ? this.towers[team][0] : base
      if (ahead(a.x, defend.x) > 0 && ahead(a.x, front) > 240) this.walk(a, defend, dt, 100)
    } else if (threat && (!covered || threat.kind === 'hero' || distance(a, threat) < 340)) {
      const goal = { x: stayOut && ahead(threat.x, safeX) > 0 ? safeX : threat.x, y: threat.y }
      const d = distance(a, threat)
      if (a.range > 150 && d < 140 && threat.kind === 'hero' && ahead(a.x, base.x) > 120)
        this.walk(a, { x: a.x - dir * 100, y: 500 }, dt)
      else if (d > a.range - 6 && distance(a, goal) > 1)
        this.walk(a, goal, dt, goal.x === threat.x ? a.range - 10 : 0)
    } else {
      this.walk(a, stayOut ? { x: safeX, y: 500 } : objective, dt, stayOut ? 0 : a.range - 5)
    }

    this.fight(a, threat, dt, !stayOut || (!!threat && ahead(threat.x, safeX) < 0), difficulty)
  }

  private fight(a: Actor, threat: Actor | null, dt: number, canDive: boolean, difficulty: Difficulty = 'normal') {
    // Counter-attacks are telegraphed by a minimum interval between skill decisions.
    a.reaction -= dt
    if (a.reaction <= 0 && threat) {
      const interval = difficultySettings[difficulty].reaction
      a.reaction = 0.94 * interval
      const d = distance(a, threat)
      const skills = heroes[a.hero].skills
      const hero = threat.kind === 'hero'
      const second = a.hero === 1 || a.hero === 7 ? d < 180 && hero :
        a.hero === 5 ? this.injuredAlly(a, skills[1].range) :
        a.hero === 3 ? a.hp < a.maxHp * 0.78 :
        a.hero === 2 || a.hero === 9 ? d <= skills[1].range && hero :
        canDive && !a.returning && d <= skills[1].range && hero
      const ultimate = hero && d <= skills[2].range &&
        (a.hero !== 4 || threat.hp < threat.maxHp * 0.4) &&
        (a.hero !== 3 || (canDive && !a.returning))
      // Aim ground spells between clustered, visible enemies without losing the primary target.
      const aim = (slot: number) => {
        if (this.mode === 'duel' || difficulty === 'easy' || skills[slot].kind !== 'target') return threat
        const other = this.roster.find(b => b !== threat && this.valid(a, b) && distance(b, threat) < 220)
        return other ? { x: (other.x + threat.x) / 2, y: (other.y + threat.y) / 2 } : threat
      }
      if (second && this.useSkill(a, 1, aim(1))) {
        a.reaction = 0.96 * interval
      } else if (ultimate && this.useSkill(a, 2, aim(2))) {
        a.reaction = 1.2 * interval
      } else if (d <= skills[0].range) {
        this.useSkill(a, 0, threat)
      }
    }
    const target = a.focus && this.valid(a, a.focus) && distance(a, a.focus) <= a.range
      ? a.focus : this.nearest(a, a, a.range, 'basic')
    if (target) this.fire(a, target)
  }

  private injuredAlly(a: Actor, range: number) {
    return this.units.some(b => b.team === a.team && b.kind === 'hero' && alive(b)
      && b.hp < b.maxHp * 0.85 && distance(a, b) <= range)
  }

  private spread() {
    // Resolve overlap after all units move. Heroes can pass through troops.
    const active = this.units.filter(alive)
    // Preserve normal collision handling during a move or an automatic chase.
    const player = !this.player.moving && !this.goal && (!this.player.focus || this.heldAttack) ? this.human : undefined
    for (let i = 0; i < active.length; i++) {
      const a = active[i]
      for (let j = i + 1; j < active.length; j++) {
        const b = active[j]
        if (a.kind === 'hero' && b.kind === 'hero') continue
        const min = a.radius + b.radius - (building(a)&&b.kind==='hero'?0:3)
        if (Math.abs(a.x - b.x) >= min || Math.abs(a.y - b.y) >= min) continue
        const d = distance(a, b)
        if (d >= min) continue
        const dir = d > 0 ? angle(a, b) : ((b.id % 2 ? 1 : -1) * Math.PI) / 2
        const split = building(a) || a.kind === 'hero' ? 0 : 0.5
        if (split) this.displace(a, dir, -(min - d) * split)
        this.displace(b, dir, (min - d) * (1 - split))
      }
    }
    resolveHeroes(this.roster, this.structures, player, p=>this.onMap(p), this.mode==='team')
    // A one-frame gap between path segments should not restart walk/idle
    // animation blends. Keep this grace period off the player's controls.
    for(const a of this.roster) if(a!==this.human && alive(a) && !a.recallTime && !a.stunned) {
      if(this.time-(a.movedAt??-Infinity)<.1) a.moving=true
      else a.heading=undefined
    }
  }

  private displace(a: Actor, dir: number, length: number) {
    const p = project(a, dir, length)
    Object.assign(a, this.mode === 'team' ? nearestWalkable(p, a.radius) : this.onMap(p))
  }

  private recover(a: Actor, dt: number) {
    a.respawn = countdown(a.respawn, dt)
    if (a.respawn > 0) return
    a.x = this.mode === 'duel' ? this.cores[a.team as Team].x + sign(a.team) * 146 : a.spawn.x
    a.y = a.spawn.y
    a.returning = false
    a.waitingAt = a.passing = a.detour = a.heading = a.movedAt = a.turnedAt = undefined
    a.facing = a.team === 0 ? 0 : Math.PI
    a.hp = a.maxHp
    a.shield = a.shieldTime = a.rapid = a.stunned = a.slowed = a.cooldown = a.attackAnim = 0
    this.fx(a, 'heal', a, 0.8, 90)
  }

  private income(a: Actor) {
    a.gold += 2
    a.xp += 1
    if (a.level < 8 && a.xp >= 34 + a.level * 7) {
      a.xp -= 34 + a.level * 7
      a.level++
      a.maxHp += 85
      a.damage += 7
      if (alive(a)) {
        a.hp += 85
        this.label(a, '升级')
      }
    }
    if (a !== this.human && Math.floor(this.time) % (this.mode === 'duel' ? 15 : 7) === 0) {
      if (this.mode === 'duel') {
        const purchased = a.upgrades[0] + a.upgrades[1] + a.upgrades[2]
        this.purchase(a, purchased % 3)
      } else if (a.gold >= 50) {
        const recipe = recommendedCraft(a)
        if (recipe >= 0) this.craftFor(a, recipe)
        else if (a.gold >= 100) this.purchase(a, recommendedItem(a))
      }
    }
    if (alive(a) && distance(a, this.cores[a.team as Team]) <= 250) this.heal(a, 0.09)
  }

  private step(dt: number) {
    this.sight[0].clear()
    this.sight[1].clear()
    this.known[0] = this.known[1] = undefined
    const second = Math.floor(this.time)
    this.time += dt
    if (Math.abs(this.time - Math.round(this.time)) < epsilon) this.time = Math.round(this.time)
    this.nextWave -= dt
    if (this.nextWave < epsilon) {
      this.nextWave += wavePeriod
      this.wave()
    }
    if (Math.floor(this.time) > second) {
      for (const hero of this.roster) this.income(hero)
    }
    if (this.ping && this.ping.until <= this.time) this.ping = undefined
    this.effects = this.effects.filter(e => (e.age += dt) < e.duration)
    this.advanceFields(dt)
    this.advanceShots(dt)
    if (this.winner !== null) return

    // One pass for both teams. Keep mutable actors by reference so movement,
    // deaths and respawns earlier in this step are visible to later searches.
    const [blue, red] = this.candidates
    blue.length = red.length = 0
    for (const u of this.units) {
      if (u.team !== 0) blue.push(u)
      if (u.team !== 1) red.push(u)
    }
    for (const a of this.units) {
      a.moving = false
      if (a.kind === 'monster' && !alive(a)) {
        this.recover(a, dt)
        continue
      }
      if (a.kind === 'hero') {
        if (a.revealed) a.revealed = countdown(a.revealed, dt)
        if (a.buff) a.buff = countdown(a.buff, dt)
        if (a.redBuff) a.redBuff = countdown(a.redBuff, dt)
        if (a.blueBuff) a.blueBuff = countdown(a.blueBuff, dt)
        if (a.bossBuff) a.bossBuff = countdown(a.bossBuff, dt)
        if (a.summonerCd) a.summonerCd = countdown(a.summonerCd, dt)
        for (let i = 0; i < 3; i++) a.cds[i] = countdown(a.cds[i], dt)
        if (!alive(a)) {
          this.recover(a, dt)
          continue
        }
        a.shieldTime = countdown(a.shieldTime, dt)
        if (!a.shieldTime) a.shield = 0
        a.rapid = countdown(a.rapid, dt)
      }
      if (!alive(a)) continue
      a.cooldown = countdown(a.cooldown, dt)
      a.attackAnim = countdown(a.attackAnim, dt)
      a.stunned = countdown(a.stunned, dt)
      a.slowed = countdown(a.slowed, dt)
      if (a !== this.human && a.summoner === 3 && !a.summonerCd && a.hitAt + 1.5 > this.time &&
        (a.stunned >= 0.45 || (a.slowed > 0 && a.hp < 0.4 * a.maxHp))) this.useSummoner(a)
      if (a.stunned > 0) continue
      if (a.recallTime > 0) {
        this.channel(a, dt)
        continue
      }
      if (a === this.human) this.control(dt)
      else if (a.kind === 'hero') {
        if (this.mode === 'duel') this.duelAI(a, dt)
        else this.teamAI(a, dt)
      } else if (a.kind === 'monster') this.monster(a, dt)
      else if (building(a)) this.guard(a)
      else this.march(a, dt)
      if (this.winner !== null) return
    }
    this.spread()
    this.units = this.units.filter(a => alive(a) || !creep(a))
  }

  tick(dt: number) {
    if (!Number.isFinite(dt)) return
    // Bound steps to keep projectiles, collision and cooldowns stable on slow devices.
    while (dt > epsilon && this.winner === null) {
      const step = Math.min(dt, 1 / 30)
      this.simulating = true
      this.step(step)
      this.simulating = false
      dt -= step
    }
  }
}
