import type { Role } from './map.ts'

export const summoners = [
  {name:'闪跃',cd:32,range:210,desc:'朝瞄准方向瞬移最多 210 距离，落点避开障碍。'},
  {name:'回春',cd:38,range:270,desc:'为自身和周围 270 范围内的友方英雄回复 20% 最大生命。'},
  {name:'伏魔',cd:18,range:330,desc:'对 330 范围内的可见野怪造成 500 + 英雄等级 × 50 伤害。'},
  {name:'净心',cd:34,range:0,desc:'解除自身眩晕、减速，获得 15% 最大生命的护盾，持续 3 秒。受控时可用。'},
] as const

export function recommendedSummoner(role:Role) {
  return {top:3,mid:0,bot:0,jungle:2,support:1}[role]
}
