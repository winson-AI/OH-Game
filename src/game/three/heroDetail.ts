import type { BufferGeometry } from 'three'

// The secondary index stream reuses vertices of the original rig. It never
// replaces the model, modifies the GLB or generates new skin weights.
const url=import.meta.env ? import.meta.glob('./hero-indices.bin',{
  eager:true,query:'?url&inline',import:'default',
})['./hero-indices.bin'] as string : ''

let table:Map<number,Uint16Array>|undefined

// Match vertex order and all attributes. Custom assets use their full mesh.
export function geometryKey(g:BufferGeometry) {
  const {position,normal,color,skinIndex,skinWeight}=g.attributes
  let h=2166136261
  for(const a of [position,normal,color,skinIndex,skinWeight,g.index]) {
    if(!a) return undefined
    const v=a.array
    const bytes=new Uint8Array(v.buffer,v.byteOffset,v.byteLength)
    for(let i=0;i<bytes.length;i++) h=Math.imul(h^bytes[i],16777619)
  }
  return h>>>0
}

export function detailTable(bytes:Uint8Array) {
  const out=new Map<number,Uint16Array>()
  const header=new Uint32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
  for(let i=0;i<header.length;) {
    const key=header[i],count=header[i+3]
    out.set(key,new Uint16Array(bytes.buffer,bytes.byteOffset+(i+4)*4,count))
    i+=4+Math.ceil(count/2)
  }
  return out
}

export function smallTriangles(g:BufferGeometry) {
  if(!url.startsWith('data:')) return
  table??=detailTable(Uint8Array.from(atob(url.slice(url.indexOf(',')+1)),x=>x.charCodeAt(0)))
  const key=geometryKey(g)
  return key===undefined?undefined:table.get(key)
}
