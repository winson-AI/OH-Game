import type { Unit } from './types.ts'
import { itemsFor } from './progression.ts'

const teamHero = (u: Unit) => u.kind === 'hero' && u.upgrades.length === itemsFor('team').length

export const runeSlots = [
  { name: '赤印', choices: [
    { name: '砺锋', desc: '攻击 +8' },
    { name: '焚星', desc: '技能伤害 +10%' },
  ] },
  { name: '青印', choices: [
    { name: '苍柏', desc: '最大生命 +100' },
    { name: '汲露', desc: '非建筑普攻吸血 +5%' },
  ] },
  { name: '蓝印', choices: [
    { name: '逐风', desc: '移动速度 +5%' },
    { name: '星刻', desc: '技能冷却缩短 5%' },
  ] },
]

const defaults = [
  [0, 0, 0], // 照夜
  [0, 1, 0], // 烬羽
  [1, 0, 1], // 凝霜
  [0, 0, 1], // 磐岳
  [1, 1, 0], // 幽兰
  [0, 0, 1], // 沐歌
  [0, 1, 1], // 雷朔
  [0, 1, 0], // 弦月
  [1, 0, 0], // 焰钧
  [1, 0, 1], // 澜灯
]

export function recommendedRunes(hero: number): number[] {
  return [...(defaults[hero] ?? defaults[0])]
}

// Runes apply once at team draft. Percent modifiers read the saved choices in
// progression.ts so they scale with later purchases and never stack on respawn.
export function applyRunes(u: Unit, picks: readonly number[]) {
  if (!teamHero(u) || u.runes?.length) return
  if (picks.length !== runeSlots.length || !runeSlots.every((slot, i) =>
    Number.isInteger(picks[i]) && slot.choices[picks[i]])) return
  u.runes = [...picks]
  if (picks[0] === 0) u.damage += 8
  if (picks[1] === 0) {
    u.maxHp += 100
    u.hp += 100
  }
}

type Recipe = {
  name: string, desc: string, cost: number, ingredients: [number, number]
}

export const recipes: Recipe[] = [
  { name: '血曜镰', desc: '对非建筑目标普攻伤害 +12%', cost: 50, ingredients: [0, 5] },
  { name: '浮光冠', desc: '技能伤害 +10%', cost: 50, ingredients: [0, 2] },
  { name: '磐龙铠', desc: '受到的技能伤害降低 14%', cost: 50, ingredients: [1, 4] },
  { name: '踏风铃', desc: '移速 +5%，技能冷却缩短 5%', cost: 50, ingredients: [2, 3] },
]

// Upgrades count every purchased rank, including those embedded in completed
// items. Only unused copies are available for another recipe.
export function freeComponents(u: Unit, slot: number): number {
  let free = u.upgrades[slot] ?? 0
  for (const [i, recipe] of recipes.entries()) {
    if (u.crafted?.[i] && recipe.ingredients.includes(slot)) free--
  }
  return Math.max(0, free)
}

export function canCraft(u: Unit, idx: number): boolean {
  const recipe = recipes[idx]
  return teamHero(u) && Number.isInteger(idx) &&
    !!recipe && !u.crafted?.[idx] && u.gold >= recipe.cost &&
    recipe.ingredients.every(slot => freeComponents(u, slot) > 0)
}

export function craftItem(u: Unit, idx: number): boolean {
  if (!canCraft(u, idx)) return false
  u.gold -= recipes[idx].cost
  u.crafted ??= recipes.map(() => false)
  u.crafted[idx] = true
  return true
}

export function recommendedCraft(u: Unit): number {
  const order = u.hero === 3 || u.hero === 5 ? [2, 3, 1, 0]
    : u.hero === 1 || u.hero === 7 ? [0, 3, 1, 2] : [1, 2, 0, 3]
  return order.find(idx => canCraft(u, idx)) ?? -1
}
