// Rebuild only the compact triangle lists used for small, untracked actors.
// Run via npm run build:hero-detail after replacing a GLB.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptSimplifier } from 'meshoptimizer'
import { geometryKey } from '../../src/game/three/heroDetail.ts'

await MeshoptSimplifier.ready
const loader=new GLTFLoader()
const keys=new Set(), chunks=[]
const errorLimit=.008 // absolute attribute-weighted simplification error, in model space
for(let id=0;id<10;id++) {
  const file=readFileSync(new URL(`../../src/assets/models/hero-${id}.glb`,import.meta.url))
  const gltf=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')
  gltf.scene.traverse(node=>{
    if(!node.isSkinnedMesh) return
    const g=node.geometry
    const {normal,color,position,skinIndex,skinWeight}=g.attributes
    const key=geometryKey(g)
    assert.ok(key!==undefined&&g.index&&position.count<=16384&&!keys.has(key))
    keys.add(key)

    // Original rigs have two influences at most. Give joint and weight seams
    // high costs, while retaining shading and costume colours in the metric.
    const attributes=[]
    for(let i=0;i<position.count;i++) {
      assert.equal(skinWeight.getZ(i)+skinWeight.getW(i),0)
      attributes.push(normal.getX(i),normal.getY(i),normal.getZ(i),
        color.getX(i),color.getY(i),color.getZ(i),
        skinIndex.getX(i),skinIndex.getY(i),skinWeight.getX(i),skinWeight.getY(i))
    }
    const [out,error]=MeshoptSimplifier.simplifyWithAttributes(
      new Uint32Array(g.index.array),position.array,3,new Float32Array(attributes),10,
      [.005,.005,.005,.01,.01,.01,2,2,.3,.3],null,
      Math.floor(g.index.count*.08/3)*3,errorLimit,['ErrorAbsolute'])
    assert.ok(error<=errorLimit&&out.length&&out.length%3===0)
    // Four little-endian words and an aligned stream of original indices.
    const indices=new Uint16Array(out.length+out.length%2)
    indices.set(out)
    chunks.push(Buffer.from(new Uint32Array([key,position.count,g.index.count,out.length]).buffer),
      Buffer.from(indices.buffer))
    console.log(id,node.material.name,g.index.count/3,'→',out.length/3,'triangles',error.toFixed(6))
  })
}
assert.equal(keys.size,20)
writeFileSync(new URL('../../src/game/three/hero-indices.bin',import.meta.url),Buffer.concat(chunks))
