// All measurements are centimetres, relative to the gripping hand. The
// exporter bakes the transforms and tints into the hero's shared skin.
import {
  BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group,
  IcosahedronGeometry, Mesh, MeshStandardMaterial, TorusGeometry,
} from 'three'

const gold=0xffbf50, pale=0xffe49a, brass=0x995028, ink=0x23223c, jade=0x1edfb4
const silver=0xe6f7ff, rose=0xff7fa9, sides=[-1,1]

function part(parent,geometry,color,metal=true) {
  const material=new MeshStandardMaterial({
    color, metalness:metal?.58:.08, roughness:metal?.32:.46,
    vertexColors:geometry.hasAttribute('color'),
  })
  const obj=new Mesh(geometry,material)
  parent.add(obj)
  return obj
}

function rod(group,color,start,end,radius,top=radius,n=8) {
  const obj=part(group,new CylinderGeometry(top,radius,end-start,n),color)
  obj.position.y=(start+end)/2
  return obj
}

function jewel(group,color,x,y,z,w,h=w,d=w) {
  const obj=part(group,new IcosahedronGeometry(1),color,false)
  obj.scale.set(w,h,d)
  obj.position.set(x,y,z)
  return obj
}

// A spine with a lenticular cross section. Each row gives the XY centre,
// half-width, relief and optional Z offset. The edge has its own bright tint.
function blade(group,spine,edge,rows,metal=true) {
  const vertices=[],indices=[],colors=[]
  for(let i=0;i<rows.length;i++) {
    const [x,y,w,h,z=0]=rows[i]
    const a=rows[i-1]??rows[i],b=rows[i+1]??rows[i]
    const angle=Math.atan2(a[0]-b[0],b[1]-a[1])
    const dx=w*Math.cos(angle),dy=w*Math.sin(angle)
    vertices.push(x+dx,y+dy,z, x,y,z+h, x-dx,y-dy,z, x,y,z-h)
    for(const c of [edge,spine,edge,spine]) colors.push(...new Color(c).toArray())
    if(i===0) continue
    for(let j=0;j<4;j++) {
      const p=4*(i-1)+j,q=4*(i-1)+(j+1)%4
      indices.push(p,p+4,q, q,p+4,q+4)
    }
  }
  const t=vertices.length/3-4
  indices.push(0,1,2, 0,2,3, t,t+2,t+1, t,t+3,t+2)
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return part(group,g,0xffffff,metal)
}

function grip(g,start,end,radius=2.2,wrap=ink) {
  rod(g,wrap,start,end,radius)
  const rings=start< -14?[start+1,start+4,-7,7,end-3,end-1]:[start+1,end-1]
  for(const y of rings) {
    rod(g,gold,y-.6,y+.6,radius+.45)
  }
}

function sword(g) {
  grip(g,-12,12)
  jewel(g,gold,0,-13,0,3.8,5,3.8)
  blade(g,0x087785,0xabfff8,[[0,10,3.4,1.6],[0,24,5.1,2],[0,81,3.4,1.3],[0,99,.08,.05]],false)
  for(const s of sides) {
    // Twin dragons rising from the guard and jade inlays on both faces.
    blade(g,brass,pale,[[0,10,3.7,3.7],[s*7,9,2.6,2.5],[s*12,12,2.3,1.6],[s*14,18,.1,.08]])
    blade(g,gold,pale,[[0,11,4,3.5],[s*6,15,2.3,2.8],[s*7,21,1.2,1.5],[s*5,25,.1,.1]])
    blade(g,0x0f4264,silver,[[0,17,1.3,1,s*2],[0,30,2,.6,s*1.8],[0,76,.08,.15,s*1.5]])
    blade(g,gold,pale,[[0,9,.2,.2,s*3],[0,15,5,1.8,s*3],[0,32,.08,.1,s*2]])
    jewel(g,jade,0,15,s*4.5,3.4,5.5,2)
  }
  blade(g,0x179a90,jade,[[0,-16,1,1],[-4,-21,1.5,.9],[-5,-28,2,.8],[-12,-37,.15,.1]],false)
  jewel(g,jade,-3,-20,0,1.9)
}

function phoenix(g) {
  rod(g,0x4e1726,-12,12,2.1)
  rod(g,pale,-64,64,.39).position.x=22
  for(const s of sides) {
    blade(g,0x7e1426,gold,[[0,s*6,2.6,2.6],[-4,s*20,5,3.6],[-1,s*34,4.5,3],
      [9,s*47,3,2.4],[22,s*58,2.4,1.6],[22,s*64,1.8,1.3],[19,s*70,.1,.1]])
    blade(g,brass,pale,[[0,s*7,2.3,2.7],[-8,s*14,3.6,3.4],[-9,s*19,2,2],[-8,s*25,.1,.1]])
    // The feathers fan away from the string and have unequal tips.
    for(let i=0;i<4;i++) {
      const y=18+5*i
      blade(g,i%2===0?0xd72b17:gold,i%2===0?gold:pale,[
        [-6+i,s*y,1.3,2.5],[-11+3.7*i,s*(y+9),3.6,2.4],
        [-15+6.1*i,s*(y+16),2.7,1.6],[-16+9*i,s*(y+22+i*1.8),.1,.1],
      ])
    }
    for(const z of sides) {
      blade(g,gold,pale,[[0,s*7,.3,.3,2*z],[-4,s*18,4,1.8,3.2*z],[-2,s*30,.1,.1,3*z]])
      jewel(g,0xff3b12,-4,s*18,4.6*z,2.7,5,1.7)
    }
  }
}

function frost(g) {
  const center=new Group()
  center.position.y=33
  g.add(center)
  jewel(center,silver,0,0,0,7)
  for(let i=0;i<8;i++) {
    const axis=new Group()
    axis.rotation.z=i*Math.PI/4
    center.add(axis)
    const long=i%2===0
    blade(axis,long?0x2785f5:0x3061cd,0xebffff,
      [[0,1,2,4],[0,6,4,5],[0,long?21:15,.1,.1]],false)
    if(long) for(const s of sides) {
      blade(axis,0x64deff,silver,[[0,5,2,2],[3*s,9,1.6,1.8],[6*s,14,.1,.1]],false)
    }
    jewel(axis,long?0x85faff:0x438bff,0,long?24:18,0,1.1,1.9,1.1)
  }
  for(const s of sides) {
    jewel(center,0x5af4ff,0,0,6*s,4,4,7)
    jewel(center,silver,0,0,11*s,1.6,1.6,4)
  }
}

function hammer(g) {
  grip(g,-32,45,3.1,0x43262c)
  rod(g,brass,-35,-30,4.5,4.5)
  jewel(g,gold,0,-35,0,4.4,5,4.4)
  rod(g,gold,30,42,4.5,8)
  // Square striking faces with chamfered corners. Compress the centre so
  // the stone heads stand proud of the bronze collar.
  function block(x,width,r,color) {
    const end=rod(g,color,-width/2,width/2,r,r)
    const p=end.geometry.getAttribute('position')
    for(let j=0;j<p.count;j++) {
      p.setX(j,Math.max(-.81*r,Math.min(.81*r,p.getX(j))))
      p.setZ(j,Math.max(-.81*r,Math.min(.81*r,p.getZ(j))))
    }
    end.geometry.computeVertexNormals()
    end.position.set(x,54,0)
    end.rotation.z=Math.PI/2
  }
  block(0,50,16,ink)
  block(0,19,19,brass)
  for(const s of sides) {
    for(const [dist,w,r,color] of [[10,2,19,gold],[14,2,17,0xff8827],[20,8,20,0x402f3b],[23,2,21,gold],[27,6,22,ink],[31,2,18,brass]]) block(s*dist,w,r,color)
    for(const z of sides) {
      blade(g,brass,gold,[[0,54,3,2,z*17],[s*9,61,2,1,z*16],[s*17,63,.1,.1,z*16]])
      blade(g,0xff8220,gold,[[s*28,68,.1,.1,17*z],[s*25,59,1,.7,18*z],[s*29,55,1,.7,18*z],[s*26,43,.1,.1,17.9*z]],false)
    }
    blade(g,gold,pale,[[0,41,.1,.1,13*s],[0,54,11,3,17*s],[0,67,.1,.1,13*s]])
    jewel(g,0xff7e1a,0,54,20*s,6,8,2)
    jewel(g,0xffef7c,0,54,21.6*s,2,5,1)
  }
}

function dagger(g,s) {
  grip(g,-8,9,1.8)
  jewel(g,0xab79ec,0,-9,0,2.9,3.7,2.9)
  blade(g,0x7021bd,0xffdaff,[[0,9,3,1.7],[0,16,5.3,2.1],[s,28,5,2.1],
    [5*s,37,3,1.4],[14*s,48,.08,.08]],false)
  for(const sign of sides) {
    blade(g,0x684690,silver,[[0,9,3,3],[6*sign,11,2.7,2.3],[8*sign,17,.1,.1]])
    blade(g,0x2f0f4d,0xe1acff,[[0,10,3,1,2*sign],[0,19,3,1.7,2*sign],[3*s,32,.1,.1,1.7*sign]])
    jewel(g,0xe43dff,0,14,3*sign,2.8,4,2)
  }
}

function lotus(g) {
  // Two staggered whorls. Petal width is tangent to the flower and the
  // relief bends away from the palm as the corolla opens.
  for(let i=0;i<7;i++) {
    const row=new Group()
    row.rotation.y=i*2*Math.PI/7
    g.add(row)
    blade(row,0x07876d,0xc1ff9c,[[0,9,.8,.7,0],[0,10,5,2.2,8],[0,12,5.9,2,14],[0,18,.1,.1,20]],false)
    const petal=blade(row,0xffdc50,0xffffd1,[[0,10,1,.8,0],[0,15,6,2.4,6],[0,21,5,2,10],[0,27,.1,.1,13]],false)
    petal.rotation.y=Math.PI/7
    jewel(row,gold,0,21,4,1.2,2,1.2)
  }
  jewel(g,0xffffac,0,16,0,7,8,7)
}

function spear(g) {
  grip(g,-56,66,2.4,0x262454)
  rod(g,brass,-60,-54,1,3.4)
  rod(g,gold,51,65,3.3,6.5)
  blade(g,0x3948cb,0xccfaff,[[0,63,5,3],[0,79,9,3.3],[0,92,7,2.5],[0,116,.08,.08]])
  for(const s of sides) {
    blade(g,brass,pale,[[0,76,4,4],[s*7,72,4.2,3],[s*9,65,2.4,2.2],[s*12,56,.15,.1]])
    blade(g,gold,pale,[[s*5,70,3,2.8],[s*12,73,2,2],[s*16,81,.15,.1]])
    blade(g,0x29244c,gold,[[0,60,2,1,4*s],[0,69,6,3,4*s],[0,82,.1,.1,3*s]])
    jewel(g,0x207eff,0,70,6*s,3.6,6,2.6)
    blade(g,0xe3edff,0x87d9ff,[[0,78,1.1,.5,s*3],[2,86,1.3,.5,s*3],[-2,89,1,.5,s*2.5],[0,108,.1,.1,s*1]],false)
  }
  blade(g,0x2834a5,0x6aaaff,[[-2,55,1.4,2],[-8,48,4,1.5],[-8,36,3,.8],[-13,23,.1,.1]],false)
}

function crescent(g) {
  rod(g,0x842747,-16,16,2.1)
  const arc=[]
  for(let i=-10;i<=10;i++) {
    const theta=i*.195,r=30
    const taper=1-(i/10)**2
    arc.push([11-r*Math.cos(theta),r*Math.sin(theta),.12+6*taper,.08+2.4*taper])
  }
  blade(g,0xe33279,0xffebf3,arc,false)
  for(const s of sides) {
    blade(g,0x903551,pale,[[0,7*s,1.6,2.4],[0,16*s,5,3.5],[-4,23*s,3,2.5],[-11,24*s,1,2]])
    blade(g,gold,rose,[[3,13*s,.1,.1],[0,16*s,3,3],[3,22*s,1.6,2],[8,25*s,.1,.1]])
    for(const z of sides) {
      jewel(g,0xff488a,0,16*s,z*3.4,3.7,4,1.8)
      blade(g,0xbd5054,pale,[[0,16*s,1,.8,z*2],[-11,16*s,2.2,1,z*2],[-18,5*s,.1,.1,z*2.5]])
    }
  }
}

function axe(g) {
  grip(g,-35,66,2.8,0x411c27)
  jewel(g,gold,0,-36,0,4,6,4)
  rod(g,brass,41,73,6,4)
  for(const s of sides) {
    const cuttingEdge=[[16,33,.1,.1],[24,43,4,1.7],[29,56,5.7,2.5],[28,68,4.5,2.3],[22,79,.1,.1]]
    blade(g,0xb72915,0xffbb4d,cuttingEdge.map(([x,y,w,d])=>[s*x,y,w,d]),false)
    blade(g,0x341e30,brass,[[0,56,10,5],[s*13,57,8,4.7],[s*20,58,12,3.5],[s*26,59,17.5,2.3]])
    for(const z of sides) {
      blade(g,brass,gold,[[0,55,4,2,5*z],[s*11,62,2,1,4*z],[s*19,65,2,1,4*z],[s*25,73,.1,.1,z]])
      blade(g,brass,gold,[[0,57,3,3,6*z],[s*11,50,2,1.6,4*z],[s*20,46,.1,.1,2*z]])
      jewel(g,0xffd569,s*4,56,8*z,2.8,1.5,1.8).rotation.z=s*.42
    }
    blade(g,0x78231c,gold,[[0,43,.1,.1,s*5],[0,55,11,4,s*5],[0,65,7,2,s*5],[0,77,.1,.1,s*3]])
    jewel(g,0xff7519,0,52,9*s,2.3,4,1.7)
  }
}

function lantern(g) {
  part(g,new TorusGeometry(4.2,.85,5,12),gold)
  rod(g,gold,-9,-4,4,1)
  rod(g,0x116454,-16,-8,17,4,6)
  rod(g,gold,-17,-15,16,17.5,6)
  rod(g,0x26e7cf,-35,-17,12,13,6)
  rod(g,gold,-36,-34,13,13,6)
  rod(g,0x11796a,-40,-36,5,13,6)
  rod(g,gold,-42,-40,4,6,6)
  jewel(g,jade,0,-44,0,3)
  blade(g,brass,pale,[[0,-45,1,.9],[0,-49,2.2,1.5],[-4,-57,.3,.2]])
  for(let i=0;i<6;i++) {
    const post=new Group()
    post.rotation.y=i*Math.PI/3
    g.add(post)
    rod(post,gold,-35,-16,.84,.88,5).position.z=12.6
    blade(post,brass,pale,[[0,-8,.8,.8,3],[0,-13,1.1,1,11],[0,-15,1.4,1,17],[0,-12,.1,.1,19]])
    jewel(post,pale,0,-19,16,1.5,2,1.5)
    jewel(post,jade,0,-22,16,1.3,2,1.3)
    const inlay=blade(post,0xffef8c,0xffffed,[[0,-32,.1,.1,10.8],[0,-26,3,1,11],[0,-20,.1,.1,11.6]],false)
    inlay.rotation.y=Math.PI/6
  }
}

const accessories=[sword,phoenix,frost,hammer,dagger,lotus,spear,crescent,axe,lantern]
export function makeWeapon(id,side) {
  const g=new Group()
  if(side===-1||id===4) accessories[id](g,side)
  return g
}
