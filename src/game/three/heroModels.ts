import {
  AnimationMixer, Box3, DirectionalLight, Group, HemisphereLight, LoopOnce,
  Mesh, Scene, SkinnedMesh, Texture,
  type AnimationAction, type AnimationClip, type Camera, type Material, type Object3D,
  type WebGLRenderer,
} from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Unit } from '../types.ts'

type Motion='idle'|'walk'|'attack'
type Template={root:Group,clips:Partial<Record<Motion,AnimationClip>>,scale:number,floor:number}
type Actor={
  anchor:Group,body:Group,root:Object3D,mixer:AnimationMixer,
  actions:Partial<Record<Motion,AnimationAction>>,active?:AnimationAction,
  lastTime:number,lastAttack:number,lastSeenFrame:number,
}

// Vite only includes models that actually exist. Until a hero has a model,
// there is no network request and the instanced procedural actor stays in use.
const files=(import.meta.env?import.meta.glob('/src/assets/models/hero-*.glb',{
  eager:true,query:'?url',import:'default',
}):{}) as Record<string,string>
const urls=new Map<number,string>()
for(const [path,url] of Object.entries(files)) {
  const match=path.match(/hero-(\d+)\.glb$/)
  if(match&&Number(match[1])<10) urls.set(Number(match[1]),url)
}

function findClips(clips:readonly AnimationClip[]):Template['clips'] {
  const named=clips.map(clip=>({clip,name:clip.name.toLowerCase()}))
  const pick=(pattern:RegExp)=>named.find(entry=>pattern.test(entry.name))?.clip
  return {
    idle:pick(/idle|breathe|stand|rest/),
    walk:pick(/walk|run|move|jog/),
    attack:pick(/attack|strike|slash|swing|cast|shoot/),
  }
}

// Three's stock shader fetches four bone matrices per vertex. Nearly all
// vertices in the bundled rigs use only one. Keep the original position,
// tangent and normal calculations, and every nonzero influence.
function skipUnusedBones(material:Material) {
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <skinbase_vertex>',`
      #ifdef USE_SKINNING
        mat4 boneMatX = getBoneMatrix(skinIndex.x);
        mat4 boneMatY = skinWeight.y == 0.0 ? boneMatX : getBoneMatrix(skinIndex.y);
        mat4 boneMatZ = skinWeight.z == 0.0 ? boneMatX : getBoneMatrix(skinIndex.z);
        mat4 boneMatW = skinWeight.w == 0.0 ? boneMatX : getBoneMatrix(skinIndex.w);
      #endif
    `)
  }
}

function release(root:Object3D) {
  const materials=new Set<Material>()
  const textures=new Set<Texture>()
  const geometries=new Set<Mesh['geometry']>()
  root.traverse(node=>{
    if(node instanceof SkinnedMesh) node.skeleton.dispose()
    if(!(node instanceof Mesh)) return
    geometries.add(node.geometry)
    for(const material of Array.isArray(node.material)?node.material:[node.material]) {
      materials.add(material)
      for(const value of Object.values(material)) if(value instanceof Texture) textures.add(value)
    }
  })
  for(const texture of textures) {
    texture.dispose()
    const image=texture.image
    if(typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap) image.close()
  }
  for(const material of materials) material.dispose()
  for(const geometry of geometries) geometry.dispose()
}

export class HeroModels {
  private readonly loader=new GLTFLoader()
  private readonly scene=new Scene()
  private readonly templates=new Map<number,Template>()
  private readonly pending=new Map<number,AbortController>()
  private readonly failed=new Set<number>()
  private readonly actors=new Map<Unit,Actor>()
  private disposed=false
  private frame=0
  private visible=0

  constructor() {
    const sun=new DirectionalLight(0xffedcd,2.18)
    sun.position.set(-.48,1,-.38)
    const fill=new DirectionalLight(0xd6f6ff,1.18)
    fill.position.set(.65,.55,.92)
    this.scene.add(new HemisphereLight(0xe5f6ff,0x967cb3,1.64),sun,fill)
  }

  beginFrame() {
    this.frame++
    this.visible=0
    for(const actor of this.actors.values()) {
      actor.anchor.visible=false
    }
  }

  // Synchronous by design: an asset still loading or unable to load leaves
  // this frame to the existing procedural renderer.
  tryPose(unit:Unit,time:number) {
    if(this.disposed||unit.kind!=='hero'||unit.hp<=0) return false
    const id=unit.hero
    if(!urls.has(id)) return false
    const template=this.templates.get(id)
    if(!template) {
      if(!this.failed.has(id)&&!this.pending.has(id)) this.load(id)
      return false
    }
    let actor=this.actors.get(unit)
    if(!actor) {
      actor=this.create(template,time)
      actor.root.traverse(node=>{if(node instanceof SkinnedMesh) node.userData.actor=unit})
      this.actors.set(unit,actor)
    }
    actor.lastSeenFrame=this.frame
    actor.anchor.visible=true
    actor.anchor.position.set(unit.x,0,unit.y)
    // The game's actors face local +X. glTF authoring convention is +Z.
    actor.anchor.rotation.y=-unit.facing
    const motion:Motion=unit.attackAnim>0?'attack':unit.moving?'walk':'idle'
    const action=actor.actions[motion]??actor.actions[unit.moving?'walk':'idle']
      ??actor.actions.idle??actor.actions.walk
    if(action!==actor.active) {
      actor.active?.fadeOut(.11)
      action?.reset().fadeIn(.11).play()
      actor.active=action
    } else if(action===actor.actions.attack&&unit.attackAnim>actor.lastAttack+.05) {
      action?.reset().play()
    }
    const elapsed=Math.max(0,Math.min(.2,time-actor.lastTime))
    actor.mixer.update(elapsed)
    actor.lastTime=time
    actor.lastAttack=unit.attackAnim
    const bob=!actor.actions[unit.moving?'walk':'idle']
      ?Math.sin(time*(unit.moving?14:3))*(unit.moving?2:1):0
    const strike=!actor.actions.attack&&unit.attackAnim>0
      ?Math.sin(Math.PI*Math.min(1,unit.attackAnim/.26)):0
    actor.body.position.y=template.floor+bob
    actor.body.rotation.z=-strike*.09
    this.visible++
    return true
  }

  render(renderer:WebGLRenderer,camera:Camera) {
    if(this.visible) renderer.render(this.scene,camera)
    this.visibleScene()
  }

  visibleScene() {
    // Matches have at most twenty heroes. Retain hidden actors briefly across
    // camera pans, then release their private skeletons and mixers.
    if(this.frame%120===0) for(const [unit,actor] of this.actors) {
      if(this.frame-actor.lastSeenFrame<=120) continue
      this.scene.remove(actor.anchor)
      actor.mixer.stopAllAction()
      actor.mixer.uncacheRoot(actor.root)
      actor.root.traverse(node=>{if(node instanceof SkinnedMesh) node.skeleton.dispose()})
      this.actors.delete(unit)
    }
    return this.scene
  }

  private create(template:Template,time:number):Actor {
    const root=cloneSkeleton(template.root)
    // The game already culls whole units. Animated hair, cloth and skinned
    // limbs can leave a submesh's bind-pose bounds near the screen edge.
    root.traverse(node=>{if(node instanceof Mesh) node.frustumCulled=false})
    const anchor=new Group(),body=new Group()
    body.add(root)
    body.scale.setScalar(template.scale)
    body.position.y=template.floor
    body.rotation.y=Math.PI/2
    anchor.add(body)
    this.scene.add(anchor)
    const mixer=new AnimationMixer(root)
    const actions:Actor['actions']={}
    for(const motion of ['idle','walk','attack'] as const) {
      const clip=template.clips[motion]
      if(!clip) continue
      const action=mixer.clipAction(clip)
      if(motion==='attack') {
        action.setLoop(LoopOnce,1)
        action.clampWhenFinished=true
        action.timeScale=Math.max(.25,clip.duration/.26)
      }
      actions[motion]=action
    }
    return {anchor,body,root,mixer,actions,lastTime:time,lastAttack:0,lastSeenFrame:this.frame}
  }

  private load(id:number) {
    const url=urls.get(id)
    if(!url) return
    const request=new AbortController()
    this.pending.set(id,request)
    // Models are self-contained GLBs. Fetch separately so leaving 3D can
    // cancel a large transfer before the glTF parser allocates GPU assets.
    void fetch(url,{signal:request.signal}).then(response=>{
      if(!response.ok) throw new Error('Hero model request failed')
      return response.arrayBuffer()
    }).then(data=>this.disposed?undefined:this.loader.parseAsync(data,'')).then((gltf:GLTF|undefined)=>{
      if(!gltf) return
      if(this.disposed) { release(gltf.scene); return }
      gltf.scene.traverse(node=>{
        if(node instanceof SkinnedMesh) {
          if(Array.isArray(node.material)) node.material.forEach(skipUnusedBones)
          else skipUnusedBones(node.material)
        }
      })
      const bounds=new Box3().setFromObject(gltf.scene)
      const height=bounds.max.y-bounds.min.y
      if(!Number.isFinite(height)||height<.01) {
        release(gltf.scene)
        this.failed.add(id)
        return
      }
      const scale=(id===3||id===8?126:118)/height
      this.templates.set(id,{
        root:gltf.scene,clips:findClips(gltf.animations),scale,floor:-bounds.min.y*scale,
      })
    }).catch(()=>{if(!this.disposed&&!request.signal.aborted) this.failed.add(id)})
      .finally(()=>this.pending.delete(id))
  }

  dispose() {
    if(this.disposed) return
    this.disposed=true
    for(const request of this.pending.values()) request.abort()
    this.pending.clear()
    for(const actor of this.actors.values()) {
      actor.mixer.stopAllAction()
      actor.mixer.uncacheRoot(actor.root)
      actor.root.traverse(node=>{if(node instanceof SkinnedMesh) node.skeleton.dispose()})
      this.scene.remove(actor.anchor)
    }
    this.actors.clear()
    for(const template of this.templates.values()) release(template.root)
    this.templates.clear()
    this.scene.clear()
  }
}
