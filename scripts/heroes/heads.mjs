import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial,
  OctahedronGeometry, SphereGeometry, Vector3,
} from 'three'

// Centimetres from the chin. The portrait studies determine the parting,
// silhouette, metal and jewel motifs of each coiffure.
const styles = [
  // hair, highlight, iris, gem, silk, part, tail reach, tail bias
  [0x96adce,0xf8fbff,0x048985,0x18e2c6,0x007b83, 0, 54,  5],
  [0x831332,0xff6344,0xf18c16,0xff681f,0xf02731,-1, 47, 13],
  [0x121c42,0x5275a5,0x296de4,0x388aff,0xb6e3ff,0, 57,  0],
  [0x281923,0x906757,0x8a451b,0xd52b1e,0xb62020,0,  0,  0],
  [0x380e56,0x9e51d9,0x9e24d8,0xe045ff,0x803acc,2, 49,-15],
  [0x201b23,0x6d5141,0xa4692d,0x8af68a,0xa2ecd0,0, 40,  8],
  [0x101129,0x494582,0x3867ff,0x3e80ff,0x4133be,-1,22, -5],
  [0xd3a5c4,0xffedf5,0xb9496a,0xff3d86,0xfa5991,0, 53,  1],
  [0x4e1925,0xaa4a36,0xd87713,0xff9526,0xdb301e,-1,26, -9],
  [0xb4b2bf,0xfffbee,0x00aaa5,0x47d8b3,0x24ad9d,0, 41,  0],
]

const sides = [-1,1]
export const skinTones=[
  0xe8ae8c,0xf9b394,0xfbd4c6,0xba7754,0xfac4bc,
  0xffc8a5,0xda9978,0xffc1b5,0xd68d68,0xffcfb5,
]
const mix = (a,b,f) => new Color(a).lerp(new Color(b),f)
const point = row => new Vector3(...row.slice(0,3))

// A continuous profile with indexed rings. The seam shares normals.
function rings(count, divisions, sample) {
  const xyz=[], colors=[], indices=[]
  for (let i=0;i<count;i++) for(let j=0;j<divisions;j++) {
    const a=2*Math.PI*j/divisions
    const [v,tint]=sample(i,Math.sin(a),Math.cos(a))
    xyz.push(v.x,v.y,v.z)
    colors.push(tint.r,tint.g,tint.b)
    const k=i*divisions+j, next=i*divisions+(j+1)%divisions
    if (i) indices.push(k-divisions,next-divisions,k,next-divisions,next,k)
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Parallel transport a flattened cross-section around the bends of a lock.
// Each row carries the centre, width radius, depth radius and highlight.
function sweep(rows, base, shine, across, resolution) {
  let width=new Vector3(...across)
  const frames=rows.map((row,i)=>{
    const axis=point(rows[Math.min(i+1,rows.length-1)]).sub(point(rows[Math.max(i-1,0)])).normalize()
    if(Math.abs(width.dot(axis))>.992) width.set(Math.abs(axis.x)<.9?1:0,0,Math.abs(axis.x)<.9?0:1)
    const normal=new Vector3().crossVectors(width,axis).normalize()
    width=new Vector3().crossVectors(axis,normal)
    return {width,normal,centre:point(row)}
  })
  return rings(rows.length,resolution,(i,s,c)=>{
    const {width,normal,centre}=frames[i]
    const [,,,w,d=w,v=.22]=rows[i]
    const pos=centre.clone().addScaledVector(width,s*w).addScaledVector(normal,c*d)
    return [pos,mix(base,shine,v*(.28+.72*c*c)).multiplyScalar(1-.25*s*s)]
  })
}

// Split each span of a flowing lock once with a Catmull-Rom midpoint.
// Keep chosen widths, colours and pointed ends under the artist's control.
function curve(rows) {
  return rows.flatMap((a,i)=>{
    if(i===rows.length-1) return [a]
    const prev=rows[i-1]??a, b=rows[i+1], next=rows[i+2]??b
    const mid=[0,1,2].map(k=>(9*(a[k]+b[k])-prev[k]-next[k])/16)
    return [a,[...mid,(a[3]+b[3])/2,((a[4]??a[3])+(b[4]??b[3]))/2,((a[5]??.22)+(b[5]??.22))/2]]
  })
}

export function makeHead(id) {
  const [hair,gleam,iris,gem,ribbon,part,reach,bias]=styles[id]
  const man=[0,3,6,8].includes(id)
  const skin=skinTones[id]
  const gold=[2,4].includes(id)?0xd0e3ff:id===7?0xffc7b5:0xffc359
  const ink=id===1?0x461220:id===7?0x7c3b57:id===4?0x33113e:0x251420
  const head=new Group()
  function mesh(geometry,color,metal=false,name='') {
    const material=new MeshStandardMaterial({
      color,vertexColors:!!geometry.attributes.color,metalness:metal?.6:0,roughness:metal?.32:.63,
    })
    const m=new Mesh(geometry,material)
    m.name=name
    head.add(m)
    return m
  }
  function oval(x,y,z,w,h,d,color,angle=0,metal=false,faceted=false) {
    const m=mesh(faceted?new OctahedronGeometry():new SphereGeometry(1,8,5),color,metal)
    m.position.set(x,y,z)
    m.scale.set(w,h,d)
    m.rotation.z=angle
    return m
  }
  const strand=(rows,across=[1,0,0],tail=false,n=6)=>
    mesh(sweep(rows[0][1]>7?curve(rows):rows,hair,gleam,across,n),0xffffff,false,tail?'TailLock':'Hair')
  const line=(rows,color,across=[0,1,0],metal=false,n=4)=>
    mesh(sweep(rows,color,color,across,n),0xffffff,metal)
  const jewel=(x,y,z,w,h,color,angle=0)=>oval(x,y,z,w,h,.73*w,color,angle,true,true)

  // Twin cheek planes, a narrower mandible and an inset eye line. Tint
  // selected loops around temples, lower lip and eyes to soften hard edges.
  const jaw=[1.1,.97,1.03,1.34,.93,1.06,1.18,.96,1.23,1.02][id]
  const sections=[
    [-.12,.1,.1,4.14,.72],[0,1.8*jaw,1.3,5.2,.86],[.65,3.2*jaw,3.3,4.4,.99],
    [2.8,5.1*jaw,5.8,2.45,1],[4.4,6*jaw,7.1,1.4,1.03],
    [7.5,7.5,8.9,.16,1],[9.1,7.9,9.1,-.05,1],
    [10.2,7.95,8.9,-.35,.86],[11.8,8,9.5,-.35,.98],
    [15.3,8.2,9.65,-.63,1],[18.7,7.6,8.45,-.65,.92],
    [21.3,5.5,6.3,-.7,.9],[22.4,.5,.5,-1,.85],
  ]
  mesh(rings(sections.length,20,(i,s,c)=>{
    const [y,w,d,z,t]=sections[i]
    const v=new Vector3(s*w,y,z+d*(c>0?Math.pow(c,.77):c))
    const blush=!man&&i===5&&c>.4?Math.abs(s)*.44:0
    return [v,mix(skin,0xfb7068,blush).multiplyScalar(t*(.76+.24*c))]
  }),0xffffff)
  // Nose bridge and tip. A fine dark seam separates the two lips.
  const shadow=mix(skin,0x6e2c23,.48)
  line([[0,12.3,8.6,.4,.4],[0,10.4,8.8,.73,.61],[0,7.1,9.7,1,.86],
    [0,6.55,9.6,1.35,.65],[0,6.13,9,.48,.3]],skin,[1,0,0],false,7)
  const lips=man?0x9b5044:id===5?0xde6844:0xc32f50
  const smile=id===5?.4:man?-.22:.08
  line([[-2.55,3.93+smile,8.16,.06],[-.84,4.11,8.57,.3,.46],[0,3.97,8.59,.25,.4],
    [.84,4.11,8.57,.3,.46],[2.55,3.93+smile,8.16,.06]],lips)
  line([[-2.25,3.9+smile,8.24,.05],[0,3.58,8.59,.41,.46],[2.25,3.9+smile,8.24,.05]],mix(lips,skin,.28))
  line([[-2.4,3.93+smile,8.23,.04],[0,3.87,9.04,.095],[2.4,3.93+smile,8.23,.04]],ink)
  for (const s of sides) {
    oval(8*s,8.9,.1,1.45,2.67,1,skin,-s*.29)
    oval(8.3*s,9,.84,.72,1.68,.45,shadow,-s*.29)
    const eyeH=[.91,1.06,1.14,.76,.94,1.24,.79,1.07,.79,1.16][id]
    const tilt=[.44,.62,.15,.65,.8,.05,.72,.48,.59,.26][id]
    const mid=10.06
    const outer=mid+tilt
    const eye=(rows,color,n=5)=>line(rows.map(([x,...rest])=>[s*x,...rest]),color,[0,1,0],false,n)
    eye([[1.26,9.68,8.65,.09],[2.5,mid,8.46,eyeH*.84,.5],
      [3.68,mid+.1,8.02,eyeH,.72],[5,outer,7.36,eyeH*.69,.4],[6.1,outer+.33,6.54,.065]],0xfff7ee,8)
    const irisR=eyeH*.91
    oval(3.52*s,10.2,8.59,irisR,irisR,.31,iris).rotation.y=s*.32
    oval(3.52*s,10.36,8.88,irisR*.54,irisR*.68,.145,ink).rotation.y=s*.32
    jewel(3.52*s-.24,10.53,9.06,.18,.21,0xfffaff)
    eye([[1.13,9.64,8.71,.05],[2.38,mid+eyeH*.74,8.93,.195,.24],
      [3.66,mid+eyeH,8.6,.28,.35],[5.14,outer+eyeH*.65,7.89,.32,.37],
      [6.31,outer+.45,6.81,.18],[7.27,outer+1.16,5.52,.025]],ink)
    eye([[3.89,mid-eyeH*.85,8.18,.04],[5.14,outer-eyeH*.53,7.65,.11],
      [6.23,outer+.45,6.72,.13]],ink)
    const h=man?.65:.39
    const lift=[.1,.3,.78,0,.2,1.18,0,.48,.12,.84][id]
    eye([[.86,11.7+lift,9.13,.09],[2.21,12.03+lift,9.03,h,.38],
      [4.91,12.7+tilt+lift*.47,7.97,h*.9,.36],[6.32,12.86+tilt,6.48,.22,.3],[7.37,12.36+tilt,4.5,.04]],ink)
    if(!man) {
      jewel(8.75*s,6.9,1.63,.8,1.2,gold)
      line([[s*8.75,6.38,1.6,.19],[s*9.38,2.9,1.85,.15]],gold,[1,0,0],true)
      jewel(s*9.38,2.4,1.85,.82,2.14,gem)
    }
  }
  if (id===3||id===8) {
    const thick=id===3
    for(const s of sides) {
      strand([[s*7.7,7.5,2,.36,.44],[s*7,3.14,4.5,thick?1.48:.72,1],
        [s*4.78,1.5,6.1,thick?2:1,1.24],[s*.4,thick?-2.84:-.6,7,.08]],
        [0,1,0])
      if(thick) strand([[0,5.24,8.84,.28],[s*2,4.91,8.59,.85,.68],
        [s*4,3.84,7.4,.75,.9],[s*5.1,1.14,6.7,.07]],[0,1,0])
    }
    for(const s of [-1,0,1]) strand([[s*2.58,2.5,7.5,.28],[s*2,.78,7.25,1.67,1.13],
      [s*1.68,thick?-2:-.4,6.88,thick?1.8:.75,.78],[s*1.7,thick?-5+Math.abs(s)*1.87:-1.1,6.6,.06]])
  }
  // The parting continues over the crown, with individually tapered locks
  // sweeping in opposite directions from the brow towards the knot.
  const bun=[3,6,7,9].includes(id)
  const loose=[2,7,9].includes(id)
  const storm=[3,6,8].includes(id)
  const tieHeight=id===2?18:24
  mesh(rings(7,16,(i,s,c)=>{
    const a=(1-i/6)*(.89+.91*(1-c))+.045
    return [new Vector3(9.36*s*Math.sin(a),12.45+11.6*Math.cos(a),10.98*c*Math.sin(a)-1),
      mix(hair,gleam,Math.pow(Math.cos(2*a),2)*.14)]
  }),0xffffff)
  for(const s of sides) {
    const left=s<0
    const curl=id===4&&left?4:storm&&left?2:0
    strand([[part,16.3,8.58,1.25,1],[s*3+part,18.4,9.1,2.36,1.82,.25],
      [s*6.46,17.21,8.22,2.6,1.75,.53],[s*8.18,13.91,5.25,1.68,1.69],
      [s*9.3,10.7,3.7,1,.94],[s*(10+curl),8.6-curl,4,.06]],
      [0,1,0])
    strand([[part,16.27,9,.32],[s*3+part,17.96,10.2,1.16,.93,.4],
      [s*5.74,16.73,9.6,.82,1,.62],[s*6.31,14,8.73,.48,.5],
      [s*(5.6+curl*.66),11.04-curl,8.25,.04]],[0,1,0],false,5)
    strand([[part,17.23,8.44,1.64],[s*2.5+part,21,7.72,2.75,1.38,.38],
      [s*4.3,23,4,3.01,1.66,.2],[s*3,24,-.48,2.84,1.39,.42],
      [s*1.2,tieHeight,-5.48,1.4]],[1,0,0])
    strand([[s*5.34,16.21,6.67,1],[s*7.5,18.8,4.63,3.08,1.97,.15],
      [s*8.5,18.4,-.56,3.8,1.74,.45],[s*7.2,16.4,-6.13,3.59,1.8],
      [s*3.2,tieHeight-2,-9,1.42,.92]],[0,1,0])
    strand([[s*7,16,5.09,1.53],[s*8.74,11.11,4.06,1.18,1.47,.38],
      [s*7.7,7.8,3.7,.63,.73],[s*(storm?11:8.25),storm?5:.5,3.48,.04]])
    if(!man) strand([[part,18.48,9.17,.29],[s*4.51+part,18.44,9.87,.68,.64,.43],
      [s*8.24,14.44,6.79,.92,.74,.26],[s*9.65,10.24,5.98,.67,.49,.62],
      [s*(id===4?12:9.61),7,6.22,.32,.29],[s*8.24,2.24,5.6,.04]],[0,1,0],false,4)
    strand([[s*8.8,15.53,1.6,1.54],[s*8.15,11.1,-4.67,3.34,2.44,.3],
      [s*6.85,6,-8.9,3.59,2.87],[s*7.81,2,-13.3,2.62,1.67],
      [s*(storm?14:9),-7,-18,.09]])
  }
  if(bun||id===2) {
    const y=id===2?20:id===9?24:26.2
    oval(0,y,-6,6.85,6,7.25,mix(hair,gleam,.1))
    for(const k of [-2,-1,0,1,2]) {
      strand([[k*1.41,y-4,-1.7,1],[k*2.24,y+2,.4-Math.abs(k),2.1,1.24,.44],
        [k*2.58,y+6.52-Math.abs(k),-4.88,2.15,1.66,.26],
        [k*2.41,y+4,-11.3,1.56,1.47,.56],[k*1.23,y-1.91,-13.2,.25]])
    }
  }
  // Separate locks give the lower edge a broken silhouette from overhead.
  // Wind carries the ends well behind the collar and the upper back.
  if(reach) {
    const roots=loose?5:4
    for(let k=0;k<roots;k++) {
      const u=2*k/(roots-1)-1, offset=u*(loose?6:3)
      const len=reach*(1-.27*Math.abs(u))+(k%2?2:-3)
      const y=loose?15:tieHeight
      const wave=3.7*Math.cos(k*1.5)
      strand([
        [offset,y-2,-6.24,3,3,.02],
        [offset*1.4+bias*.11,y+(loose?0:5.1)-Math.abs(u)*2,-11.8,4,3.79,.45],
        [offset*1.67+bias*.4,loose?8:20,-18.4,4.67,3.8,.15],
        [u*8+bias*.72,loose?-1:9,-22.7+wave,4.32,4.34,.4],
        [u*9+bias+wave,-len*.3,-25+wave,4.72,4.22,.14],
        [u*11+bias-wave,-len*.68,-31.7-wave,3.08,3.08,.46],
        [u*10+bias*.7,-len*.86,-33.3+wave,2,1.77,.28],
        [u*13+bias+wave,-len,-39.5+wave,.07],
      ],[1,0,0],true)
    }
  }
  const silkSide=[1,1,-1,-1,-1,1,1,1,-1,1][id]
  if(id!==8) for (const s of (id===9||id===7)?sides:[silkSide]) {
    for(let k=0;k<(id===9||id===7?1:2);k++) {
      const len=storm?27:40
      const y=loose?18:22
      mesh(sweep(curve([[s*4,y,-4,.62,.48],[s*11,y+1,-11,2.1,.42,.29],
        [s*(18+k*3),y-6-k*3,-18,2.54,.4,.15],
        [s*(18+k*6),y-15-k*6,-24,2.36,.38,.44],
        [s*(24+k*3),y-len*.69-k*6,-30,2.58,.32,.12],
        [s*(29-k*9),y-len-k*6,-38-k*9,.17,.1]]),ribbon,0xffffff,[0,1,0],5),
      0xffffff,false,'TailSilk')
    }
  }
  // Tiara on the two moon/ice casters, a carved jade comb on the lantern
  // bearer, phoenix feathers, gilded prongs and a general's plain circlet.
  const brow=id===7||id===2
  const y=brow?16.52:id===9?22.69:24.05
  const z=brow?10.84:id===9?6.33:2.62
  if(!brow) oval(0,23.7,-4.4,6.08,2.24,6.5,gold,0,true)
  if(id!==8) {
    for(const s of sides) {
      line(curve([[0,y-.32,z,.44],[s*4.9,y+.95,z-.65,.56],
        [s*(brow?9:6),y-(brow?0:1.2),z-5.1,.51],
        [s*4.5,y-2,z-10.11,.31]]),gold,[0,1,0],true)
      if(id===9) {
        for(let i=-1;i<=1;i++) {
          const dx=s*(19-1.7*i*i), dy=y+i*3.97
          line([[s*5.77,y-1,1,.42],[dx,dy,-.3,.2]],gold,[0,1,0],true)
          jewel(dx,dy,-.3,.99,1.15,gem)
        }
      } else if(id!==7) {
        const n=id===1?4:2
        for(let i=0;i<n;i++) {
          const size=id===1?1.35:1
          jewel(s*(2.61+1.81*i),y+1.26-i*.39,z-.27-i*.73,.96,
            size*(3.81-.28*i),gold,-s*(.42+i*.31))
        }
      }
    }
    jewel(0,y,z+.72,2.29,3.63,gold)
    jewel(0,y,z+1.94,1.57,2.83,gem)
    if (brow||id===9) jewel(0,13.93,9.89,.57,1.01,gem)
  }
  const blossoms=id===9||id===2?sides:id===5||id===1||id===7?[1]:id===4?[-1]:[]
  for(const s of blossoms) {
    const x=s*(id===2?10:9), h=id===2?18:id===7?24:20.8
    line([[s*4,h-3,-2,.49],[s*6,h-.4,2,.38],[x,h,4.13,.33]],gold,[0,1,0],true)
    for(let i=0;i<6;i++) {
      const a=i*Math.PI/3
      const tint=id===9?0xfff9eb:id===7?0xff86ac:id===5?0xc4e4a5:gold
      jewel(x+2.13*Math.sin(a),h+2.13*Math.cos(a),4.11,id===2?.9:1.4,id===2?3:2.34,tint,-a)
    }
    jewel(x,h,5.3,1.68,1.93,id===5?gold:gem)
  }
  return head
}
