// Shared palette ramps for the shadow, midtone, energy, light and core of each spell.
const palettes = [
  ['#041429', '#07516b', '#00ccbc', '#78fff0', '#eeffff'],
  ['#270a21', '#8c1722', '#ff510e', '#ffbf38', '#ffffca'],
  ['#081237', '#123c99', '#268cff', '#84e7ff', '#f0ffff'],
  ['#211020', '#803819', '#e69424', '#ffda66', '#fffcd8'],
  ['#12092e', '#4e1895', '#a54cfe', '#f19bff', '#fff0ff'],
  ['#011c25', '#096346', '#42df92', '#ffe074', '#ffffde'],
  ['#080f36', '#292e9a', '#787aff', '#ffe037', '#ffffdc'],
  ['#181234', '#752d62', '#ed5a9f', '#ffbdde', '#f2ffff'],
  ['#270919', '#9e1425', '#ff4622', '#ff9e37', '#fff8c7'],
  ['#071635', '#144d79', '#12bdb9', '#94fff1', '#edffed'],
] as const

let iconSerial = 0

const path = (d:string, fill:string, opacity = 1) =>
  `<path d="${d}" fill="${fill}" opacity="${opacity}"/>`
const group = (transform:string, content:string) => `<g transform="${transform}">${content}</g>`
const mirror = (half:string) => half + group('translate(80 0) scale(-1 1)', half)
const gradient = (id:string, ...colors:string[]) =>
  `<linearGradient id="${id}" x2="0" y2="1">${colors.map((stop, i) =>
    `<stop offset="${i / (colors.length - 1)}" stop-color="${stop}"/>`).join('')}</linearGradient>`

/** Inline artwork. Use instance-specific IDs so a tooltip and its button can coexist. */
export function skillIcon(hero:number, slot:number): string {
  const [dark, mid, energy, light, white] = palettes[hero] ?? palettes[0]
  const id = 'ability' + ++iconSerial
  const ref = (name:string) => `url(#${id}${name})`
  const edge = ref('edge'), fire = ref('fire'), deep = ref('deep')
  const halo = (x:number, y:number, r:number) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${ref('halo')}"/>`
  const star = (x:number, y:number, r:number) =>
    halo(x,y,r*1.6) + group(`translate(${x} ${y}) scale(${r/10})`,
      path('M0 -10 1 -1 8 0 1 1 0 10 -1 1 -8 0 -1 -1Z',white))
  const streaks = group('rotate(-36 40 40)',
    path('M-4 25 62 18 18 25 81 22 33 27 45 27 -4 34ZM8 60 55 51 49 53 90 48 90 57 48 59 56 57Z',energy,.55) +
    path('M12 20 77 14 37 19ZM1 65 74 55 32 63ZM20 72 69 61 48 68Z',light,.7))
  const sparks = path('M-4 54 21 41 13 48ZM5 64 32 51 13 63ZM13 71 28 61 25 67ZM56 27 75 11 64 24ZM68 41 82 29 75 38ZM26 28 28 3 31 10ZM15 27 8 12 15 21ZM63 63 71 65 62 61Z',light,.62)
  const ring = (x:number,y:number,s:number,angle:number) =>
    group(`translate(${x} ${y}) rotate(${angle}) scale(${s})`,
      path('M-32 3C-58 -14 12 -19 38 -5C10 -14 -35 -11 -32 3M-39 0C-21 13 31 9 36 -2L31 -1C41 -9 42 4 26 9L33 8C10 17 -34 14 -39 0',fire) +
      path('M-32 -5C-17 -15 19 -11 29 -9C12 -11 -17 -11 -32 -5M-38 2C-11 16 31 8 38 -1C37 10 -22 19 -38 2',white))
  const burst = (x:number,y:number) =>
    group(`translate(${x} ${y})`,
      path('M-40 -9 -16 -8 -29 -24 -12 -12 -17 -38 -4 -19 1 -48 7 -19 24 -32 15 -12 43 -28 24 -8 40 -11 11 4 0 16 -9 6Z',fire) +
      path('M-37 0 -11 -3 -19 -16 -7 -8 -12 -33 1 -10 11 -26 9 -8 29 -17 18 -4 42 0 6 3 0 9 -5 2Z',white))
  const arrow = (x:number,y:number,s:number,angle:number) =>
    group(`translate(${x} ${y}) rotate(${angle}) scale(${s})`,
      path('M0 0C-2 10 -19 23 -13 43L-9 35 -5 56 -3 50 0 76 5 40 8 48 11 24 15 33Q13 17 0 0',fire) +
      path('M0 0 -13 30 -5 25 -1 49 0 63 5 25 13 30Z',dark) +
      path('M0 1 -11 26 -3 21 0 59 3 21 11 26Z',light) +
      path('M0 1 -2 19 0 51 2 19 8 23Z',white))
  const rock = (x:number,y:number,s:number,angle:number) =>
    group(`translate(${x} ${y}) rotate(${angle}) scale(${s})`,
      path('M-6 -2 -3 -6 4 -5 7 1 3 6 -5 5Z',dark) +
      path('M-3 -6 4 -5 7 1 3 6 2 -2Z',energy) + path('M-6 -2 -3 -6 4 -5 2 -2Z',white))
  const blade = (x:number,y:number,s:number,angle:number) =>
    group(`translate(${x} ${y}) rotate(${angle}) scale(${s})`,
      path('M0 0 -6 17 -4 40 -14 36 -8 45 -3 46 0 65 3 46 8 45 14 36 4 40 6 17Z',mid) +
      path('M0 0 -5 17 -3 40 0 43 3 40 5 17Z',edge) +
      path('M0 0 0 39 3 31 4 17Z',white) +
      path('M-13 37 -7 44 -2 45 0 63 2 45 7 44 13 37 0 42Z',light) +
      path('M-11 38 0 42 11 38 0 47Z',white))
  const axe = (x:number,y:number,s:number,angle:number) =>
    group(`translate(${x} ${y}) rotate(${angle}) scale(${s})`,
      path('M-6 -9 0 -19 6 -9 5 43 0 50 -5 43Z',dark) +
      path('M0 -16 4 -6 2 45 0 49 -2 45 -4 -6Z',edge) +
      axeHalf() + group('scale(-1 1)',axeHalf()) +
      path('M0 -12 8 0 0 10 -8 0Z',dark) + path('M0 -9 5 0 0 7 -5 0Z',white))
  function axeHalf() {
    return path('M0 -8Q-17 -5 -22 -26Q-44 3 -21 22Q-17 3 0 9Z',dark) +
      path('M0 -5Q-19 -3 -22 -21Q-39 -1 -21 19Q-17 1 0 6Z',edge) +
      path('M-22 -21Q-29 -3 -21 19Q-39 1 -22 -21Z',white) +
      path('M-21 -10 -7 -1 -18 1 -21 8Z',mid)
  }

  function artwork(): string {
    if(slot===3) {
      // Passive emblems share a winged frame with a distinct central motif per hero.
      const mark=[
        'M22 36Q36 38 49 16Q53 30 37 39L61 29Q44 53 19 45L37 42ZM26 55Q46 46 56 45Q51 54 26 55',
        'M39 12Q56 32 49 38L57 30Q66 54 43 61Q54 45 37 36Q44 53 33 60Q12 50 28 27L30 40Q43 29 39 12',
        'M40 11 45 30 60 22 52 37 64 45 45 42 40 62 35 42 16 45 28 37 20 22 35 30Z',
        'M40 14 59 25 55 49 40 62 25 49 21 25 39 31 31 49 40 55 49 49 41 31 51 24Z',
        'M40 15 65 25 53 31 61 38 46 56 41 61 49 42 55 37 40 40 25 37 31 42 39 61 19 38 27 31 15 25Z',
        'M40 14Q56 31 40 50Q24 31 40 14M18 28Q34 32 40 54Q46 32 62 28Q58 53 40 58Q22 53 18 28',
        'M43 11 19 43 37 41 31 65 63 29 44 32 54 11Z',
        'M48 14A24 24 0 1 0 64 44Q26 53 48 14M53 21 55 28 63 30 55 32 53 39 51 32 43 30 51 28Z',
        'M40 10Q38 23 52 31L51 21Q67 41 46 58Q53 42 36 31Q25 46 36 58Q14 49 23 26L30 35Q31 18 40 10ZM40 40Q49 54 40 61Q31 54 40 40Z',
        'M40 10 61 27 53 48 43 51 40 62 37 51 27 48 19 27ZM40 17 26 29 32 43 40 46 48 43 54 29ZM40 20 46 34 40 44 34 34Z',
      ][hero]
      return sparks + halo(40,37,36) +
        mirror(path('M3 29Q15 49 38 62L40 73 19 59 29 61 9 46 19 50Z',edge)) +
        path(mark,edge) + star(40,36,9) + star(40,66,6)
    }
    switch (hero*3 + slot) {
      case 0: // 斩风
        return streaks + halo(39,37,36) +
          path('M-5 63Q16 32 36 25L25 35Q55 16 81 6Q59 16 61 31L58 28Q54 48 16 76L26 60 1 75 16 54Z',deep) +
          path('M58 -5Q78 20 20 53L32 41 0 61 23 56 14 65C53 52 83 28 58 -5Z',fire) +
          path('M-3 69Q50 51 57 33L35 45C63 23 65 14 58 -5Q85 26 40 55L50 51Q33 63 -3 69Z',edge) +
          path('M-5 70C60 49 74 19 58 -5Q84 27 37 56L41 52Q28 64 -5 70Z',white) +
          path('M1 52Q40 33 53 10Q49 25 1 52M26 74Q63 57 72 27Q70 53 26 74',light) +
          path('M29 60 55 28 52 37 72 15 55 42 60 42Z',white) +
          star(52,39,10) + sparks
      case 1: // 踏月
        return streaks + halo(34,32,34) +
          path('M49 10A29 29 0 1 0 67 47A24 24 0 0 1 49 10Z',edge) +
          path('M49 10C8 6 1 61 39 66C8 58 12 11 49 10M49 10A24 24 0 0 0 67 47Q26 58 49 10',white) +
          path('M-3 68 36 37 22 39 76 13 56 44 47 53 51 42 14 69 29 51Z',mid) +
          path('M-4 70 40 37 26 39 74 15 57 41 58 32 16 64 41 41Z',fire) +
          path('M7 62 49 33 40 34 74 15 63 32 64 26 33 49 45 38Z',white) +
          path('M0 49 35 30 21 40ZM14 73 57 42 43 57Z',light) +
          star(23,18,6) + star(58,29,8) + star(36,66,5)
      case 2: // 星罗
        return halo(40,42,42) + sparks + ring(40,43,.94,-15) +
          blade(13,56,.79,-157) + blade(66,56,.79,157) +
          path('M30 -3 36 41 26 32 40 74 54 32 44 41 50 -3Z',deep,.9) +
          blade(40,72,1.1,180) +
          ring(40,47,1.08,-15) + star(40,25,9) + star(40,69,9) + star(64,51,6)
      case 3: // 飞焰
        return streaks + sparks + halo(39,42,40) +
          arrow(26,5,.92,11) + arrow(76,50,.9,67) +
          arrow(64,12,1.19,43) + star(47,31,8)
      case 4: // 振翅
        return halo(40,36,40) + sparks + mirror(
          path('M40 67Q20 66 15 52L27 58Q6 45 5 29L17 38Q7 23 13 6C22 28 31 13 40 43Z',fire) +
          path('M37 39Q24 37 16 20Q20 32 28 40L21 37Q29 47 40 50ZM35 53Q23 51 11 39Q18 53 40 59Z',mid) +
          path('M37 39Q32 31 22 28L28 33 20 30 33 41ZM34 48Q16 39 10 26Q11 37 29 48ZM38 58Q23 54 17 47Q20 55 36 63Z',white) +
          path('M40 73 34 59 37 52 29 39 37 44 40 28Z',edge)) +
          star(40,43,8) + star(22,25,5) + star(58,25,5)
      case 5: // 流火
        return streaks + arrow(9,40,.76,-138) + arrow(46,70,.85,-139) +
          halo(23,55,34) + burst(19,58) +
          arrow(16,63,1.43,-139) + star(16,63,8)
      case 6: // 冰棱
        return streaks + halo(42,39,35) + sparks +
          path('M10 46 43 13 30 34ZM32 69 67 35 53 57Z',edge) +
          path('M4 69 25 39 70 10 45 55 9 77 21 56Z',deep) +
          path('M10 63 26 40 70 10 42 53 15 69 25 54Z',edge) +
          path('M26 40 70 10 25 54 9 63 25 47ZM25 54 42 53 15 69Z',light) +
          path('M11 61 26 40 70 10 33 41 25 54 70 10 36 53 25 54ZM42 53 70 10 48 49Z',white) +
          path('M31 42 70 10 27 50ZM15 69 42 53 32 59Z',energy) +
          star(43,29,8) + star(20,57,5)
      case 7: { // 霜花
        const petal = (angle:number,s:number) => group(`translate(40 55) rotate(${angle}) scale(${s})`,
          path('M0 2 -11 -21 0 -48 11 -21Z',mid) +
          path('M0 0 -10 -21 0 -48 10 -21Z',edge) +
          path('M0 -47 0 -21 -9 -21Z',white) +
          path('M0 -47 9 -21 0 -21Z',light) +
          path('M0 -21 9 -21 0 0Z',energy) +
          path('M0 0 -1 -22 0 -44 1 -22Z',white))
        return halo(40,39,43) + ring(40,53,.86,0) +
          petal(-39,.9) + petal(39,.9) + petal(0,1) +
          petal(-65,.78) + petal(65,.78) + petal(-29,.58) + petal(29,.58) +
          star(40,53,12) + star(40,14,6) + star(18,21,5) + star(62,21,5)
      }
      case 8: // 天倾
        return streaks + sparks + halo(31,43,42) +
          path('M13 62 19 31 45 3 41 15 75 -4 56 18 72 11 54 32 79 22 50 51 35 59Z',fire) +
          path('M14 58 29 28 54 10 40 30 72 7 52 33 63 29 39 53Z',white) +
          path('M16 59 17 40 34 28 48 35 47 49 31 60Z',mid) +
          path('M16 59 19 41 35 30 46 36 45 49 31 58Z',edge) +
          path('M19 41 35 30 32 41 16 59ZM32 41 46 36 45 49Z',white) +
          path('M16 59 32 41 39 49Z',energy) +
          path('M16 59 38 57 29 60 65 54 41 62 67 65 32 65 44 75 23 65 16 69 15 63 3 57 13 56 8 37Z',light) +
          star(17,59,14) + star(47,33,6)
      case 9: // 裂地
        return halo(40,39,40) +
          path('M-3 35 34 42 21 20 41 32 51 0 53 21 85 11 61 29 75 35 45 49 68 64 36 54 0 56Z',deep) +
          path('M5 81 32 44 4 35 39 38 26 27 41 32 50 9 47 29 79 13 51 38 66 41 36 52 50 60 31 59Z',fire) +
          path('M9 79 39 42 16 37 41 40 51 20 46 34 76 16 46 41 57 42 32 51 40 57 30 56Z',white) +
          path('M11 59 27 48 0 47 19 46ZM45 54 67 50 59 55 79 66 61 60ZM29 25 12 11 15 24 27 35 20 23Z',light) +
          rock(28,28,1.1,-27) + rock(55,57,1.3,8) + rock(65,31,.7,40) +
          rock(11,50,.6,10) + rock(36,15,.55,-4) + star(43,40,11)
      case 10: // 金垒
        return halo(40,38,42) + sparks + ring(40,51,1,-17) +
          mirror(
            path('M40 6Q28 18 12 18L15 45Q20 61 40 73Z',edge) +
            path('M40 11Q30 20 17 21L20 45Q23 56 40 68Z',dark) +
            path('M40 14Q32 21 20 24L23 44Q26 54 40 64Z',deep) +
            path('M40 6Q30 18 12 18L17 21Q27 21 40 11ZM15 45Q20 61 40 73L40 68Q19 55 15 45Z',white)) +
          path('M40 14Q48 21 60 24L57 44Q54 54 40 64Z',dark,.4) +
          path('M35 26H45V35H54V45H45V54H35V45H26V35H35Z',white) +
          star(20,20,9) + star(57,53,7)
      case 11: // 撼山
        return halo(40,45,38) + burst(38,58) +
          group('rotate(24 40 40)',
            path('M14 35 22 19 48 -8 78 -8 64 43 56 56 44 56 40 53 25 53 21 49 14 47Z',mid) +
            path('M20 29 26 19 50 -6 72 -8 62 32 50 35 38 28Z',deep) +
            path('M16 26 56 -4 37 20 49 15 44 24 24 21ZM58 28 76 -6 64 32Z',edge) +
            [0,1,2,3].map(i=>group(`translate(${15+i*10} ${[30,27,28,31][i]})`,
              path('M0 2 4 -2 11 -1 10 20 6 24 -1 22Z',dark) +
              path('M0 3 4 0 10 1 9 19 6 22 0 20Z',fire) +
              path('M0 13 3 17 8 15 6 21 0 20Z',white))).join('') +
            path('M53 33 58 28 65 30 65 42 57 50 49 46Z',edge)) +
          rock(14,48,.9,31) + rock(64,54,.7,16) + rock(53,68,.75,28) +
          ring(40,56,1,0) + star(34,56,9)
      case 12: // 飞刃
        return streaks + sparks + halo(40,40,38) +
          path('M-4 50Q29 0 65 20Q31 15 3 72L13 45ZM16 78Q70 56 64 20Q76 52 38 69L47 59Z',fire) +
          group('rotate(45 40 40)',
            path('M40 2Q41 20 54 35L44 48 57 40 49 57 43 54 45 68 40 79 35 68 37 54 31 57 23 40 36 48 26 35Z',dark) +
            path('M40 2Q42 19 52 35L40 51 28 35Q38 19 40 2Z',edge) +
            path('M40 2 40 45 32 34Z',white) +
            path('M40 15 48 35 40 43Z',mid) +
            path('M40 50 55 42 49 55 42 52 43 68 40 76 37 68 38 52 31 55 25 42Z',light) +
            path('M40 45 45 50 40 57 35 50Z',white)) +
          star(44,24,8) + star(32,48,6)
      case 13: // 影遁
        return streaks + halo(44,37,40) +
          path('M1 40 25 22 21 21 53 7 65 20 72 41 61 58 68 59 39 78 13 68 29 56 -2 60 24 42Z',fire) +
          path('M1 40 53 7 37 25 63 20 44 30 72 41 62 39 61 55 39 73 13 68 41 51 3 58 33 40Z',mid) +
          path('M8 45 54 25 70 41 62 40 57 56 43 66 29 53 0 57 38 37Z',dark) +
          path('M54 24 16 41 28 32 0 44 36 25 32 30 62 18ZM43 65 68 48 58 62 25 77Z',edge) +
          path('M30 39 50 45 45 49 39 47ZM54 45 63 39 58 47 54 49Z',light) +
          path('M28 39 50 45 44 46ZM54 45 64 38 57 46Z',white) +
          path('M0 63 41 50 15 63ZM-2 28 40 15 11 29Z',light) +
          star(44,45,6)
      case 14: { // 断魂
        const sickle = path('M76 40Q65 0 26 12L29 7Q-5 25 12 63L40 44 24 48 29 42Q22 15 53 23L40 16Q60 14 76 40',fire) +
          path('M76 40Q56 4 30 19Q16 28 22 52L13 58Q4 31 29 15Q55 1 76 40Z',white) +
          path('M8 60 14 43 17 53 32 47 17 61Z',light)
        return '<circle cx="40" cy="40" r="26" fill="'+dark+'"/>' +
          sickle + group('rotate(180 40 40)',sickle) +
          path('M18 20 40 35 62 20 45 40 59 61 40 45 18 60 35 40Z',light) +
          path('M40 26 47 40 40 54 33 40Z',white) +
          star(40,40,12) + star(17,28,7) + star(64,51,7)
      }
      case 15: { // 沐歌 · 竹叶
        const leaf = (x:number,y:number,angle:number,s:number) =>
          group(`translate(${x} ${y}) rotate(${angle}) scale(${s})`,
            path('M0 0C-21 17 -14 34 -1 51Q14 44 0 0',mid) +
            path('M0 0Q-21 26 -2 48Q-9 23 0 0',edge) +
            path('M0 0Q-8 24 -2 48Q13 38 0 0',fire) +
            path('M0 0Q-8 23 -1 49L1 54Q-3 25 0 0',white))
        return streaks + halo(40,39,38) +
          path('M0 74Q13 47 53 25Q20 50 16 71L15 63ZM19 75Q47 48 79 39Q49 57 19 75Z',light) +
          leaf(30,6,24,.75) + leaf(74,46,69,.76) + leaf(66,12,42,1.21) +
          star(42,40,9) + star(14,36,5) + star(57,55,5)
      }
      case 16: // 沐歌 · 恢复
        return halo(40,31,36) + ring(40,56,.91,0) +
          mirror(
            path('M39 62Q10 64 6 37Q31 39 39 62M39 53Q16 44 20 22Q32 25 39 41Z',edge) +
            path('M38 59Q20 58 10 41Q25 54 38 54ZM39 49Q27 41 23 28Q28 37 39 44Z',mid) +
            path('M38 62Q15 66 9 58Q17 59 24 56Z',light) +
            path('M40 65Q21 56 40 35Z',fire)) +
          path('M34 11H46V21H55V32H46V42H34V32H25V21H34Z',mid) +
          path('M36 13H44V23H53V30H44V40H36V30H27V23H36Z',white) +
          star(40,54,10) + star(20,32,5) + star(60,32,5)
      case 17: // 沐歌 · 守护
        return halo(40,40,41) +
          mirror(
            path('M40 5Q6 12 6 33Q7 55 40 76Q15 55 12 33Q11 15 40 5Z',edge) +
            path('M40 9Q11 17 18 39Q18 18 40 9Z',light)) +
          ring(40,46,1,-17) +
          group('rotate(13 40 40)',
            path('M40 9Q31 11 34 19Q20 22 19 42L11 53Q40 70 69 53L61 42Q60 22 46 19Q49 11 40 9Z',dark) +
            path('M40 11Q30 15 40 23Q50 15 40 11M16 52Q40 63 64 52C53 46 62 21 40 20C18 21 27 46 16 52',edge) +
            path('M21 43Q40 50 59 43L62 49Q40 57 18 49ZM31 25Q21 39 31 40L37 22Z',mid) +
            path('M18 49Q40 56 62 49L65 53Q40 62 15 53ZM33 61Q40 74 47 61Z',light) +
            path('M40 28 46 37 40 50 34 37Z',white)) +
          star(29,29,9) + star(60,48,7)
      case 18: // 雷朔 · 闪电
        return streaks + sparks + halo(46,38,35) +
          path('M11 44 24 24 27 29 53 4 30 35 25 31ZM29 79 51 52 58 55 74 22 56 48 52 44Z',white) +
          path('M14 80 34 46 12 49 41 10 73 4 46 32 67 26Z',dark) +
          path('M14 80 38 43 18 46 43 12 69 6 41 35 62 30Z',light) +
          path('M18 74 43 39 24 43 50 11 60 9 37 37 54 34Z',white) +
          star(39,39,11)
      case 19: // 雷朔 · 突进
        return streaks + halo(40,40,37) +
          path('M1 45 17 29 22 33 52 7 23 39 18 35ZM22 73 43 48 50 51 65 29 73 38 66 36 51 57 45 54Z',light) +
          group('rotate(44 40 40)',
            path('M40 -1 53 28 44 36 55 29 52 42 44 45 43 83 37 83 36 45 28 42 25 29 36 36 27 28Z',dark) +
            path('M40 0 51 28 40 37 29 28Z',edge) +
            path('M40 0 40 34 32 27Z',white) +
            path('M40 9 46 27 40 32Z',mid) +
            path('M40 38 53 32 50 40 42 44 41 84 38 84 38 44 30 40 27 32Z',light) +
            path('M40 33 45 39 40 48 35 39Z',white)) +
          star(41,39,9) + star(58,22,6)
      case 20: // 雷朔 · 雷暴
        return halo(40,37,43) + ring(40,18,.88,-5) + mirror(
          path('M10 20 24 32 19 37 32 55 11 37 17 32Z',white) +
          path('M14 8 36 31 26 30 34 48 19 25 28 26Z',energy)) +
          path('M39 4 56 8 41 30 54 27 35 60 39 36 29 39Z',mid) +
          path('M41 4 53 7 38 33 50 30 35 60 42 34 32 38Z',light) +
          path('M43 3 49 6 36 34 46 32 36 58 42 35 34 37Z',white) +
          group('translate(9 22) scale(.8 .67)',burst(38,58)) +
          ring(40,57,.98,0) + star(39,58,13) + star(37,30,6)
      case 21: // 弦月 · 飞轮
        return streaks + sparks + halo(42,36,40) +
          path('M10 27C50 -18 98 31 49 71Q71 26 10 27Z',mid) +
          path('M9 29C51 -17 95 32 48 71C66 38 46 13 9 29Z',edge) +
          path('M9 29C51 -17 95 32 48 71C87 32 53 -6 9 29Z',white) +
          path('M0 77 39 27 51 30 54 43ZM1 60 38 22 29 37ZM28 76 58 42 45 63Z',deep) +
          path('M0 77 42 29 73 7 53 35 48 33Z',white) +
          path('M48 17 59 28 48 40 36 28Z',mid) +
          path('M48 21 55 28 48 36 41 28Z',light) +
          star(48,28,7) + star(59,57,6)
      case 22: // 弦月 · 后跃
        return halo(39,36,40) +
          path('M11 65Q36 84 64 54Q44 64 28 55ZM19 31Q28 2 60 9Q45 11 39 22Z',edge) +
          group('rotate(-17 40 40)',
            path('M8 39 44 16 34 34 65 19 54 35 83 32 51 46 63 61 34 47 45 66Z',mid) +
            path('M5 39 43 16 24 39 43 63ZM30 39 64 19 49 35 84 33 46 43 62 60Z',edge) +
            path('M5 39 43 16 20 39 43 63ZM30 39 64 19 42 39 62 60Z',white) +
            path('M48 29 81 18 59 29ZM51 46 80 44 61 51Z',light)) +
          star(22,45,9) + star(57,58,5)
      case 23: // 弦月 · 月落
        return halo(39,33,42) +
          path('M5 53 29 -2 27 29 45 -5 48 15 77 -10 54 49 69 32 53 59Z',fire) +
          path('M19 46 35 -5 34 21 53 -5 47 20 70 0 50 47Z',white) +
          '<circle cx="39" cy="35" r="22" fill="'+mid+'"/>' +
          '<circle cx="39" cy="35" r="20" fill="'+deep+'"/>' +
          path('M48 17A20 20 0 1 0 58 41Q29 55 48 17Z',white) +
          path('M0 46 25 56 17 42 34 55 40 37 44 56 62 43 55 56 80 45 57 61 67 69 44 64 37 77 33 64 10 71 22 60Z',light) +
          ring(40,57,.98,1) + star(39,58,14) + star(50,29,9)
      case 24: // 焰钧 · 裂火
        return streaks + halo(43,33,39) +
          path('M0 71 15 35 17 42 41 9 56 31 72 40 38 71 44 58 14 80 23 50Z',fire) +
          path('M2 56 30 19 9 57 24 43 2 72ZM19 78 63 37 46 61 52 59Z',light) +
          axe(46,32,1.04,42) + star(45,32,9) + star(27,22,5)
      case 25: // 焰钧 · 破阵
        return halo(39,49,41) + sparks +
          path('M1 34 28 56 14 18 48 42 68 7 58 45 78 27 57 58 71 73 37 61 19 76 25 57Z',fire) +
          axe(37,35,1.01,-144) + burst(35,56) +
          path('M0 64 27 55 34 61 35 51 57 69 41 62 32 79 31 63 26 60Z',mid) +
          rock(15,44,.83,-25) + rock(52,59,.85,15) + rock(59,43,.6,3) +
          star(36,55,11)
      case 26: { // 焰钧 · 焚轮
        const flame = path('M4 52Q-4 10 44 5L33 11Q60 4 77 37Q52 14 29 27L35 21Q15 23 4 52',fire) +
          path('M8 33Q19 8 49 12Q35 17 32 20L35 16Q16 20 8 33M45 9Q63 8 77 30Q56 13 45 15',white)
        return halo(40,40,40) + axe(40,35,.77,59) +
          flame + group('rotate(180 40 40)',flame) + ring(40,40,.91,-25) +
          star(40,36,8) + star(20,59,7)
      }
      case 27: // 澜灯 · 流萤
        return streaks + halo(53,25,34) +
          path('M0 65Q19 14 65 13Q71 46 37 64L44 50Q18 52 13 75L18 52Z',deep) +
          path('M1 65Q17 25 52 31L38 26Q73 6 64 35Q61 51 29 52L41 44Q16 47 1 65',edge) +
          path('M6 68Q16 41 51 37Q33 24 70 11Q56 21 62 29Q65 46 33 48L45 41Q13 46 6 68',white) +
          path('M9 41Q22 12 50 10Q29 15 9 41M24 74Q62 58 70 34Q67 63 24 74',light) +
          star(53,30,12) + star(19,25,6) + star(52,60,6)
      case 28: // 澜灯 · 引潮
        return halo(40,40,37) + mirror(
          path('M40 6Q9 12 7 36Q11 28 19 27Q-1 49 40 74Q17 62 24 41Q28 22 40 6',fire) +
          path('M40 6Q16 15 9 35Q8 14 40 6M16 40Q14 60 40 74Q10 66 16 40',white) +
          path('M40 8 34 17 19 24 24 29 26 49 21 54 38 59 40 68Z',dark) +
          path('M40 12 36 19 22 24 27 29 28 48 25 53 39 56 40 64Z',edge) +
          path('M40 25 25 25 30 29 31 47 28 51 40 51Z',mid) +
          path('M40 27 32 42 40 49Z',white)) +
          ring(40,46,.93,-13) + star(40,39,10) + star(24,24,6)
      case 29: // 澜灯 · 沧海
        return halo(44,34,36) +
          path('M-3 58Q5 12 40 10Q62 6 72 32Q61 25 55 33Q44 27 36 38Q32 60 74 40L57 56 87 39 60 76 23 77Z',fire) +
          path('M0 54Q12 13 35 18Q59 6 72 32Q60 23 55 33Q44 19 34 35Q30 50 56 51Q13 56 28 31L15 45 19 32Z',white) +
          path('M1 62Q14 26 37 24Q8 42 35 59Q54 70 77 44Q74 63 41 74Q12 77 1 62Z',deep) +
          path('M-3 51Q25 70 46 56L33 63Q62 61 78 41Q70 60 58 62L70 61Q42 83 11 64L20 65Z',edge) +
          path('M18 51Q31 68 61 51Q33 74 18 51M26 72Q61 72 74 53Q63 75 26 72',white) +
          star(49,19,8) + star(28,54,8) + star(59,59,5)
      default: return ''
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="100%" height="100%" aria-hidden="true">
    <defs>
      <clipPath id="${id}clip"><circle cx="40" cy="40" r="40"/></clipPath>
      <radialGradient id="${id}sky">
        <stop stop-color="${energy}"/><stop offset=".54" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/>
      </radialGradient>
      <radialGradient id="${id}halo">
        <stop stop-color="${white}"/><stop offset=".38" stop-color="${light}" stop-opacity=".7"/>
        <stop offset="1" stop-color="${energy}" stop-opacity="0"/>
      </radialGradient>
      ${gradient(id+'edge', white, light, energy)}
      ${gradient(id+'fire', light, energy, mid)}
      ${gradient(id+'deep', energy, mid, dark)}
    </defs>
    <g clip-path="${ref('clip')}">
      <circle cx="40" cy="40" r="40" fill="${ref('sky')}"/>
      ${artwork()}
    </g>
  </svg>`
}
