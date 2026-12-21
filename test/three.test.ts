import test from 'node:test'
import assert from 'node:assert/strict'
import { InstancedMesh, Matrix4, OrthographicCamera, Vector3 } from 'three'
import { surfaceAt, surfaceGeometry } from '../src/game/three/surface.ts'
import { camps, paths } from '../src/game/map.ts'
import { board } from '../src/game/art.ts'
import { aimCamera } from '../src/game/three/field.ts'
import { Batch } from '../src/game/three/batch.ts'

for(const mode of ['team','duel'] as const) test(`3D ${mode} foot positions match picking in both orientations`,()=>{
  const {project}=board[mode]
  const camera=new OrthographicCamera(-1,1,1,-1,1,6200)
  const center=project(1600,1220)
  for(const [w,h] of [[1460,860],[492,1061],[900,400]]) {
    aimCamera(camera,center,w,h,mode)
    camera.updateMatrixWorld()
    for(const [x,z] of [[1600,1220],[1494,1341],[1800,1180]]) {
      const p=project(x,z)
      const v=new Vector3(x,0,z).project(camera)
      assert.ok(Math.abs(v.x*w/2-(p.x-center.x))<1e-6)
      assert.ok(Math.abs(-v.y*h/2-(p.y-center.y))<1e-6)
      const raised=new Vector3(x,100,z).project(camera)
      assert.ok(Math.abs(raised.x-v.x)<1e-6 && raised.y>v.y && raised.z<v.z)
    }
  }
})

test('large waves grow a shared instance buffer without dropping poses or leaving stale geometry',()=>{
  const b=new Batch()
  b.pose(32,0,4,Math.PI/2)
  for(let i=0;i<400;i++) b.part('box','#fedcba',i,5,0,1,1,1)
  b.upload()
  assert.equal(b.scene.children.length,1)
  const mesh=b.scene.children[0] as InstancedMesh
  assert.equal(mesh.count,400)
  const matrix=new Matrix4()
  for(const i of [0,127,128,255,399]) {
    mesh.getMatrixAt(i,matrix)
    assert.ok(new Vector3().setFromMatrixPosition(matrix).distanceTo(new Vector3(32,5,4+i))<1e-6)
  }
  b.begin()
  b.upload()
  assert.equal(mesh.visible,false)
  b.dispose()
  assert.equal(b.scene.children.length,0)
})

test('the river leaves bridges and camps dry and the 3D shoreline descends to the sea',()=>{
  for(const p of [...paths.flat(),...camps]) {
    const floor=surfaceAt('team',p.x,p.y)
    assert.ok(floor.y===0)
    assert.equal(floor.water,0)
  }
  assert.equal(surfaceAt('team',2200,1250).water,1)
  assert.ok(surfaceAt('team',100,100).y<0)
  for(const mode of ['team','duel'] as const) {
    const mesh=surfaceGeometry(mode)
    mesh.computeBoundingBox()
    assert.ok(mesh.boundingBox!.min.y<0)
    assert.ok(mesh.boundingBox!.max.y===0)
    assert.equal(mesh.attributes.position.count,mesh.attributes.water.count)
    mesh.dispose()
  }
})
