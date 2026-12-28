import { heroes, upgrades } from './heroes.ts'
import type { Mode } from './map.ts'
import type { Unit } from './types.ts'

const items = [
  ...upgrades,
  { name: '逐云履', desc: '移动速度 +6%', cost: 100, max: 3 },
  { name: '玄鳞盾', desc: '受到的非建筑普攻伤害降低 7%', cost: 100, max: 4 },
  { name: '饮霞佩', desc: '对非建筑目标普攻吸血 +6%', cost: 100, max: 4 },
]

export const itemsFor = (mode: Mode) => mode === 'team' ? items : upgrades

export const passives = [
  { name: '御风', desc: '护盾存在时，对非建筑目标的伤害提高 20%。' },
  { name: '余烬', desc: '普攻生命低于 50% 的非建筑目标，伤害提高 25%。' },
  { name: '寒侵', desc: '对减速或眩晕目标的技能伤害提高 15%，本次施加的控制也生效。' },
  { name: '岩心', desc: '生命低于 40% 时，受到的非建筑伤害降低 18%。' },
  { name: '掠影', desc: '击杀敌方英雄立即重置影遁，恢复自身 12% 最大生命。' },
  { name: '春信', desc: '普攻对敌方英雄造成生命伤害时，莲生剩余冷却缩短 0.7 秒。' },
  { name: '雷引', desc: '普攻减速或眩晕的目标，伤害提高 30%。' },
  { name: '望舒', desc: '普攻击中距离超过 230 的非建筑目标时，伤害提高 20%。' },
  { name: '燃血', desc: '生命低于 50% 时，对非建筑目标造成伤害可恢复实际伤害 15% 的生命。' },
  { name: '回汐', desc: '技能每对一名敌方英雄造成生命伤害，流萤剩余冷却缩短 0.6 秒。' },
]

// Repeated slots give each hero a preferred build. Account for off-build purchases
// by skipping the ranks already owned, then fill any uncapped items in order.
const builds = [
  [0, 1, 2, 0, 3, 1, 4, 2, 5], // 照夜
  [0, 2, 5, 0, 3, 2, 1, 4],    // 烬羽
  [2, 0, 3, 0, 2, 1, 4, 5],    // 凝霜
  [1, 4, 0, 2, 1, 3, 4, 5],    // 磐岳
  [0, 3, 2, 0, 5, 1, 2, 4],    // 幽兰
  [2, 1, 3, 2, 4, 0, 1, 5],    // 沐歌
  [0, 3, 1, 2, 0, 4, 5, 2],    // 雷朔
  [2, 0, 3, 5, 0, 2, 1, 4],    // 弦月
  [0, 1, 5, 3, 2, 4, 0, 1],    // 焰钧
  [2, 0, 1, 3, 2, 0, 4, 5],    // 澜灯
]

export function recommendedItem(u: Unit): number {
  const order = builds[u.hero]
  if (!order) return -1
  const planned = u.upgrades.map(() => 0)
  for (const slot of order) {
    if (slot >= u.upgrades.length) continue
    if (u.upgrades[slot] < ++planned[slot]) return slot
  }
  return order.find(slot => slot < u.upgrades.length && u.upgrades[slot] < items[slot].max) ?? -1
}

export function skillRank(mode: Mode, u: Unit) {
  return mode === 'duel' || u.level < 4 ? 1 : u.level < 7 ? 2 : 3
}

export function skillCooldown(mode: Mode, u: Unit, slot: number) {
  const base = heroes[u.hero].skills[slot].cd
  const cooldown = base * (1 - 0.06 * u.upgrades[2]) * (1 - 0.08 * (skillRank(mode, u) - 1))
  if (mode === 'duel') return cooldown
  return cooldown * (u.runes?.[2] === 1 ? .95 : 1) * (u.crafted?.[3] ? .95 : 1) * (u.blueBuff ? .85 : 1)
}

export const movementFactor = (u: Unit) => 1 + 0.06 * (u.upgrades[3] ?? 0)
  + (u.runes?.[2] === 0 ? .05 : 0) + (u.crafted?.[3] ? .05 : 0)

const structure = (u: Unit) => u.kind === 'tower' || u.kind === 'core'

// Matches the two layers applied to incoming non-structure damage.
const passiveFactor=(u:Unit)=>u.hero===3 && u.hp>0 && u.hp<u.maxHp*.4 ? .82 : 1
const armorFactor=(u:Unit,basic:boolean)=>basic ? 1-.07*(u.upgrades[4]??0) : u.crafted?.[2] ? .86 : 1
export function defense(u:Unit,basic:boolean) {
  return 1-passiveFactor(u)*armorFactor(u,basic)
}

/** Team mode only. Apply modifiers together before shields absorb the rounded hit. */
export function combatPower(a: Unit, b: Unit, power: number, basic: boolean) {
  if (structure(a) || structure(b)) return power
  const controlled = b.stunned > 0 || b.slowed > 0
  switch (a.hero) {
    case 0: if (a.shield > 0) power *= 1.2; break
    case 1: if (basic && b.hp < 0.5 * b.maxHp) power *= 1.25; break
    case 2: if (!basic && controlled) power *= 1.15; break
    case 6: if (basic && controlled) power *= 1.3; break
    case 7: if (basic && Math.hypot(a.x - b.x, a.y - b.y) > 230) power *= 1.2; break
  }
  power *= passiveFactor(b)
  if (basic) {
    if (a.crafted?.[0]) power *= 1.12
  } else {
    if (a.runes?.[0] === 1) power *= 1.1
    if (a.crafted?.[1]) power *= 1.1
  }
  return Math.round(power*armorFactor(b,basic))
}

/** Team mode only. Damage is actual lost HP, excluding overkill and shield loss.
 * The engine performs healing and FX using the returned fraction of max HP. */
export function afterDamage(a: Unit, b: Unit, damage: number, basic: boolean) {
  if (a.kind !== 'hero' || a.hp <= 0 || structure(b) || damage <= 0) return 0
  const basicDrain = 0.06 * (a.upgrades[5] ?? 0) + (a.runes?.[1] === 1 ? .05 : 0)
  const bloodDrain = a.hero === 8 && a.hp < a.maxHp / 2 ? .15 : 0
  let recovery = damage * (bloodDrain + (basic ? basicDrain : 0)) / a.maxHp
  if (b.kind === 'hero') {
    if (a.hero === 4 && b.hp === 0) {
      a.cds[1] = 0
      recovery += 0.12
    }
    if (a.hero === 5 && basic) a.cds[1] = Math.max(0, a.cds[1] - 0.7)
    if (a.hero === 9 && !basic) a.cds[0] = Math.max(0, a.cds[0] - 0.6)
  }
  return recovery
}
