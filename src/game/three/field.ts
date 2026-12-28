import {
  ACESFilmicToneMapping, DirectionalLight, HemisphereLight, EqualStencilFunc,
  IncrementStencilOp, OrthographicCamera, ShaderMaterial, SRGBColorSpace, WebGLRenderer,
} from 'three'
import { board } from '../art.ts'
import type { Mode } from '../map.ts'
import type { Effect, Point, Shot, Unit } from '../types.ts'
import { Surface } from './surface.ts'
import { SoftwareField } from './software.ts'
import { drawCombat } from './combat.ts'
import { drawGrove } from './grove.ts'
import { Batch } from './batch.ts'
import { drawActor } from './actors.ts'
import { HeroModels } from './heroModels.ts'
import { drawLandscape, drawStructure } from './structures.ts'

// Only the packaged ArkWeb host sets this on a DevEco virtual device. Its
// advertised GL surface can stay blank even after a successful context setup.
const requiresSoftware = () => import.meta.env?.MODE === 'harmony' &&
  document.documentElement.dataset.yunqRenderer === 'software'

// The board and the picking code share the same orthographic projection.
// Three's XZ plane is the board, positive Y is height. Derive the viewing
// direction from the actual projected axes instead of maintaining two angles.
export function aimCamera(camera:OrthographicCamera,center:Point,w:number,h:number,mode:Mode='duel') {
  const {project,unproject}=board[mode]
  const right=project(1,0).x, forward=project(0,1).x
  const elevation=Math.hypot(project(1,0).y,project(0,1).y)
  const horizontal=Math.sqrt(1-elevation*elevation)
  const p=unproject(center.x,center.y)
  camera.left=-w/2
  camera.right=w/2
  camera.top=h/2
  camera.bottom=-h/2
  camera.updateProjectionMatrix()
  camera.position.set(p.x-3000*horizontal*forward,3000*elevation,p.y+3000*horizontal*right)
  camera.lookAt(p.x,0,p.y)
}

type Sprite=Point & {u:Unit}
export type FieldFrame={
  mode:Mode, size:number, t:number, light:boolean, lowResolution:boolean, close:boolean, center:Point, w:number, h:number
  units:Sprite[], obscured:Unit[], shots:Shot[], effects:Effect[]
  focus?:Unit, hover?:Unit, watching:boolean
}

// Project each silhouette along the key light. Stencil a single
// shade, so overlapping parts never darken the same patch multiple times.
function planarShadow() {
  return new ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,
    stencilWrite:true,stencilRef:0,stencilFunc:EqualStencilFunc,stencilZPass:IncrementStencilOp,
    vertexShader:`
      void main() {
        vec4 world = instanceMatrix * vec4(position,1.);
        world.xz += world.y * vec2(.48,.38);
        world.y = 0.;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader:'void main(){gl_FragColor=vec4(.032,.094,.15,.31);}',
  })
}

export class ThreeField {
  readonly software:boolean
  private renderer:WebGLRenderer
  private camera=new OrthographicCamera(-1,1,1,-1,1,6200)
  private batch=new Batch()
  private lightBatch=new Batch(true)
  private heroModels=new HeroModels()
  private shadow=planarShadow()
  private lost:()=>void
  private surface?:Surface
  private cpu?:SoftwareField
  private keepWebGL=false
  private readonly desktop=matchMedia('(any-pointer: fine)')

  constructor(ground:HTMLCanvasElement,lost:()=>void) {
    const layer=document.createElement('canvas')
    layer.className='arena-3d'
    layer.setAttribute('aria-hidden','true')
    const gl=layer.getContext('webgl2',{alpha:false,antialias:true,depth:true,stencil:true})
    if(!gl||gl.isContextLost()) throw new Error('WebGL 2 unavailable')
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    this.software=requiresSoftware() || !!info && /SwiftShader|llvmpipe|softpipe|software rasterizer|Microsoft Basic Render/i.test(
      gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
    this.renderer=new WebGLRenderer({canvas:layer,context:gl,alpha:false,stencil:true})
    this.renderer.setClearColor(0x12445a)
    this.renderer.outputColorSpace=SRGBColorSpace
    this.renderer.toneMapping=ACESFilmicToneMapping
    this.renderer.toneMappingExposure=1.18
    this.renderer.autoClear=false
    this.renderer.debug.onShaderError=()=>{throw new Error('3D shader compilation failed')}
    const sun=new DirectionalLight(0xffedcd,2.18)
    sun.position.set(-.48,1,-.38)
    const fill=new DirectionalLight(0xd6f6ff,1.18)
    fill.position.set(.65,.55,.92)
    this.batch.scene.add(new HemisphereLight(0xe5f6ff,0x967cb3,1.64),sun,fill)
    // The browser may reclaim the detached GL canvas while the independent
    // CPU surface is active. Only a loss on the active backend ends 3D.
    this.lost=()=>{if(!this.cpu) lost()}
    layer.addEventListener('webglcontextlost',this.lost)
    ground.after(layer)
  }

  paint(canvas:HTMLCanvasElement,frame:FieldFrame) {
    const {mode,size,t,light,close,center,w,h,units,obscured,shots,effects,focus,hover,watching}=frame
    const {renderer,camera}=this
    // Even a duel stutters when a desktop software GL driver rasterizes
    // every instanced draw. Use the same depth-tested CPU path in all modes.
    if(this.software&&!this.keepWebGL&&!this.cpu) {
      try {
        this.cpu=new SoftwareField()
        this.cpu.canvas.className='arena-3d'
        this.cpu.canvas.dataset.backend='wasm'
        this.cpu.canvas.setAttribute('aria-hidden','true')
        renderer.domElement.replaceWith(this.cpu.canvas)
      } catch (error) {
        if(requiresSoftware()) throw error
        this.keepWebGL=true
      }
    }
    const batch=light?this.lightBatch:this.batch
    // On desktops simplify scenery first, leaving rigs and spells intact.
    // A software driver falling back to WebGL still needs its low-cost path.
    const fullActors=this.cpu!==undefined||(!this.software&&(size<10||this.desktop.matches))
    const effectsBatch=fullActors?this.batch:batch
    const {width,height}=canvas
    // Keep the HUD and picking independent of the 3D backing store. The CPU
    // path adjusts its supersampling separately, not its CSS resolution.
    const budget=this.cpu?2073600:frame.lowResolution?460000:light?920000:close?3100000:2100000
    const factor=Math.min(1,Math.sqrt(budget/(width*height)))
    const rw=Math.max(1,Math.round(width*factor)),rh=Math.max(1,Math.round(height*factor))
    aimCamera(camera,center,w,h,mode)
    batch.begin()
    if(effectsBatch!==batch) effectsBatch.begin()
    this.heroModels.beginFrame()
    const visible=(x:number,z:number,margin:number)=>{
      const p=board[mode].project(x,z)
      return Math.abs(p.x-center.x)<w/2+margin && Math.abs(p.y-center.y)<h/2+margin
    }
    drawLandscape(batch,mode,visible,t,light)
    drawGrove(batch,mode,visible,t,light)
    for(const u of obscured) if(visible(u.x,u.y,225)) drawStructure(batch,u,0,light,false)
    for(const {x,y,u} of units) {
      if(u.kind==='tower'||u.kind==='core') {
        if(!visible(u.x,u.y,225)) continue
        const behind=units.some(b=>b.u.kind==='hero'&&Math.abs(b.x-x)<78&&b.y<y&&b.y>y-165)
        drawStructure(batch,u,t,light,behind)
      } else if(u.hp>0) {
        if((u.kind==='minion'||u.kind==='ranged')&&!visible(u.x,u.y,85)) continue
        const detailed=fullActors || !light || u===focus
        if(u.kind==='hero'&&detailed&&this.heroModels.tryPose(u,t)) continue
        drawActor(batch,u,t,light)
      }
    }
    drawCombat(effectsBatch,shots,effects,t,light&&!fullActors)
    batch.upload()
    if(effectsBatch!==batch) effectsBatch.upload()
    if(this.cpu) {
      try {
        this.cpu.paint(frame,camera,batch.scene,effectsBatch.scene,this.heroModels.visibleScene(),rw,rh)
        return
      } catch {
        // Unsupported custom geometry or a memory limit must not end a match.
        this.cpu.canvas.replaceWith(renderer.domElement)
        this.cpu=undefined
        this.keepWebGL=true
        if(requiresSoftware() || renderer.getContext().isContextLost()) throw new Error('WebGL 2 unavailable')
      }
    }
    if(renderer.domElement.width!==rw||renderer.domElement.height!==rh) renderer.setSize(rw,rh,false)
    renderer.clear()
    this.surface??=new Surface(mode)
    this.surface.setView(center,w,h)
    this.surface.paint(renderer,camera,t,light,units,focus,hover,watching)
    if(!light) {
      batch.scene.overrideMaterial=this.shadow
      renderer.render(batch.scene,camera)
      batch.scene.overrideMaterial=null
    }
    renderer.render(batch.scene,camera)
    if(effectsBatch!==batch) renderer.render(effectsBatch.scene,camera)
    this.heroModels.render(renderer,camera)
  }

  dispose() {
    this.cpu?.canvas.remove()
    this.cpu=undefined
    const canvas=this.renderer.domElement
    canvas.removeEventListener('webglcontextlost',this.lost)
    canvas.remove()
    this.surface?.dispose()
    this.heroModels.dispose()
    this.batch.dispose()
    this.lightBatch.dispose()
    this.shadow.dispose()
    this.renderer.dispose()
    if(!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss()
  }
}
