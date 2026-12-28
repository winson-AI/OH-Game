import test from 'node:test'
import assert from 'node:assert/strict'
import { InstancedMesh, Matrix4, OrthographicCamera, Vector3 } from 'three'
import { surfaceAt, surfaceGeometry, terrainWindow } from '../src/game/three/surface.ts'
import { terrainBounds } from '../src/game/terrain.ts'
import { width, camps, paths, obstacles } from '../src/game/map.ts'
import { rockGeometry } from '../src/game/three/rocks.ts'
import { board } from '../src/game/art.ts'
import { aimCamera } from '../src/game/three/field.ts'
import { Batch } from '../src/game/three/batch.ts'

test('3D rock bases coincide with every navigation corner and the ledge faces point up',()=>{
  for(const rock of obstacles) {
    const mesh=rockGeometry(rock)
    const positions=mesh.getAttribute('position'),normals=mesh.getAttribute('normal')
    assert.equal(positions.count,rock.outline.length*9)
    for(const [i,p] of rock.outline.entries()) {
      const j=i*9
      assert.equal(positions.getY(j),0)
      assert.ok(Math.abs(rock.x+(positions.getX(j)+.5)*rock.w-p.x)<.001)
      assert.ok(Math.abs(rock.y+(positions.getZ(j)+.5)*rock.h-p.y)<.001)
      assert.ok(normals.getY(j+6)>0)
      const q=rock.outline[(i+1)%rock.outline.length]
      assert.ok(normals.getX(j)*(q.y-p.y)-normals.getZ(j)*(q.x-p.x)>0)
    }
    mesh.dispose()
  }
})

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

test('light batches reduce tessellation but retain the same poses, colors and animated parts',()=>{
  const full=new Batch(),light=new Batch(true)
  const draw=(batch:Batch)=>{
    batch.begin()
    batch.pose(16,3,22,.55)
    for(const shape of ['ball','cone','taper','cylinder','ring','gem','box','ribbon'] as const) {
      batch.beam(shape,'#55bbee',0,1,0,12,5,4,3)
    }
    batch.upload()
    return batch.scene.children as InstancedMesh[]
  }
  const normal=draw(full),reduced=draw(light)
  const triangles=(parts:InstancedMesh[])=>parts.reduce((n,p)=>n+(p.geometry.index?.count??p.geometry.attributes.position.count)/3,0)
  assert.equal(reduced.length,8)
  assert.ok(triangles(reduced)<triangles(normal)*.5)
  for(const [i,part] of reduced.entries()) {
    assert.equal(part.count,1)
    assert.deepEqual(part.instanceMatrix.array.slice(0,16),normal[i].instanceMatrix.array.slice(0,16))
    assert.deepEqual(part.instanceColor!.array.slice(0,3),normal[i].instanceColor!.array.slice(0,3))
  }
  full.dispose()
  light.dispose()
})

for(const mode of ['team','duel'] as const) test(`3D ${mode} terrain covers the viewport on pans, aspect changes and cuts`,()=>{
  const g=surfaceGeometry(mode), bounds=terrainBounds[mode]
  const {widthSegments:cols,heightSegments:rows}=g.parameters
  const index=g.index!,original=index.array.slice()
  const update=terrainWindow(g,mode)
  for(const [cx,cy,w,h] of [[.5,.5,1320,720],[0,0,580,1260],[1,1,1800,680],[.2,.8,970,1230],[.5,.5,12000,12000]]) {
    const x=bounds.width*cx,y=bounds.height*cy
    const center={x:x+bounds.x,y:y+bounds.y}
    update(center,w,h)
    const revision=index.version
    update(center,w,h)
    assert.equal(index.version,revision)
    const count=g.drawRange.count
    if(w===1320) assert.ok(count<original.length/3)
    if(w===12000) assert.deepEqual(index.array.slice(0,count),original)
    const starts=new Set<number>()
    for(let i=0;i<count;i+=6) starts.add(index.array[i])
    for(let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
      if((i+1)*bounds.width/cols<x-w/2 || i*bounds.width/cols>x+w/2) continue
      if((j+1)*bounds.height/rows<y-h/2-29 || j*bounds.height/rows>y+h/2+29) continue
      assert.ok(starts.has(j*(cols+1)+i),`missing tile ${i},${j}`)
    }
  }
  g.dispose()
})

test('the river leaves bridges and camps dry and the 3D shoreline descends to the sea',()=>{
  for(const p of [...paths.flat(),...camps]) {
    const floor=surfaceAt('team',p.x,p.y)
    assert.ok(floor.y===0)
    assert.equal(floor.water,0)
  }
  assert.equal(surfaceAt('team',width/2,1250).water,1)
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
