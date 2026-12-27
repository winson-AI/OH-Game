import { InstancedMesh, Matrix4, Mesh, SkinnedMesh, type BufferGeometry, type OrthographicCamera, type Scene } from 'three'
import { board } from '../art.ts'
import { terrainAtlas, terrainBounds } from '../terrain.ts'
import type { FieldFrame } from './field.ts'
import { smallTriangles } from './heroDetail.ts'

// The portable game must work from file://. Import the compiled kernel as a
// data URL, with no fetch or additional server. See scripts/build-raster.sh.
const binary=import.meta.env ? import.meta.glob('./arena.wasm',{
  eager:true,query:'?url&inline',import:'default',
})['./arena.wasm'] as string : ''

type Kernel={
  memory:WebAssembly.Memory
  __heap_base:WebAssembly.Global
  init():void
  begin(w:number,h:number,image:number,z:number,camera:number):void
  instances(v:number,n:number,indices:number,count:number,matrices:number,colors:number,copies:number,gloss:number):void
  skin(v:number,n:number,indices:number,count:number,bones:number,gloss:number):void
}
type Geometry={v:number,n:number,indices:number,count:number,bones:number}

const pixels=2097152
const capacity=8192
const stride=17 // xyz, normal, linear RGB, four weights, four joint indices
let program:WebAssembly.Module|undefined

function kernel() {
  if(!program) {
    const data=atob(binary.slice(binary.indexOf(',')+1))
    program=new WebAssembly.Module(Uint8Array.from(data,x=>x.charCodeAt(0)))
  }
  const api=new WebAssembly.Instance(program).exports as unknown as Kernel
  api.memory.grow(512)
  api.init()
  return api
}

// This path is only used for software WebGL drivers. It consumes the same
// Three.js scene graph, rig animations, world matrices and indexed triangles.
// All geometry, scratch space and framebuffers have per-match lifetimes.
export class SoftwareField {
  readonly canvas=document.createElement('canvas')
  private ctx=this.canvas.getContext('2d',{alpha:false,willReadFrequently:true})!
  private layer=document.createElement('canvas').getContext('2d',{willReadFrequently:true})!
  private api=kernel()
  private floats=new Float32Array(this.api.memory.buffer)
  private words=new Uint32Array(this.api.memory.buffer)
  private next=Number(this.api.__heap_base.value)/4
  private rgba=this.allocate(pixels)
  private z=this.allocate(pixels)
  private camera=this.allocate(16)
  private matrices=this.allocate(16*capacity)
  private colors=this.allocate(3*capacity)
  private image?:ImageData
  private vp=new Matrix4()
  private model=new Matrix4()
  private bone=new Matrix4()
  private geometries=new WeakMap<BufferGeometry,Geometry>()
  private distant=new WeakMap<BufferGeometry,Geometry>()

  private allocate(words:number) {
    const offset=this.next
    if(words<1||offset+words>this.words.length) throw new Error('3D scene exceeded the software buffer')
    this.next+=words
    return offset*4
  }

  private geometry(g:BufferGeometry,small=false):Geometry {
    const cache=small?this.distant:this.geometries
    let record=cache.get(g)
    if(record) return record
    const lod=small?smallTriangles(g):undefined
    if(small&&!lod) {
      const original=this.geometry(g)
      cache.set(g,original)
      return original
    }
    const {position,normal,color,skinIndex,skinWeight}=g.attributes
    const size=position.count,count=lod?.length??g.index?.count??size
    if(!normal||normal.count!==size||size>16384||count%3!==0) throw new Error('Unsupported triangle mesh')
    if(skinIndex&&(!skinWeight||skinIndex.itemSize!==4||skinWeight.itemSize!==4||
      skinIndex.count!==size||skinWeight.count!==size||!color||color.count!==size))
      throw new Error('Expected skinned, vertex-coloured geometry')
    const remap=lod?new Int32Array(size).fill(-1):undefined
    let n=remap?0:size
    if(lod&&remap) for(const i of lod) {
      if(i>=size) throw new Error('Invalid detail index')
      if(remap[i]===-1) remap[i]=n++
    }
    const v=this.allocate(n*stride),indices=this.allocate(count)
    const f=this.floats,u=this.words
    let bones=0
    for(let j=0;j<size;j++) {
      const dest=remap?remap[j]:j
      if(dest<0) continue
      const off=v/4+dest*stride
      f[off]=position.getX(j)
      f[off+1]=position.getY(j)
      f[off+2]=position.getZ(j)
      f[off+3]=normal.getX(j)
      f[off+4]=normal.getY(j)
      f[off+5]=normal.getZ(j)
      if(color) {
        f[off+6]=color.getX(j)
        f[off+7]=color.getY(j)
        f[off+8]=color.getZ(j)
      }
      if(skinIndex&&skinWeight) for(let k=0;k<4;k++) {
        const joint=skinIndex.getComponent(j,k)
        if(!Number.isInteger(joint)||joint<0||joint>=capacity) throw new Error('Invalid bone index')
        f[off+9+k]=skinWeight.getComponent(j,k)
        u[off+13+k]=joint
        bones=Math.max(bones,joint+1)
      }
    }
    for(let j=0;j<count;j++) {
      const i=lod&&remap?remap[lod[j]]:g.index?g.index.getX(j):j
      if(!Number.isInteger(i)||i<0||i>=n) throw new Error('Invalid triangle index')
      u[indices/4+j]=i
    }
    record={v,n,indices,count,bones}
    cache.set(g,record)
    return record
  }

  private batch(scene:Scene) {
    for(const mesh of scene.children) {
      if(!(mesh instanceof InstancedMesh)||!mesh.visible||!mesh.count) continue
      const g=this.geometry(mesh.geometry)
      if(mesh.count>capacity) throw new Error('Instance buffer exceeded')
      this.floats.set(mesh.instanceMatrix.array.subarray(0,16*mesh.count),this.matrices/4)
      this.floats.set(mesh.instanceColor!.array.subarray(0,3*mesh.count),this.colors/4)
      this.api.instances(g.v,g.n,g.indices,g.count,this.matrices,this.colors,mesh.count,.024)
    }
  }

  private heroes(scene:Scene,frame:FieldFrame) {
    scene.updateMatrixWorld()
    scene.traverseVisible(mesh=>{
      if(!(mesh instanceof Mesh)) return
      // Unsupported replacement assets must stay visible on the original
      // WebGL renderer instead of losing props or texture information.
      if(!(mesh instanceof SkinnedMesh)||Array.isArray(mesh.material)||mesh.material.map||
        mesh.material.transparent||mesh.morphTargetInfluences?.length)
        throw new Error('Custom material or geometry needs WebGL')
      const distant=frame.light&&!frame.close&&mesh.userData.actor!==frame.focus
      const g=this.geometry(mesh.geometry,distant)
      const skeleton=mesh.skeleton
      if(!g.bones||g.bones>skeleton.bones.length||skeleton.bones.length>capacity)
        throw new Error('Unsupported hero skeleton')
      this.model.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse)
      for(let i=0;i<g.bones;i++) {
        this.bone.multiplyMatrices(this.model,skeleton.bones[i].matrixWorld)
          .multiply(skeleton.boneInverses[i]).multiply(mesh.bindMatrix)
        this.bone.toArray(this.floats,this.matrices/4+i*16)
      }
      const metal=mesh.material.metalness>.25
      this.api.skin(g.v,g.n,g.indices,g.count,this.matrices,metal ? .24 : .026)
    })
  }

  paint(frame:FieldFrame,camera:OrthographicCamera,batch:Scene,effects:Scene,heroes:Scene,rw:number,rh:number) {
    const {canvas,ctx,layer}=this
    if(canvas.width!==rw||canvas.height!==rh) {canvas.width=rw;canvas.height=rh}
    const {mode,center,w,h,units,focus,hover,watching}=frame
    // Keep the full output resolution under sustained pressure. Reserve
    // supersampling for close-ups and frames with headroom.
    const scale=Math.min(frame.light&&!frame.close?1:2,Math.sqrt(pixels/(rw*rh)))
    const sw=Math.floor(rw*scale),sh=Math.floor(rh*scale)
    if(!this.image||this.image.width!==sw||this.image.height!==sh) {
      layer.canvas.width=sw
      layer.canvas.height=sh
      const bytes=new Uint8ClampedArray(this.api.memory.buffer as ArrayBuffer,this.rgba,sw*sh*4)
      this.image=new ImageData(bytes,sw,sh)
    }
    camera.updateMatrixWorld()
    this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).toArray(this.floats,this.camera/4)
    this.api.begin(sw,sh,this.rgba,this.z,this.camera)
    this.batch(batch)
    if(effects!==batch) this.batch(effects)
    this.heroes(heroes,frame)
    layer.putImageData(this.image,0,0)

    // The map texture is already authored in the orthographic camera basis.
    // Draw just its visible rectangle before compositing the depth-tested mesh.
    const atlas=terrainAtlas(mode),bounds=terrainBounds[mode]
    ctx.setTransform(rw/w,0,0,rh/h,rw/2-center.x*rw/w,rh/2-center.y*rh/h)
    ctx.fillStyle='#12445a'
    ctx.fillRect(center.x-w/2-1,center.y-h/2-1,w+2,h+2)
    ctx.drawImage(atlas,bounds.x,bounds.y,bounds.width,bounds.height)
    for(const {u} of units) {
      if(u.hp<=0) continue
      const selected=u===focus||u===hover
      const r=selected?(u.radius+13)*1.1:u.kind==='hero'?35:u.radius*1.6
      const p=board[mode].project(u.x,u.y)
      ctx.beginPath()
      ctx.ellipse(p.x,p.y,r*.78,r*.58,0,0,Math.PI*2)
      ctx.fillStyle='#08192959'
      ctx.fill()
      if(selected||u.kind==='hero') {
        ctx.strokeStyle=selected?(watching?'#ffdf75':hover===u?'#ff6636':'#53ffe1')
          :u.team===0?'#5fdcff':'#ff5a54'
        ctx.lineWidth=selected?3:2
        ctx.beginPath()
        ctx.ellipse(p.x,p.y,r*.91,r*.728,0,0,Math.PI*2)
        ctx.stroke()
      }
    }
    ctx.resetTransform()
    ctx.drawImage(layer.canvas,0,0,rw,rh)
  }
}
