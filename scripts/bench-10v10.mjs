// node --experimental-strip-types scripts/bench-10v10.mjs
// Single-threaded simulation. Each batch is one 60 Hz observer frame at 4×.
import assert from 'node:assert/strict'
import { Arena } from '../src/game/arena.ts'
import { Game } from '../src/game/engine.ts'
import { width } from '../src/game/map.ts'
import { defaultPlan } from '../src/game/plans.ts'

function match() {
  const plan = defaultPlan(0, 'top', 10)
  for (const side of plan) {
    side.difficulty = 'hard'
    side.tactic = 'group'
  }
  return new Game(0, 3, 'team', 'top', { size: 10, spectator: true, plan })
}

function batch(game) {
  for (let i = 0; i < 4; i++) game.tick(1 / 60)
}

const warmup = match()
for (let i = 0; i < 450; i++) batch(warmup)
const totals = [], batches = []
let result
for (let trial = 0; trial < 3; trial++) {
  const game = match()
  let totalMs = 0
  while (game.time < 480 && game.winner === null) {
    const start = performance.now()
    batch(game)
    const elapsed = performance.now() - start
    batches.push(elapsed)
    totalMs += elapsed
  }
  assert.notEqual(game.winner, null, 'match did not finish within 480 s')
  totals.push(totalMs)
  const outcome = {
    seconds: Number(game.time.toFixed(3)), winner: game.winner, kills: game.scores,
    towers: [0, 1].map(team => game.units.filter(u => u.team === team && u.kind === 'tower' && u.hp > 0).length)
  }
  result ??= outcome
  assert.deepEqual(outcome, result, 'different outcomes across trials')
}

totals.sort((a,b) => a-b)
batches.sort((a,b) => a-b)
console.log(JSON.stringify({
  node: process.version,
  ...result,
  medianMatchMs: Math.round(totals[1]),
  p95FourStepsMs: Number(batches[Math.ceil(batches.length * .95) - 1].toFixed(3)),
  syntheticFrame: countCommands()
}, null, 2))

// A repeatable workload, not a GPU timing or FPS measurement. The mock
// counts Canvas 2D method calls, including offscreen layers. Use fixed text
// widths so the label layout does not depend on installed system fonts.
function countCommands() {
  let commands = 0
  function context() {
    const alpha = []
    return new Proxy({globalAlpha: 1}, {
      get(target, key) {
        return target[key] ??= () => {
          commands++
          if (key === 'save') alpha.push(target.globalAlpha)
          if (key === 'restore') target.globalAlpha = alpha.pop()
          if (key.startsWith('create')) return {addColorStop() {}}
          if (key === 'measureText') return {width: 30}
        }
      }
    })
  }
  globalThis.Path2D = class {}
  globalThis.document = {createElement: () => ({getContext: context})}
  globalThis.window = {devicePixelRatio: 2}
  const canvas = {clientWidth: 900, clientHeight: 400, getContext: context}
  const arena = new Arena(canvas)
  const game = match()
  for (let i = 0; i < 60; i++) batch(game)
  arena.observe({x: width/2, y: 1600})
  arena.draw(game)
  const heroes = game.units.filter(u => u.kind === 'hero')
  assert.equal(heroes.length, 20)
  for (const [i, hero] of heroes.entries()) {
    hero.x = width/2 + (i%5 - 2)*94
    hero.y = 1600 + (Math.floor(i/5) - 1.5)*125
  }
  arena.draw(game) // warm caches
  commands = 0
  arena.draw(game)
  return { pixels: canvas.width * canvas.height, canvasCalls: commands }
}
