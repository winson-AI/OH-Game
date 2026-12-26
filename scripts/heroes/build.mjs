// Rebuild all ten original rigged characters with Node and the game's Three.js.
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import {
  Bone, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Matrix3,
  MeshStandardMaterial, Skeleton, SkinnedMesh, Uint8BufferAttribute, Vector3,
} from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { skinTones, makeHead } from './heads.mjs'
import { makeWeapon } from './weapons.mjs'
import { cut, costume } from './costumes.mjs'
import { motions } from './motions.mjs'

// The exporter reads blobs via the web FileReader interface. Only the binary
// path is needed. Blob.arrayBuffer is native in Node.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}

function figure(id) {
  const joints=new Map()
  function rig(name,parent,origin) {
    const bone=new Bone(),parts=new Group()
    bone.name=name
    const pivot=new Vector3(...origin).multiplyScalar(.01)
    bone.position.copy(pivot)
    if(parent) {
      bone.position.sub(joints.get(parent).pivot)
      joints.get(parent).bone.add(bone)
    }
    joints.set(name,{parts,bone,pivot,index:joints.size})
    return parts
  }
  const c=cut(id)
  costume(c,rig,skinTones[id],makeWeapon)
  const head=makeHead(id)
  head.position.set(0,151,1)
  rig('Head','Spine',[0,151,1]).add(head)
  rig('Hair','Head',[0,170,-7])

  const model=new Group()
  model.name='Yunque_'+id
  model.add(joints.get('Pelvis').bone)
  model.updateMatrixWorld(true)
  const skeleton=new Skeleton(Array.from(joints.values(),j=>j.bone))
  const parts=[false,true].map(metal=>({metal,positions:[],normals:[],colors:[],indices:[],weights:[],bones:[]}))
  const v=new Vector3(),normal=new Vector3(),tint=new Color(),transform=new Matrix3()
  // Bake the small sculpted pieces into two skinned draws, in metres.
  for(const [name,joint] of joints) {
    joint.parts.updateMatrixWorld(true)
    joint.parts.traverse(obj=>{
      if(!obj.isMesh)return
      const {position,normal:n,color}=obj.geometry.attributes
      const index=obj.geometry.index
      assert(!Array.isArray(obj.material))
      const bucket=parts[Number(obj.material.metalness>=.4)]
      const start=bucket.positions.length/3
      const tail=obj.name.startsWith('Tail')
      transform.getNormalMatrix(obj.matrixWorld)
      for(let i=0;i<position.count;i++) {
        v.fromBufferAttribute(position,i).applyMatrix4(obj.matrixWorld)
        normal.fromBufferAttribute(n,i).applyMatrix3(transform).normalize()
        if(!normal.lengthSq())normal.set(0,1,0)
        bucket.positions.push(v.x*.01,v.y*.01,v.z*.01)
        bucket.normals.push(normal.x,normal.y,normal.z)
        if(color)tint.fromBufferAttribute(color,i)
        else tint.set(0xffffff)
        tint.multiply(obj.material.color)
        // Subtle occlusion from the underside of layered forms.
        const shade=1-.29*Math.max(0,-normal.y)
        const rgb=channel=>Math.min(255,Math.round(255*channel*shade))
        bucket.colors.push(rgb(tint.r),rgb(tint.g),rgb(tint.b),255)
        let other=joint,blend=0
        if(tail) {
          other=joints.get('Hair')
          blend=(175-v.y)/28
        } else if(name==='Spine') {
          other=joints.get('Pelvis')
          blend=(117-v.y)/16
        }
        const k=Math.round(255*Math.max(0,Math.min(1,blend)))
        bucket.bones.push(k<255?joint.index:0,k?other.index:0,0,0)
        bucket.weights.push(255-k,k,0,0)
      }
      const mirrored=obj.matrixWorld.determinant()<0
      for(let i=0;i<(index?.count??position.count);i+=3) {
        for(const j of mirrored?[0,2,1]:[0,1,2])bucket.indices.push(start+(index?index.getX(i+j):i+j))
      }
    })
  }
  let count=0
  for(const part of parts) {
    const g=new BufferGeometry()
    assert(part.positions.every(Number.isFinite)&&part.normals.every(Number.isFinite))
    count+=part.indices.length/3
    g.setIndex(part.indices)
    g.setAttribute('position',new Float32BufferAttribute(part.positions,3))
    g.setAttribute('normal',new Float32BufferAttribute(part.normals,3))
    g.setAttribute('color',new Uint8BufferAttribute(part.colors,4,true))
    g.setAttribute('skinIndex',new Uint8BufferAttribute(part.bones,4))
    g.setAttribute('skinWeight',new Uint8BufferAttribute(part.weights,4,true))
    const material=new MeshStandardMaterial({
      name:part.metal?'Gilded armour':'Dyed silk',vertexColors:true,side:DoubleSide,
      metalness:part.metal?.5:.025,roughness:part.metal?.34:.77,
    })
    const mesh=new SkinnedMesh(g,material)
    mesh.name=part.metal?'Inlay':'Silk'
    model.add(mesh)
    mesh.bind(skeleton)
  }
  return {model,count,animations:motions(c)}
}

const output=new URL('../../src/assets/models/',import.meta.url)
await mkdir(output,{recursive:true})
for(let id=0;id<10;id++) {
  const {model,count,animations}=figure(id)
  const glb=await new GLTFExporter().parseAsync(model,{binary:true,animations,trs:true})
  await writeFile(new URL('hero-'+id+'.glb',output),new Uint8Array(glb))
  console.log('Hero',id,'·',count,'triangles ·',Math.round(glb.byteLength/1024),'KiB')
}
