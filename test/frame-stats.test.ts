import test from 'node:test'
import assert from 'node:assert/strict'
import { FrameStats } from '../src/frameStats.ts'

function warm() {
  const stats=new FrameStats()
  for(let t=0;t<=3000;t+=20) stats.sample(t,1,false)
  assert.deepEqual(stats.report(),[])
  return stats
}

test('time is charged to the preceding scene and is not clamped to the simulation delta',()=>{
  const stats=warm()
  stats.sample(3020,1,true)
  stats.sample(3170,1,false)
  stats.sample(3220,1,false)
  const [{all,fight}]=stats.report()
  assert.deepEqual(all,{frames:3,ms:220,fps:3000/220,p95:150,slow:1})
  assert.deepEqual(fight,{frames:1,ms:150,fps:1000/150,p95:150,slow:1})
})

test('interruptions, paused time and the transition between speeds are excluded',()=>{
  const stats=warm()
  stats.sample(3016,1,true)
  stats.interrupt()
  stats.sample(100000,1,true)
  stats.sample(100100,4,true)
  stats.sample(100130,4,false)
  const [normal,fast]=stats.report()
  assert.equal(normal.all.ms,16)
  assert.equal(normal.fight,null)
  assert.equal(fast.speed,4)
  assert.equal(fast.all.ms,30)
  assert.equal(fast.fight?.ms,30)
})

test('P95 uses nearest rank and long frames remain in the mean and slow count',()=>{
  const stats=warm()
  for(let i=1;i<=19;i++) stats.sample(3000+20*i,1,false)
  stats.sample(5380,1,false)
  const [{all}]=stats.report()
  assert.equal(all.p95,20)
  assert.equal(all.slow,1)
  assert.equal(all.ms,2380)
  stats.sample(7380,1,false)
  assert.equal(stats.report()[0].all.p95,1001)
  assert.match(stats.panel(),/&gt;1000/)
})

test('only complete continuous fight seconds contribute to the minimum and >30 count',()=>{
  const stats=warm()
  stats.sample(3020,1,true)
  for(let i=1;i<=25;i++)stats.sample(3020+i*20,1,true)
  stats.sample(3540,1,false)
  stats.sample(3560,1,true)
  for(let i=1;i<=25;i++)stats.sample(3560+i*20,1,true)
  assert.doesNotMatch(stats.panel(),/团战最低/)
  stats.interrupt()
  stats.sample(5000,1,true)
  for(let i=1;i<=60;i++)stats.sample(5000+i*1000/60,1,true)
  for(let i=1;i<=30;i++)stats.sample(6000+i*1000/30,1,true)
  stats.sample(7500,1,false)
  assert.match(stats.panel(),/团战最低 30 FPS/)
  assert.match(stats.panel(),/高于30帧 1\/2 秒/)
})
