import { BufferGeometry, Float32BufferAttribute } from 'three'
import type { Obstacle } from '../map.ts'

// Each base vertex lies exactly on the pathfinding footprint. The upper
// ledge narrows unevenly so adjacent faces catch the light independently.
export function rockGeometry({x,y,w,h,outline}:Obstacle) {
  const points:number[]=[]
  const base=outline.map(p=>[(p.x-x)/w-.5,0,(p.y-y)/h-.5])
  const top=base.map(([u,,v],i)=>{
    const k=.68+.16*Math.sin(i*2.37)
    return [u*k,.84+.14*Math.cos(i*3.8),v*k]
  })
  for(let i=0;i<base.length;i++) {
    const j=(i+1)%base.length
    points.push(...base[i],...top[i],...base[j], ...base[j],...top[i],...top[j])
    points.push(0,1,0,...top[j],...top[i])
  }
  const mesh=new BufferGeometry()
  mesh.setAttribute('position',new Float32BufferAttribute(points,3))
  mesh.computeVertexNormals()
  return mesh
}
