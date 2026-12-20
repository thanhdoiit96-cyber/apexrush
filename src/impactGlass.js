import * as T from 'three/webgpu'
import {texture,uniform,screenUV,viewportTexture,uv,vec2,vec3} from 'three/tsl'
import {fracture,impactU} from './fracture.js'

const clamp=T.MathUtils.clamp
const smooth=T.MathUtils.smoothstep

// Each fragment samples the scene behind it. Only the two fracture meshes
// need a framebuffer copy, and only while damaged or priming the renderer.
function paneMaterial(map,side,background){
 const state=uniform(new T.Vector4()),light=uniform(new T.Vector3())
 const coords=vec2(side<0?uv().x:uv().x.oneMinus(),uv().y)
 const field=texture(map,coords).rgb.sub(128/255).mul(2)
 const ray=field.xy.mul(vec2(-side,1))
 const strength=ray.length().min(1)
 const lip=field.z
 const local=coords.sub(vec2(impactU,.5))
 const r=local.length()
 const radius=state.x,opacity=state.y,flash=state.z
 // Angular variation lets individual branches run ahead of the front.
 const direction=local.div(r.max(.002))
 const lag=direction.x.mul(21).add(direction.y.mul(15)).sin().mul(.135)
 const reveal=r.mul(lag.add(1)).sub(radius).smoothstep(-.046,.006).oneMinus()
 const coverage=lip.abs().mul(1.6).add(strength.mul(.77)).saturate()
 const core=r.smoothstep(.008,.092).oneMinus()
 const crush=r.smoothstep(.002,.034).oneMinus()
 const glow=core.mul(.13).add(crush.mul(.38)).add(flash.mul(r.smoothstep(.015,.235).oneMinus()))
 const deviation=strength.mul(.35).add(core).add(.24)
 const shift=ray.mul(vec2(state.w,1)).mul(deviation).mul(.012).mul(opacity)
 const through=background.sample(screenUV.add(shift).clamp(.001,.999)).rgb
 const incident=through.dot(vec3(.2126,.7152,.0722)).min(2)
 const glint=ray.dot(light.xy).abs().min(1).pow(6).mul(1.36)
 const edgeLight=glint.add(.15).mul(strength).mul(.55)
 const white=lip.max(0).mul(1.76).add(edgeLight).add(glow)
 // Pick up the actual hue of signs and headlights in the fracture lips.
 const tint=vec3(.78,.936,1).mul(light.z.add(incident.mul(.36))).add(through.min(2).mul(.39))
 const transmitted=through.mul(lip.min(0).mul(.93).add(1)).mul(white.mul(.68).oneMinus().saturate())
 const material=new T.MeshBasicNodeMaterial({transparent:true,depthWrite:false,fog:false})
 material.colorNode=transmitted.add(tint.mul(white))
 const edge=coords.sub(.5).abs()
 const taper=edge.x.max(edge.y).smoothstep(.43,.5).oneMinus()
 material.opacityNode=coverage.add(glow.mul(.44)).saturate().mul(reveal).mul(opacity).mul(taper)
 material.fractureMap=map
 return {material,state,light}
}

export function collisionLens(){
 let panes=[],previous=0,lastWreck=null,lastContact=null,windshield,scene,camera,sun,night
 const axis=new T.Vector3(),inverse=new T.Quaternion()
 const visibility=new T.Vector2()
 let background
 function mount(glass,world,eye,renderer,id){
  windshield=glass;scene=world;camera=eye
  sun=world.children.find(o=>o.isDirectionalLight)
  night=id===0||id===2
  // Both sides of the windscreen refract the same clean frame. Sampling
  // one node shares its capture even when both sides are damaged.
  background=viewportTexture(screenUV,null,new T.FramebufferTexture())
  panes=[-1,1].map(side=>{
   const map=new T.CanvasTexture(fracture(Math.random()*4294967296))
   map.anisotropy=4
   renderer.initTexture(map)
   const {material,state,light}=paneMaterial(map,side,background)
   const mesh=new T.Mesh(new T.PlaneGeometry(),material)
   mesh.name='Windshield fracture'
   mesh.visible=false
   mesh.frustumCulled=false
   mesh.renderOrder=130
   mesh.userData.standby=true
   scene.add(mesh)
   return {side,mesh,state,light,remaining:0,opacity:0}
  })
 }
 function position(p,inside){
  const {mesh,side,size,y}=p
  const parent=inside?windshield:scene
  if(mesh.parent!==parent)parent.add(mesh)
  if(inside){
   // The laminated pane follows head motion and stays behind the wiper,
   // A-pillars and instrument panel, including centre-seat cars.
   mesh.scale.set(.925*size,.685*size,1)
   const x=(side<0?-.29:.395)*Math.min(1,camera.aspect*1.12)-windshield.position.x
   mesh.position.set(x-side*(.5-impactU)*mesh.scale.x,.35+(y-.5)*.47,-.014)
   mesh.quaternion.identity()
  }else{
   const z=.18,h=2*z/camera.projectionMatrix.elements[5],w=h*camera.aspect
   const span=Math.min(.7*w,1.14*h)*size
   mesh.scale.set(span,span,1)
   mesh.position.set(side*(.5*w-span*.5),(y-.5)*h,-z)
   mesh.position.applyQuaternion(camera.quaternion).add(camera.position)
   mesh.quaternion.copy(camera.quaternion)
  }
 }
 function strike(car,wreck,speed){
  const side=(wreck?car.wreck.side:car.collision?.side)??car.impactSide
  const right=side?side>0:panes[0].remaining>panes[1].remaining
  const p=panes[right?1:0]
  const force=wreck?1:clamp(.32*car.hit+.68*(speed-9)/17,.18,1)
  const active=p.remaining>0
  if(!active){
   p.y=.37+.29*Math.random()
   p.size=.83+.17*force
   p.mesh.visible=true
  }
  p.startRadius=active?p.radius:.024
  p.reach=Math.min(.77,Math.max(.18+force*.52,active?p.reach+.11:0))
  p.duration=Math.max(p.remaining,2.65+force*2.15)
  p.remaining=p.duration
  p.peak=Math.max(p.opacity,.68+force*.32)
  p.force=force
 }
 function update(dt,car,enabled,inside=false,tunnel=0,preview=false){
  visibility.set(0,0)
  if(!enabled||!car){
   for(const pane of panes){
    pane.remaining=pane.opacity=0
    pane.mesh.visible=false
    pane.state.value.set(0,0,0,1)
   }
   previous=car?.hit??0;lastWreck=car?.wreck;lastContact=car?.collision
   return
  }
  if(!panes.length)return
  const wreck=car.wreck&&car.wreck!==lastWreck
  const hit=car.hit>previous||car.collision&&car.collision!==lastContact
  previous=car.hit;lastWreck=car.wreck;lastContact=car.collision
  const speed=car.collision?.speed??car.impactSpeed
  if(wreck||hit&&(speed>11||car.hit>.84))strike(car,wreck,speed)
  if(!panes[0].remaining&&!panes[1].remaining&&!preview)return
  axis.subVectors(sun.position,sun.target.position).normalize().applyQuaternion(inverse.copy(camera.quaternion).invert())
  for(const p of panes){
   if(p.remaining<=0){
    if(preview){p.y=.5;p.size=1;position(p,false)}
    continue
   }
   p.remaining=Math.max(0,p.remaining-dt)
   const age=p.duration-p.remaining
   const fade=smooth(p.remaining,0,p.duration-.65)
   p.opacity=p.peak*fade
   p.mesh.visible=p.remaining>0
   const split=.72*smooth(age,0,.076)+.28*smooth(age,.079,.21)
   p.radius=(p.startRadius+(p.reach-p.startRadius)*split)*(.38+.62*fade)
   p.state.value.set(p.radius,p.opacity,p.force*Math.exp(-age*22),1/camera.aspect)
   visibility.setComponent(p.side<0?0:1,p.opacity)
   p.light.value.set(axis.x,axis.y,(night?.62:.92)*(1-.55*tunnel))
   position(p,inside)
  }
  return visibility
 }
 update.mount=mount
 update.unmount=()=>{
  background?.value.dispose()
  panes=[];windshield=scene=camera=sun=background=null
 }
 update.panes=()=>panes
 return update
}
