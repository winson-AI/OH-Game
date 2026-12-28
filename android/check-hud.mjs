// Run during a portrait player match on the 720 × 1600, 280 dpi test AVD.
// adb -s SERIAL exec-out screencap | node android/check-hud.mjs
// The duplicate appears after WebView composition. A DOM count or a read
// of the game's canvas alone will miss it. No screenshot is saved.
import { readFileSync } from 'node:fs'

const frame = readFileSync(0)
const width = 720, height = 1600
const header = frame.length - width * height * 4
if (![12, 16].includes(header) || frame.readUInt32LE(0) !== width ||
    frame.readUInt32LE(4) !== height || ![1, 2].includes(frame.readUInt32LE(8))) {
  throw new Error('Expected an uncompressed 720 × 1600 RGBA or RGBX screencap')
}

// Compare signed edges so different terrain behind translucent buttons is
// harmless. Search vertical offsets instead of assuming a fixed tile height.
const intensity = i => (frame[i] + frame[i + 1] + frame[i + 2]) / 3
function edge(x, y) {
  const i = header + 4 * (y * width + x)
  return intensity(i + 4) - intensity(i - 4)
}

const controls = []
for (let y = 1280; y < 1558; y += 3) {
  for (let x = 339; x < 707; x += 4) {
    const d = edge(x, y)
    if (Math.abs(d) > 42) controls.push({ x, y, sign: Math.sign(d) })
  }
}
if (controls.length < 300) throw new Error('Too few edges. Check that the combat buttons are visible.')

let peak = 0, offset = 0
for (let dy = 864; dy <= 1280; dy++) {
  let matches = 0
  for (const { x, y, sign } of controls) {
    if (edge(x, y - dy) * sign > 36) matches++
  }
  if (matches > peak) {
    peak = matches
    offset = dy
  }
}
const fraction = peak / controls.length
console.log(`HUD edge match ${(100 * fraction).toFixed(1)}% at ${offset} px`)
// SwiftShader repeated about 70% of the edges. Clean frames matched under 10%.
if (fraction >= 0.35) throw new Error('Repeated combat controls in the upper part of the screen')

// On some frames the top tile disappears altogether. Require the two
// bright bars and the dark gap of the pause icon on this reference AVD.
let bars = 0
for (let y = 39; y <= 61; y++) {
  const row = header + y * width * 4
  if (intensity(row + 659 * 4) > 190 && intensity(row + 670 * 4) > 190 &&
      intensity(row + 665 * 4) < 100) bars++
}
if (bars < 15) throw new Error('Pause icon missing. Check the upper HUD, match state and display density.')
