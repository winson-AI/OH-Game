import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const file=new URL('../src/game/three/arena.wasm',import.meta.url)
const program=new WebAssembly.Module(readFileSync(file))

// Use a tiny orthographic scene to test the exact module bundled by Vite.
// Pointer arguments are byte offsets into this instance's linear memory.
function scene() {
  const api=new WebAssembly.Instance(program).exports
  const memory=api.memory as WebAssembly.Memory
  memory.grow(1)
  const offset=Number(api.__heap_base.value)
  const w=32
  const buffer=new Uint32Array(memory.buffer,offset,w*w)
  const z=offset+w*w*4, vp=z+w*w*4, transforms=vp+64
  const vertices=transforms+128, index=vertices+17*3*4, color=index+12
  const floats=new Float32Array(memory.buffer)
  const indices=new Uint32Array(memory.buffer,index,3)
  const transform=(off:number,x=0,z=0)=>floats.set([1,0,0,0,0,1,0,0,0,0,1,0,x,0,z,1],off/4)
  transform(vp)
  transform(transforms)
  indices.set([0,1,2])
  const corners=[[-.5,-.5],[.5,-.5],[0,.5]]
  for(let i=0;i<3;i++){
    const p=vertices/4+i*17
    floats.set([...corners[i],0,0,0,1,1,1,1,1,0,0,0],p)
    new Uint32Array(memory.buffer,(p+13)*4,4).set([0,1,0,0])
  }
  const begin=()=>api.begin(w,w,offset,z,vp)
  api.init()
  begin()
  return {
    buffer,indices,begin,
    center:()=>buffer[16*w+16],
    solid:(depth:number,c:number[])=>{
      transform(transforms,0,depth)
      floats.set(c,color/4)
      api.instances(vertices,3,index,3,transforms,color,1,0)
    },
    skin:(weight:number)=>{
      for(let i=0;i<3;i++) floats.set([1-weight,weight],vertices/4+i*17+9)
      transform(transforms)
      transform(transforms+64,1)
      api.skin(vertices,3,index,3,transforms,0)
    }
  }
}

test('software renderer has no host imports and depth-tests overlapping triangles in either order',()=>{
  assert.deepEqual(WebAssembly.Module.imports(program),[])
  const g=scene()
  g.solid(.4,[0,0,1])
  const far=g.center()
  g.solid(-.1,[1,0,0])
  const near=g.center()
  assert.ok((near&255)>100&&(far>>>16&255)>100)
  assert.notEqual(far,near)
  g.solid(.4,[0,0,1])
  assert.equal(g.center(),near)
  assert.equal(g.buffer[0],0)
  g.begin()
  assert.ok(g.buffer.every(p=>p===0))
  g.solid(.4,[0,0,1])
  assert.equal(g.center(),far)
})

test('software skins keep double-sided cloth and interpolate joint weights',()=>{
  const g=scene()
  g.indices.set([2,1,0])
  g.solid(0,[1,1,1])
  assert.equal(g.center(),0)
  g.skin(0)
  assert.notEqual(g.center(),0)
  g.begin()
  g.skin(.5)
  assert.equal(g.center(),0)
  assert.notEqual(g.buffer[16*32+24],0)
  g.begin()
  g.skin(1)
  assert.notEqual(g.buffer[16*32+31],0)
  assert.equal(g.buffer[16*32],0)
})
