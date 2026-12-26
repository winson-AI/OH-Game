import assert from 'node:assert/strict'
import test from 'node:test'
import { RenderPacing } from '../src/renderPacing.ts'
import { FrameStats } from '../src/frameStats.ts'
import { sceneScale } from '../src/game/arena.ts'

test('power saving renders 30 frames a second on 60, 90 and 120 Hz screens',()=>{
  for(const hz of [60,90,120]) {
    const policy=new RenderPacing()
    policy.reset(true)
    assert.equal(policy.light,true)
    const times=Array.from({length:hz*10+1},(_,i)=>i*1000/hz).filter(t=>policy.draw(t))
    assert.equal(times.length,301)
    assert.equal(times.at(-1),10000)
    assert.equal(policy.draw(11000),true)
    assert.equal(policy.draw(11009),false)
    policy.reset()
    assert.equal(policy.draw(11010),true)
    assert.equal(policy.saving,true)
    policy.reset(false)
    assert.equal(policy.draw(11011),true)
    assert.equal(policy.light,false)
  }
})

test('a late slot or jittery callback cannot bring the next draw a whole vsync forward',()=>{
  const pacing=new RenderPacing()
  pacing.reset(true)
  const callbacks=[0,16,33,50,63,82,97,114,146,163,180,196,212,228,246]
  assert.deepEqual(callbacks.filter(t=>pacing.draw(t)),[0,33,63,97,146,180,212,246])
})

test('adaptive rendering tolerates spikes, backs off under sustained load and waits for recovery',()=>{
  const pacing=new RenderPacing()
  let t=0
  const send=(count:number,step:number)=>{
    for(let i=0;i<count;i++) assert.equal(pacing.draw(t+=step),true)
  }
  pacing.draw(0)
  send(100,16)
  send(1,400)
  assert.equal(pacing.light,false)
  send(50,40)
  assert.equal(pacing.light,true)
  send(500,16)
  assert.equal(pacing.light,true)
  send(125,16)
  assert.equal(pacing.light,false)
  send(45,40)
  pacing.reset()
  t+=60000
  send(10,40)
  assert.equal(pacing.light,false)
})

test('economy and adaptive samples have independent denominators at the same speed',()=>{
  const stats=new FrameStats()
  for(let t=0;t<=3020;t+=20) stats.sample(t,1,true)
  stats.interrupt()
  stats.sample(8000,1,true,true)
  stats.sample(8033,1,true,true)
  stats.sample(8066,1,false,true)
  stats.sample(8070,1,true)
  stats.sample(8090,1,true)
  const [a,b]=stats.report()
  assert.equal(a.all.ms,40)
  assert.equal(b.fight?.ms,66)
  assert.equal(b.all.frames,2)
  assert.equal(b.saving,true)
  assert.match(stats.panel(),/省电 1× 团战/)
})

test('only sustained stalls after reducing detail lower 3D resolution, then recover in stages',()=>{
  const pacing=new RenderPacing()
  let now=0
  const draw=(frames:number,ms:number)=>{
    for(let i=0;i<frames;i++) assert.equal(pacing.draw(now+=ms),true)
  }
  pacing.draw(now)
  draw(25,80)
  assert.equal(pacing.light,true)
  assert.equal(pacing.lowResolution,false)
  draw(50,40)
  draw(1,2000)
  assert.equal(pacing.lowResolution,false)
  draw(25,80)
  assert.equal(pacing.lowResolution,true)
  pacing.reset()
  pacing.draw(now+=60000)
  draw(625,16)
  assert.equal(pacing.lowResolution,false)
  assert.equal(pacing.light,true)
  draw(625,16)
  assert.equal(pacing.light,false)
})

test('eco measures submitted frames and mode changes clear the 3D reduction',()=>{
  const pacing=new RenderPacing()
  pacing.reset(true)
  for(let i=0;i<=300;i++) pacing.draw(i*1000/60)
  assert.equal(pacing.lowResolution,false)
  for(let i=1;i<=50;i++) pacing.draw(5000+i*80)
  assert.equal(pacing.lowResolution,true)
  pacing.reset(false)
  assert.equal(pacing.lowResolution,false)
  assert.equal(pacing.light,false)
})

test('light rendering reduces battlefield pixels only in 10v10',()=>{
  assert.equal(sceneScale(900,400,3,10,true),1.15)
  assert.equal(sceneScale(900,400,3,5,true),2)
  assert.ok(sceneScale(3840,2160,2,10,true)**2*3840*2160 <=2600001)
})
