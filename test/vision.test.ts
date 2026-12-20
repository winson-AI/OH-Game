import test from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/game/engine.ts'
import { brushes, width } from '../src/game/map.ts'
import { brushAt, canSeePoint, sightRadius, visibleTo } from '../src/game/vision.ts'

test('mirrored brush boundaries agree with the drawn ellipses', () => {
  assert.equal(brushes.length, 14)
  for (const b of brushes) {
    assert.equal(brushAt({x:b.x+b.rx,y:b.y}), b)
    assert.equal(brushAt({x:b.x+b.rx,y:b.y+1}), undefined)
    assert.equal(brushAt({x:width-b.x,y:b.y})?.ry, b.ry)
  }
})

test('living allies share sight, but only heroes in the same patch or structures in range detect cover', () => {
  const g = new Game(1, 0, 'team')
  for(const team of [0,1] as const) {
    const friends=g.units.filter(u=>u.team===team)
    const target=team===0?g.enemy:g.player
    const minion=friends.find(u=>u.kind==='minion')!
    const hero=friends.find(u=>u.kind==='hero')!
    const tower=friends.find(u=>u.kind==='tower')!
    const b=brushes[0]
    target.x=minion.x=b.x
    target.y=minion.y=b.y
    assert.equal(canSeePoint([minion],target,team),true)
    assert.equal(visibleTo([minion],target,team),false)
    target.y+=b.ry+1
    assert.equal(visibleTo([minion],target,team),true)
    minion.hp=0
    assert.equal(sightRadius(minion),0)
    assert.equal(visibleTo([minion],target,team),false)
    target.y=b.y
    tower.x=b.x+tower.range+1
    tower.y=b.y
    assert.equal(visibleTo([tower],target,team),false)
    tower.x--
    assert.equal(visibleTo([tower],target,team),true)
    tower.hp=0
    assert.equal(visibleTo([tower],target,team),false)
    hero.x=b.x
    hero.y=b.y
    assert.equal(visibleTo([hero],target,team),true)
    hero.hp=0
    assert.equal(visibleTo([hero],target,team),false)
  }
})
