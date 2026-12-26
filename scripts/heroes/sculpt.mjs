// Workshop coordinates are centimetres. +Z faces the viewer, +Y points up.
// Keep the construction pieces separate until skinning, so every trim and
// clasp follows the same joint as the garment it was sewn onto.
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial,
  SphereGeometry, Vector3,
} from 'three'

export const sides=[-1,1]
export const rad=Math.PI/180
export const mix=(a,b,k)=>new Color(a).lerp(new Color(b),k)
export const shade=(c,s)=>new Color(c).multiplyScalar(s)
const vec=p=>new Vector3(...p)
const materials=new Map()

function mesh(parent,geometry,color,metal=false) {
  const tint=new Color(color)
  const key=tint.getHexString()+metal
  if(!materials.has(key)) materials.set(key,new MeshStandardMaterial({
    color:tint,metalness:metal?.52:0,side:DoubleSide,
  }))
  const m=new Mesh(geometry,materials.get(key))
  parent.add(m)
  return m
}

export function jewel(parent,c,center,radii,metal=false,n=8) {
  const result=mesh(parent,new SphereGeometry(1,n,Math.max(3,Math.floor(n/2))),c,metal)
  result.position.set(...center)
  result.scale.set(...radii)
  return result
}

// Wrap adjacent sections with indexed quads. Curvature and local dye are
// sampled together, including in the valleys between pleats.
export function surface(parent,c,rows,columns,loop,point,metal=false,reverse=false) {
  const pos=[],colors=[],idx=[]
  for(let i=0;i<rows;i++) for(let j=0;j<columns;j++) {
    const [x,y,z,light=1]=point(i,j/(loop?columns:columns-1))
    pos.push(x,y,z)
    if(typeof light==='number') colors.push(light,light,light)
    else colors.push(light.r,light.g,light.b)
    if(i>0&&(j||loop)) {
      const b=i*columns+j,a=j?b-1:b+columns-1
      const d=a-columns,e=b-columns
      if(reverse) idx.push(d,a,b,d,b,e)
      else idx.push(d,e,b,d,b,a)
    }
  }
  const g=new BufferGeometry()
  g.setIndex(idx)
  g.setAttribute('position',new Float32BufferAttribute(pos,3))
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return mesh(parent,g,c,metal)
}

// Each ring is [height, lateral radius, depth, x, z, shade]. Open ends
// tuck inside the next layer or taper to a point.
export function loft(p,c,rings,metal=false,n=12) {
  return surface(p,c,rings.length,n,true,(i,t)=>{
    const [y,rx,rz,x=0,z=0,value=1]=rings[i]
    const a=t*Math.PI*2
    return [x+rx*Math.sin(a),y,z+rz*Math.cos(a),value*(.91+.09*Math.cos(2*a))]
  },metal,rings[0][0]>rings.at(-1)[0])
}

// Sweep a tapered tube with a parallel-transported cross section, e.g.
// filigree, skin, cords, leaf blades or the rim of an articulated plate.
export function sweep(p,c,path,radius,metal=false,n=6) {
  const centers=path.map(vec)
  const axes=[]
  let normal
  for(let i=0;i<centers.length;i++) {
    const d=centers[Math.min(i+1,centers.length-1)].clone()
      .sub(centers[Math.max(i-1,0)]).normalize()
    if(!normal) normal=Math.abs(d.x)<.92?new Vector3(1,0,0):new Vector3(0,0,1)
    const back=normal.clone().cross(d).normalize()
    normal=d.clone().cross(back).normalize()
    axes.push([normal,back])
  }
  return surface(p,c,path.length,n,true,(i,t)=>{
    const [w,h]=Array.isArray(radius)?(Array.isArray(radius[i])?radius[i]:[radius[i],radius[i]]):[radius,radius]
    const a=t*Math.PI*2
    const v=centers[i].clone().addScaledVector(axes[i][0],w*Math.sin(a)).addScaledVector(axes[i][1],h*Math.cos(a))
    return [v.x,v.y,v.z,.85+.15*Math.cos(a)]
  },metal)
}
