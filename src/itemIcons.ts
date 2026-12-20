// One colour ramp per shop slot. All silhouettes also fit a round inventory crop.
const colours = [
  ['#280f21', '#b43726', '#ff6d2e', '#ffef99'],
  ['#08242d', '#0b785d', '#29db93', '#c4ffd8'],
  ['#0b1532', '#1e5eac', '#45bdec', '#defaff'],
  ['#1a113b', '#653da6', '#be90ff', '#fff1ff'],
  ['#07192c', '#234568', '#51a6c6', '#cdf8ff'],
  ['#300f33', '#a81551', '#ff4479', '#ffdce3'],
  ['#210a21', '#9c1032', '#ff5037', '#fff3b8'],
  ['#131331', '#583490', '#ba6aff', '#fff0ff'],
  ['#071723', '#11626b', '#21cbad', '#d7ffe3'],
  ['#091839', '#225aa3', '#57c3ff', '#edfcff'],
]

let serial = 0
const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`
const mirror = (p: string) => p + `<g transform="translate(80 0) scale(-1 1)">${p}</g>`

export function itemIcon(slot: number) {
  if (!colours[slot]) return ''
  const [shadow, mid, bright, light] = colours[slot]
  const id = 'gear' + ++serial
  const ref = (name: string) => `url(#${id}${name})`
  const body = ref('body'), gold = ref('gold'), flare = ref('flare')
  const gem = (x: number, y: number, scale = 1) =>
    `<g transform="translate(${x} ${y}) scale(${scale})">` +
    path('M0 -12 9 0 0 12 -9 0Z', gold) +
    path('M0 -9 6 0 0 9 -6 0Z', mid) +
    path('M0 -9 6 0 0 3 -6 0Z', bright) +
    path('M0 -9 0 3 -6 0Z', light) + '</g>'
  const star = (x: number, y: number, scale = 1) =>
    `<g transform="translate(${x} ${y}) scale(${scale})">` +
    '<circle r="17" fill="' + flare + '"/>' +
    path('M0 -11 1 -1 10 0 1 1 0 11 -1 1 -10 0 -1 -1Z', '#fff') + '</g>'

  function equipment() {
    switch (slot) {
      case 0: // 锻星刃
        return path('M2 59Q21 26 59 13L38 28 52 28 28 48 62 36 18 75 26 48Z', mid) +
          path('M1 55Q36 17 65 11Q39 22 1 55M15 75Q42 59 69 21Q52 61 15 75', bright) +
          '<g transform="rotate(43 40 40)">' +
          path('M40 -6 52 19 47 47 61 39 55 56 46 59 46 75 40 84 34 75 34 59 25 56 19 39 33 47 28 19Z', shadow) +
          path('M40 -4 50 20 45 52 35 52 30 20Z', body) +
          path('M40 -4 40 46 30 20Z', light) +
          path('M40 8 45 24 40 43 36 24Z', mid) +
          path('M40 9 41 25 40 40 37 25Z', '#fff6d8') +
          mirror(path('M40 52 22 43 27 54 36 57 37 74 40 78Z', gold) +
            path('M40 55 31 50 34 54 40 57 40 73 38 73 38 60Z', mid)) +
          gem(40, 52, .84) + '</g>' + star(54, 19) + star(20, 47, .6)
      case 1: // 青玉甲
        return mirror(
          path('M40 20 26 9 9 19 4 37 16 35 21 50 18 61 40 72Z', shadow) +
          path('M40 24 26 13 12 21 7 34 21 29 24 49 20 59 40 69Z', gold) +
          path('M40 26 26 16 13 22 10 31 25 25 22 32 27 48 23 58 40 65Z', body) +
          path('M40 28 28 19 34 33 20 27 25 39 40 45ZM40 52 26 44 24 47 40 57Z', shadow) +
          path('M40 36 21 27 27 36 40 44ZM40 49 25 41 25 45 40 54Z', gold) +
          path('M17 24 26 16 13 22 10 31ZM30 53 25 57 40 64Z', light)) +
          gem(40, 39, 1.25) + star(23, 17) + star(50, 54, .54)
      case 2: // 流光符
        return path('M8 38Q5 7 62 17Q13 15 8 38M68 24Q85 53 29 65Q79 47 68 24', light) +
          '<g transform="rotate(19 40 40)">' +
          path('M40 46Q20 61 26 73L32 67 34 78 45 58 52 74 56 56Z', bright) +
          path('M40 6 60 19 56 52 40 64 24 52 20 19Z', shadow) +
          path('M40 9 58 20 54 51 40 61 26 51 22 20Z', gold) +
          path('M40 14 54 22 51 49 40 56 29 49 26 22Z', mid) +
          path('M40 17 52 23 40 25 28 23ZM30 31 39 26 42 31 49 27 41 41 42 35 32 41 37 31Z', light) +
          path('M39 38 46 35 41 44 46 42 40 53 39 46 34 48Z', gold) +
          gem(40, 11, .55) + '</g>' +
          path('M5 44Q8 62 42 46L35 52Q62 47 74 35Q62 53 31 57L38 52Q5 64 5 44', light) +
          star(30, 53) + star(56, 23, .74)
      case 3: // 逐云履
        return path('M5 56 28 43 36 21 31 13 64 10 60 19 73 13 58 40 59 61 45 64 42 58 30 66 9 66Z', shadow) +
          path('M7 57 30 44 39 19 61 15 52 42 56 58 46 61 42 54 27 63 11 63Z', body) +
          path('M35 22 31 13 64 10 57 20 39 24 34 37 46 35 30 45 24 46 29 38 31 39Z', gold) +
          path('M9 56Q28 56 37 47L45 52 28 61 10 62Z', light) +
          path('M11 62 30 61 43 52 56 50 56 58 46 61 43 56 29 65 12 65Z', gold) +
          path('M39 46 49 29 75 14 66 30 55 34 69 31 56 44 45 44Z', mid) +
          path('M40 44 49 31 74 15 64 29 49 35 65 32 56 41Z', light) +
          gem(40, 44, .85) + star(45, 15, .7) + star(28, 56, .75)
      case 4: // 玄鳞盾
        return mirror(
          path('M40 6Q27 16 10 16Q10 57 40 74Z', gold) +
          path('M40 12Q27 20 15 20Q16 52 40 68Z', shadow) +
          path('M40 16 19 23 22 39 40 61Z', body) +
          path('M40 29 17 20 20 30 40 40ZM40 44 21 32 24 43 40 55ZM40 58 26 46 32 57 40 65Z', shadow) +
          path('M40 29 17 20 21 27 40 36ZM40 44 21 32 26 41 40 51Z', gold) +
          path('M40 6Q27 16 10 16L15 20Q27 18 40 6', light)) +
          gem(40, 36, 1.45) + star(22, 15, .85) + star(47, 39, .6)
      case 5: // 饮霞佩
        return mirror(
          path('M40 26 8 10 30 29 13 22 22 38Q11 62 40 73Z', shadow) +
          path('M40 25 9 11 31 28 16 25 24 38Q15 59 40 70Z', gold) +
          path('M40 24C15 50 26 65 40 65Z', body) +
          path('M40 31 29 49 35 61 40 64Z', mid) +
          path('M40 31 29 49 40 53Z', bright)) +
          path('M40 29 29 49 35 52Z', light) + gem(40, 21, 1.03) +
          path('M9 29Q6 61 34 68Q-2 59 9 29M71 31Q72 47 57 60Q79 49 71 31', bright) +
          star(32, 46) + star(46, 14, .61)
      case 6: // 血曜镰
        return path('M4 46Q23 -8 64 17L58 6 75 30 57 31Q91 59 52 74Q63 56 35 53Q67 57 46 33L25 70 17 68 36 26Z', shadow) +
          path('M7 46Q19 7 48 11L61 20 57 9 72 28 47 28 25 71 19 68 38 27Z', gold) +
          path('M7 46Q25 1 54 19Q26 12 7 46M48 26Q84 42 52 73Q64 57 40 53Q68 57 48 26', body) +
          path('M7 46Q19 19 48 20L54 27Q30 22 7 46M47 26Q91 39 52 73Q72 45 47 26', light) +
          path('M28 65 38 36 42 34Z', mid) +
          gem(45, 25, 1.16) + star(51, 21) + star(62, 58, .68)
      case 7: // 浮光冠
        return mirror(
          path('M40 8 26 32 7 18 16 59 40 69Z', shadow) +
          path('M40 11 27 36 10 22 21 56 40 66Z', gold) +
          path('M40 20 29 41 16 31 23 52 40 61Z', body) +
          path('M40 60 17 51 29 51 18 38 40 48Z', mid) +
          path('M40 62 15 48 17 57 40 67ZM40 23 32 45 40 49Z', light) +
          gem(16, 28, .54)) +
          gem(40, 39, 1.65) + star(36, 30) + star(58, 54, .7)
      case 8: // 磐龙铠
        return mirror(
          path('M40 23 26 11 20 17 5 18 7 38 20 35 15 55 40 73Z', shadow) +
          path('M40 27 25 13 20 19 8 20 10 35 22 33 18 53 40 69Z', gold) +
          path('M40 32 26 20 24 37 21 50 40 64Z', body) +
          path('M40 52 23 37 29 48 18 44 26 55Z', mid) +
          path('M10 16 19 14 33 29 31 41 17 34 13 40 13 29 22 29Z', gold) +
          path('M12 21 27 33 21 32 12 34ZM40 62 27 52 23 52 30 60Z', light) +
          path('M15 20 27 27 23 28Z', shadow)) +
          gem(40, 40, 1.36) + star(30, 26, .89) + star(56, 49, .6)
      case 9: // 踏风铃
        return path('M4 48Q18 10 72 15Q31 15 4 48M74 35Q65 72 13 61Q61 65 74 35', light) +
          '<g transform="rotate(24 40 40)">' +
          mirror(path('M40 13Q21 14 22 41L12 54Q15 59 40 62Z', shadow) +
            path('M40 16Q25 16 25 41L15 53 40 60Z', gold) +
            path('M40 21Q28 21 28 41L22 50 40 54Z', body) +
            path('M40 54 23 48 31 46 25 36 40 45Z', mid)) +
          path('M31 60Q40 74 49 60Z', gold) + gem(40, 15, .83) + gem(40, 38, 1.1) + '</g>' +
          path('M2 30Q12 54 70 35Q30 56 6 41Z', bright) +
          path('M3 33Q20 51 76 32Q37 54 3 37Z', light) + star(26, 44) + star(58, 21, .6)
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="100%" height="100%" aria-hidden="true">
    <defs>
      <radialGradient id="${id}sky">
        <stop stop-color="${bright}"/><stop offset=".5" stop-color="${mid}"/><stop offset="1" stop-color="${shadow}"/>
      </radialGradient>
      <radialGradient id="${id}flare">
        <stop stop-color="#fff"/><stop offset="1" stop-color="${bright}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="${id}body" x2=".3" y2="1">
        <stop stop-color="${light}"/><stop offset=".53" stop-color="${bright}"/><stop offset="1" stop-color="${mid}"/>
      </linearGradient>
      <linearGradient id="${id}gold" x2=".3" y2="1">
        <stop stop-color="#fff9cb"/><stop offset=".4" stop-color="#ffc768"/>
        <stop offset=".72" stop-color="#b15e28"/><stop offset="1" stop-color="#ffec9c"/>
      </linearGradient>
    </defs>
    <rect width="80" height="80" fill="${ref('sky')}"/>
    <path d="M-2 54 13 11 12 33 25 -4 20 36ZM70 18 81 3 67 53 75 45 55 74Z" fill="${bright}" opacity=".36"/>
    ${equipment()}
  </svg>`
}
