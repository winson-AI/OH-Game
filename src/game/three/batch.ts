import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, Euler,
  InstancedMesh, Matrix4, MeshStandardMaterial, OctahedronGeometry, Quaternion, Scene, SphereGeometry, TorusGeometry, Vector3,
  ShaderMaterial, type BufferGeometry,
} from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import { obstacles } from '../map.ts'
import { rockGeometry } from './rocks.ts'

export type Shape = `ridge:${number}`| 'box'|'ball'|'gem'|'cone'|'cylinder'|'taper'|'ring'|'ribbon'

export function primitiveGeometry(shape:Shape,light:boolean):BufferGeometry {
  const sides=light?7:12
  switch(shape) {
    default: return rockGeometry(obstacles[Number(shape.slice(6))])
    case 'box': return new BoxGeometry()
    case 'ball': return new SphereGeometry(.5,light?7:12,light?4:8)
    case 'gem': return new OctahedronGeometry(.5)
    case 'cone': return new ConeGeometry(.5,1,sides)
    case 'cylinder': return new CylinderGeometry(.5,.5,1,sides)
    case 'taper': return new CylinderGeometry(.31,.5,1,sides)
    case 'ring': return new TorusGeometry(.46,.04,light?3:5,light?16:24).rotateX(-Math.PI/2).scale(1,12.5,1)
    case 'ribbon': {
      // A closed, thin cloth strip. Beam start is the wide root (local -Y),
      // and its rounded, narrower end curves away from the straight chord.
      const strip=new CylinderGeometry(.26,.48,1,light?5:10,light?3:8)
      const points=strip.getAttribute('position')
      for(let i=0;i<points.count;i++) {
        const t=points.getY(i)+.5
        points.setX(i,points.getX(i)+.2*Math.sin(Math.PI*t)+.07*t)
      }
      strip.scale(1,1,.17)
      strip.computeVertexNormals()
      return strip
    }
  }
}

// These primitives use instance colors and have no texture maps. Closing UV
// seams lets caps and poles share vertices, but different normals must stay
// separate at hard edges. Only the first allocation for a shape needs this.
function geometry(shape:Shape,light:boolean) {
  const source=primitiveGeometry(shape,light)
  source.deleteAttribute('uv')
  if(shape==='box') return source
  const compact=mergeVertices(source,1e-8)
  source.dispose()
  return compact
}

const up = new Vector3(0,1,0)

// Small on-screen pieces only need directional and sky light. Compute them
// once per vertex, keeping world-space normals correct on stretched beams.
function vertexLight() {
  return new ShaderMaterial({
    vertexShader:`
      varying vec3 lit;
      void main() {
        mat3 m=mat3(instanceMatrix);
        vec3 scale2=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
        vec3 n=normalize(m*(normal/scale2));
        vec3 sky=mix(vec3(.16,.11,.08),vec3(.42,.48,.52),n.y*.5+.5);
        float sun=max(0.,dot(n,normalize(vec3(-.48,1.,-.38))));
        float fill=max(0.,dot(n,normalize(vec3(.65,.55,.92))));
        lit=instanceColor*(sky+sun*vec3(.69,.60,.42)+fill*vec3(.25,.35,.38));
        gl_Position=projectionMatrix*(viewMatrix*(instanceMatrix*vec4(position,1.)));
      }`,
    fragmentShader:`
      varying vec3 lit;
      void main() {
        gl_FragColor=vec4(lit,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
}

// One dynamic instance buffer per primitive for the entire visible battlefield.
// All transforms are in world units. Nothing here owns or changes game state.
export class Batch {
  readonly scene = new Scene()
  private meshes = new Map<Shape,InstancedMesh>()
  private materials = new Map<Shape,MeshStandardMaterial>()
  private simple?:ShaderMaterial
  private colors = new Map<string,Color>()
  private root = new Matrix4()
  private local = new Matrix4()
  private position = new Vector3()
  private size = new Vector3()
  private direction = new Vector3()
  private rotation = new Quaternion()
  private angles = new Euler()

  constructor(light=false) {
    if(light) this.simple=vertexLight()
  }

  begin() {
    for(const mesh of this.meshes.values()) mesh.count=0
  }

  pose(x:number,y:number,z:number,yaw:number,scale=1) {
    this.root.compose(this.position.set(x,y,z),this.rotation.setFromAxisAngle(up,-yaw),this.size.setScalar(scale))
  }

  part(shape:Shape,color:string,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0) {
    this.rotation.setFromEuler(this.angles.set(rx,ry,rz))
    this.add(shape,color,x,y,z,w,h,d)
  }

  beam(shape:Shape,color:string,x1:number,y1:number,z1:number,x2:number,y2:number,z2:number,diameter:number,depth=diameter) {
    const direction=this.direction.set(x2-x1,y2-y1,z2-z1)
    const length=direction.length()
    if(length<.001) return
    this.rotation.setFromUnitVectors(up,direction.multiplyScalar(1/length))
    this.add(shape,color,(x1+x2)/2,(y1+y2)/2,(z1+z2)/2,diameter,length,depth)
  }

  private add(shape:Shape,tint:string,x:number,y:number,z:number,w:number,h:number,d:number) {
    if(w<=0||h<=0||d<=0) return
    let mesh=this.meshes.get(shape)
    if(!mesh||mesh.count===mesh.instanceMatrix.count) mesh=this.grow(shape,mesh)
    let color=this.colors.get(tint)
    if(!color) {
      color=new Color(tint)
      this.colors.set(tint,color)
    }
    this.local.compose(this.position.set(x,y,z),this.rotation,this.size.set(w,h,d)).premultiply(this.root)
    mesh.setMatrixAt(mesh.count,this.local)
    mesh.setColorAt(mesh.count,color)
    mesh.count++
  }

  private grow(shape:Shape,previous?:InstancedMesh) {
    const capacity=previous ? previous.count*2 : 128
    let material=this.simple??this.materials.get(shape)
    if(!material) {
      const trim=shape==='ring'||shape==='cylinder'
      const crystal=shape==='gem'
      material=new MeshStandardMaterial({
        flatShading:crystal||shape==='cone'||shape==='taper',
        roughness:trim ? .32 : crystal ? .28 : .74,
        metalness:trim ? .48 : crystal ? .2 : .06,
      })
      this.materials.set(shape,material)
    }
    const mesh=new InstancedMesh(previous?.geometry??geometry(shape,!!this.simple),material,capacity)
    mesh.frustumCulled=false // visibility is already evaluated per unit, before batching
    mesh.count=previous?.count??0
    mesh.setColorAt(0,new Color())
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.instanceColor!.setUsage(DynamicDrawUsage)
    if(previous) {
      mesh.instanceMatrix.array.set(previous.instanceMatrix.array)
      mesh.instanceColor!.array.set(previous.instanceColor!.array)
      this.scene.remove(previous)
      previous.dispose()
    }
    this.scene.add(mesh)
    this.meshes.set(shape,mesh)
    return mesh
  }

  upload() {
    for(const mesh of this.meshes.values()) {
      mesh.visible=mesh.count>0
      if(!mesh.visible) continue
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor!]) {
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,mesh.count*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }

  dispose() {
    for(const mesh of this.meshes.values()) {
      mesh.geometry.dispose()
      mesh.dispose()
    }
    this.meshes.clear()
    this.scene.clear()
    for(const material of this.materials.values()) material.dispose()
    this.materials.clear()
    this.simple?.dispose()
  }
}
