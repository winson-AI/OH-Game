import test from 'node:test'
import assert from 'node:assert/strict'
import { sceneScale } from '../src/game/arena.ts'

test('10v10 caps the battlefield resolution equally in landscape and portrait', () => {
  for (const [w, h] of [[900, 400], [400, 900]]) {
    assert.equal(sceneScale(w, h, 1, 10), 1)
    assert.equal(sceneScale(w, h, 1.25, 10), 1.25)
    assert.equal(sceneScale(w, h, 3, 10), 1.5)
    for (const size of [1, 3, 5] as const) assert.equal(sceneScale(w, h, 3, size), 2)
  }
})

test('large PC windows respect the pixel budget, including at native 4K', () => {
  const width = 3840, height = 2160
  for (const size of [10, 5] as const) {
    const scale = sceneScale(width, height, 2, size)
    const pixels = width * height * scale ** 2
    assert.ok(Math.abs(pixels - (size === 10 ? 4.5e6 : 9e6)) < 1)
  }
})
