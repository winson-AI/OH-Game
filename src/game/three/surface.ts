import {
  CanvasTexture, Color, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, LinearFilter, Matrix4,
  Mesh, PlaneGeometry, Scene, ShaderMaterial, type OrthographicCamera, type WebGLRenderer,
} from 'three'
import { board } from '../art.ts'
import { terrainAtlas, terrainBounds } from '../terrain.ts'
import { coastRadius, duelMiddle, duelWidth, height, paths, width, type Mode } from '../map.ts'
import type { Point, Unit } from '../types.ts'

function ramp(x:number) { return Math.max(0,Math.min(1,x)) }

// The navigable floor stays at Y=0 to preserve ground picking. The island
// shelves drop toward the sea. Keep the three bridges and camp pads dry.
export function surfaceAt(mode:Mode,x:number,z:number) {
  const team=mode==='team'
  const edge=team?Math.min(x,width-x,z-96,height-96-z,coastRadius+70-Math.abs(x-width/2)-Math.abs(z-height/2)):Math.min(x,duelWidth-x,z-114,886-z)
  const sea=ramp(-edge/90)
  let river=0
  if(team) {
    river=ramp((182-Math.abs(x-width/2-25*Math.sin(z*.014)))/42)
    for(const lane of paths) river*=ramp((Math.abs(z-lane[3].y)-151)/45)
    river*=ramp((Math.min(Math.abs(z-980),Math.abs(z-2220))-146)/59)
  } else {
    river=ramp((115-Math.abs(x-duelMiddle))/38)*ramp((Math.abs(z-500)-187)/45)
  }
  return {y:-sea*45,water:Math.max(sea,river)}
}

export function surfaceGeometry(mode:Mode) {
  const b=terrainBounds[mode]
  const geo=new PlaneGeometry(b.width,b.height,Math.ceil(b.width/36),Math.ceil(b.height/36))
  const {position,uv}=geo.attributes
  const water=new Float32Array(position.count)
  for(let i=0;i<position.count;i++) {
    const u=uv.getX(i),v=uv.getY(i)
    const p=board[mode].unproject(b.x+u*b.width,b.y+(1-v)*b.height)
    const f=surfaceAt(mode,p.x,p.y)
    // Preserve coverage when panning to the uppermost edge of the atlas.
    position.setXYZ(i,p.x,f.y*Math.min(1,(1-v)*45),p.y)
    water[i]=f.water
  }
  geo.setAttribute('water',new Float32BufferAttribute(water,1))
  geo.computeVertexNormals()
  return geo
}

// PlaneGeometry orders its two triangles per cell in rows. The atlas grid
// already follows the camera axes, even on the rotated three-lane map.
// Copy only visible row spans and keep a single indexed draw. Snap to tiles
// so following a hero doesn't upload an index buffer on every small pan.
export function terrainWindow(geometry:PlaneGeometry,mode:Mode) {
  const {widthSegments:cols,heightSegments:rows}=geometry.parameters
  const bounds=terrainBounds[mode]
  const dx=bounds.width/cols,dy=bounds.height/rows
  const index=geometry.index!.setUsage(DynamicDrawUsage)
  const source=index.array.slice()
  const tile=4
  let left=-1,top=-1,right=-1,bottom=-1
  return (center:Point,w:number,h:number)=>{
    const x=center.x-bounds.x,y=center.y-bounds.y
    // The orthographic projection shifts the coast and waves vertically by
    // at most (45 + 2.2) * 0.6 pixels in atlas space. Include a full cell.
    const l=Math.max(0,Math.floor((x-w/2-1)/(tile*dx))*tile)
    const r=Math.min(cols,Math.ceil((x+w/2+1)/(tile*dx))*tile)
    const t=Math.max(0,Math.floor((y-h/2-dy)/(tile*dy))*tile)
    const b=Math.min(rows,Math.ceil((y+h/2+dy)/(tile*dy))*tile)
    if(l===left&&r===right&&t===top&&b===bottom) return
    left=l; right=r; top=t; bottom=b
    let count=0
    if(r>l) for(let row=t;row<b;row++) {
      const start=(row*cols+l)*6,end=(row*cols+r)*6
      index.array.set(source.subarray(start,end),count)
      count+=end-start
    }
    geometry.setDrawRange(0,count)
    index.clearUpdateRanges()
    if(count) {
      index.addUpdateRange(0,count)
      index.needsUpdate=true
    }
  }
}

function floor(mode:Mode) {
  const atlas=new CanvasTexture(terrainAtlas(mode))
  atlas.generateMipmaps=false
  atlas.minFilter=LinearFilter
  return new Mesh(surfaceGeometry(mode),new ShaderMaterial({
    uniforms:{atlas:{value:atlas},clock:{value:0},motion:{value:1}},
    vertexShader:`
      attribute float water;
      uniform float clock, motion;
      varying vec2 tex;
      varying float glint, shade;
      void main() {
        float wave = sin(dot(position.xz,vec2(.037,.073))+clock*2.2)
                   + sin(dot(position.xz,vec2(-.081,.17))-clock*1.6);
        float current=water*motion;
        vec3 p = position;
        p.y += current*wave*1.1;
        tex = uv + current*vec2(wave*.00032,cos(position.x*.09+clock)*.00062);
        glint = current*(wave*.025+smoothstep(1.38,2.,wave)*.16);
        shade = clamp(dot(normal,vec3(-.35,1.,-.24)),.62,1.1);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      varying vec2 tex;
      varying float glint, shade;
      void main() {
        vec3 painted=texture2D(atlas,tex).rgb;
        gl_FragColor=vec4(painted*shade+glint*vec3(.47,.91,1.),1.);
      }`,
  }))
}

// One plane per visible unit, in a single GPU submission. Contact shadows
// and team rings sit below feet and behind architecture even in close-up.
function markers(capacity:number) {
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`
      varying vec2 offset;
      varying vec3 tint;
      void main() {
        offset=uv*2.-1.;
        tint=instanceColor;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying vec3 tint;
      void main() {
        float d=length(offset);
        float a=.57*(1.-smoothstep(.16,.82,d));
        float ring=step(.01,dot(tint,tint))*(1.-smoothstep(.022,.06,abs(d-.91)));
        gl_FragColor=vec4(mix(vec3(.025,.08,.13),tint,ring),max(a,.94*ring));
      }`,
  })
  const mesh=new InstancedMesh(new PlaneGeometry().rotateX(-Math.PI/2),material,capacity)
  mesh.frustumCulled=false
  return mesh
}

export class Surface {
  private scene=new Scene()
  private land:ReturnType<typeof floor>
  readonly setView:ReturnType<typeof terrainWindow>
  private marks=markers(128)
  private pose=new Matrix4()
  private tint=new Color()

  constructor(mode:Mode) {
    this.land=floor(mode)
    this.setView=terrainWindow(this.land.geometry,mode)
    this.scene.add(this.land,this.marks)
  }

  paint(renderer:WebGLRenderer,camera:OrthographicCamera,time:number,light:boolean,units:readonly {u:Unit}[],
    focus:Unit|undefined,hover:Unit|undefined,watching:boolean) {
    const uniforms=this.land.material.uniforms
    uniforms.clock.value=time
    uniforms.motion.value=light?0:1
    if(units.length>this.marks.instanceMatrix.count) {
      this.releaseMarks()
      this.marks=markers(units.length*2)
      this.scene.add(this.marks)
    }
    const mesh=this.marks
    mesh.count=0
    for(const {u} of units) {
      if(u.hp<=0) continue
      const selected=focus===u||hover===u
      const d=selected?(u.radius+13)*2.2:u.kind==='hero'?70:u.radius*3.2
      const color=selected?(watching?0xffdf75:hover===u?0xff6636:0x53ffe1)
        :u.kind==='hero'?(u.team===0?0x5fdcff:0xff5a54):0
      mesh.setMatrixAt(mesh.count,this.pose.makeScale(d,1,d).setPosition(u.x,0,u.y))
      mesh.setColorAt(mesh.count++,this.tint.setHex(color).convertLinearToSRGB())
    }
    mesh.visible=mesh.count>0
    if(mesh.visible) {
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor!.needsUpdate=true
    }
    renderer.render(this.scene,camera)
  }

  private releaseMarks() {
    this.scene.remove(this.marks)
    this.marks.geometry.dispose()
    this.marks.material.dispose()
    this.marks.dispose()
  }

  dispose() {
    this.releaseMarks()
    this.land.material.uniforms.atlas.value.dispose()
    this.land.material.dispose()
    this.land.geometry.dispose()
    this.scene.clear()
  }
}
