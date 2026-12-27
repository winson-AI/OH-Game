import assert from 'node:assert/strict'
import test from 'node:test'
import { InstancedMesh } from 'three'
import { Batch, primitiveGeometry, type Shape } from '../src/game/three/batch.ts'

const shapes:Shape[]=['box','ball','gem','cone','cylinder','taper','ring','ribbon']

for(const light of [false,true]) test(`batched ${light?'light':'standard'} geometry retains every triangle, normal and extent`,()=>{
  const batch=new Batch(light)
  let before=0,after=0
  for(const shape of shapes) {
    const original=primitiveGeometry(shape,light)
    batch.part(shape,'#bbccff',0,0,0,1,1,1)
    const mesh=batch.scene.children.at(-1)
    assert.ok(mesh instanceof InstancedMesh)
    const packed=mesh.geometry
    const count=packed.attributes.position.count
    const index=packed.getIndex()
    assert.ok(index,shape)
    assert.equal(packed.attributes.normal.count,count)
    assert.equal(packed.getAttribute('uv'),undefined)
    // OctahedronGeometry supplies a non-indexed triangle stream.
    if(shape==='gem') assert.equal(original.index,null)
    assert.equal(index.count,original.index?.count??original.attributes.position.count)
    for(let i=0;i<index.count;i++) {
      const a=original.index?.getX(i)??i,b=index.getX(i)
      assert.ok(Number.isInteger(b)&&b>=0&&b<count,shape)
      for(const attr of ['position','normal']) for(let axis=0;axis<3;axis++) {
        const old=original.attributes[attr].getComponent(a,axis)
        const value=packed.attributes[attr].getComponent(b,axis)
        assert.ok(Math.abs(old-value)<1e-12,`${shape} ${attr} at triangle corner ${i}`)
      }
    }
    original.computeBoundingBox()
    packed.computeBoundingBox()
    for(const end of ['min','max'] as const)
      assert.ok(original.boundingBox![end].distanceTo(packed.boundingBox![end])<1e-12,shape)
    before+=original.attributes.position.count
    after+=count
    original.dispose()
  }
  assert.ok(after<before*.8,`expected a reduction of at least 20%, got ${before} → ${after}`)
  batch.dispose()
})

test('new frames and larger instance buffers reuse the same compact geometry',()=>{
  const batch=new Batch(true)
  const draw=(n:number)=>{
    batch.begin()
    for(let i=0;i<n;i++) batch.part('ball','#ffffff',i,0,0,1,2,3)
    batch.upload()
    assert.equal(batch.scene.children.length,1)
    const mesh=batch.scene.children[0] as InstancedMesh
    assert.equal(mesh.count,n)
    return mesh.geometry
  }
  const first=draw(1)
  assert.equal(draw(513),first)
  assert.equal(draw(1),first)
  batch.dispose()
})
