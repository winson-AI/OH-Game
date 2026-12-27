import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { AnimationMixer, Box3, SkinnedMesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { detailTable, geometryKey } from '../src/game/three/heroDetail.ts'

const directory=fileURLToPath(new URL('../src/assets/models/',import.meta.url))
const heroes=Array.from({length:10},(_,id)=>`hero-${id}.glb`)

function glbManifest(bytes:Buffer,id:number) {
  assert.equal(bytes.toString('ascii',0,4),'glTF',`hero ${id}: GLB magic`)
  assert.equal(bytes.readUInt32LE(4),2,`hero ${id}: GLB version`)
  assert.equal(bytes.readUInt32LE(8),bytes.length,`hero ${id}: complete GLB`)
  assert.equal(bytes.toString('ascii',16,20),'JSON',`hero ${id}: JSON chunk`)
  const length=bytes.readUInt32LE(12)
  const json=JSON.parse(bytes.subarray(20,20+length).toString())
  assert.equal(json.asset?.version,'2.0',`hero ${id}: glTF version`)
  for(const resource of [...(json.buffers??[]),...(json.images??[])]) {
    assert.ok(!resource.uri||resource.uri.startsWith('data:'),`hero ${id}: external resource`)
  }
  return json
}

test('all ten offline hero GLBs have aligned rigs, bounds and moving clips',async()=>{
  assert.deepEqual(readdirSync(directory).filter(name=>name.endsWith('.glb')).sort(),heroes,
    'one model per hero ID 0–9')
  const loader=new GLTFLoader()
  const details=detailTable(readFileSync(new URL('../src/game/three/hero-indices.bin',import.meta.url)))
  let totalVertices=0,smallVertices=0,indexBytes=0
  for(let id=0;id<10;id++) {
    const bytes=readFileSync(`${directory}/${heroes[id]}`)
    glbManifest(bytes,id)
    const data=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
    const gltf=await loader.parseAsync(data,'')
    assert.ok(gltf.scene.getObjectByName(`Yunque_${id}`),`hero ${id}: model identity`)

    const bounds=new Box3().setFromObject(gltf.scene)
    const size=bounds.getSize(new Vector3())
    assert.ok([size.x,size.y,size.z,...bounds.min.toArray()].every(Number.isFinite),
      `hero ${id}: finite geometry`)
    assert.ok(size.y>1.35&&size.y<2.5&&size.x<3.5&&size.z<3.5,
      `hero ${id}: human-scale bounds`)
    assert.ok(Math.abs(bounds.min.y)<.15,`hero ${id}: feet near ground`)

    const skins:SkinnedMesh[]=[]
    gltf.scene.traverse(node=>{if(node instanceof SkinnedMesh) skins.push(node)})
    assert.ok(skins.length>0,`hero ${id}: skinned geometry`)
    for(const skin of skins) {
      const position=skin.geometry.getAttribute('position')
      const key=geometryKey(skin.geometry)
      assert.notEqual(key,undefined)
      const compact=details.get(key!)
      assert.ok(compact&&compact.length>0&&compact.length%3===0)
      assert.ok(compact.every(i=>i<position.count))
      assert.ok(compact.length<skin.geometry.index!.count)
      assert.ok(position.count<=16384)
      details.delete(key!)
      totalVertices+=position.count
      smallVertices+=new Set(compact).size
      indexBytes+=4*(compact.length+skin.geometry.index!.count)
      const joints=skin.geometry.getAttribute('skinIndex')
      const weights=skin.geometry.getAttribute('skinWeight')
      assert.ok(position&&joints&&weights,`hero ${id}: skin attributes`)
      assert.equal(joints.count,position.count,`hero ${id}: joint count`)
      assert.equal(weights.count,position.count,`hero ${id}: weight count`)
      assert.ok(skin.skeleton.bones.length>=8,`hero ${id}: usable skeleton`)
      for(const vertex of [0,Math.floor(position.count/2),position.count-1]) {
        const influence=[weights.getX(vertex),weights.getY(vertex),weights.getZ(vertex),weights.getW(vertex)]
        const indices=[joints.getX(vertex),joints.getY(vertex),joints.getZ(vertex),joints.getW(vertex)]
        const total=influence.reduce((sum,value)=>sum+value,0)
        assert.ok(total>.95&&total<1.05,`hero ${id}: normalized skin weights`)
        assert.ok(indices.every((index,slot)=>influence[slot]===0||index<skin.skeleton.bones.length),
          `hero ${id}: joint index within skeleton`)
      }
    }

    const bones=[...new Set(skins.flatMap(skin=>skin.skeleton.bones))]
    for(const name of ['idle','walk','attack']) {
      const clip=gltf.animations.find(animation=>animation.name===name)
      assert.ok(clip&&clip.duration>.15&&clip.tracks.length>=4,`hero ${id}: ${name} clip`)
      const mixer=new AnimationMixer(gltf.scene)
      mixer.clipAction(clip).play()
      const pose=(time:number)=>{
        mixer.setTime(time)
        gltf.scene.updateMatrixWorld(true)
        return bones.map(bone=>Array.from(bone.matrixWorld.elements))
      }
      const start=pose(0)
      const middle=pose(clip.duration*.27)
      const late=pose(clip.duration*.61)
      let delta=0
      for(let bone=0;bone<bones.length;bone++) for(let axis=0;axis<16;axis++) {
        delta=Math.max(delta,Math.abs(start[bone][axis]-middle[bone][axis]),
          Math.abs(start[bone][axis]-late[bone][axis]))
      }
      assert.ok(delta>.001,`hero ${id}: ${name} changes the sampled skeleton pose`)
      mixer.stopAllAction()
      mixer.uncacheRoot(gltf.scene)
    }
  }
  assert.equal(details.size,0,'every secondary mesh belongs to a shipped GLB')
  assert.ok(smallVertices<totalVertices*.6)
  // Both detail levels of all ten heroes must fit alongside framebuffers,
  // transforms and instanced geometry in the per-match 32 MiB allocation.
  assert.ok(68*(smallVertices+totalVertices)+indexBytes+18*1024**2 < 32*1024**2)
})
