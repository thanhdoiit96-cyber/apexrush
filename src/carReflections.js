import {rainFinish} from './rainFinish.js'
import * as T from 'three/webgpu'
import {Fn,cubeTexture,pmremTexture,mix} from 'three/tsl'

// Layer 2 contains the sky, tunnel lining and coarse roadside scenery.
// Keep reflectors, vehicles, shadow lights and particles out of the capture.
export function carReflections(renderer,scene,car,quality,course){
 if(!quality)return null
 const target=new T.CubeRenderTarget(quality===2?192:64,{
  type:T.HalfFloatType,generateMipmaps:false,minFilter:T.LinearFilter
 })
 const camera=new T.CubeCamera(.22,2300,target)
 camera.layers.set(2)
 const filtered=pmremTexture(scene.environment)
 // Keep diffuse illumination and the rough base coat prefiltered. Only the
 // smooth specular lobes need the sharp moving image from the cube camera.
 const environment=Fn(builder=>{
  const level=builder.context.getTextureLevel()
  const weight=level.smoothstep(.065,.36).oneMinus().mul(.78)
  const local=cubeTexture(target.texture).level(0).rgb
  return mix(filtered,local.mul(course===0?2.3:1.12),weight)
 })()
 const rain=quality===2&&(course===0||course===7)?rainFinish():null
 const coated=new Set()
 car.traverse(o=>{
  const m=o.material
  if(!m?.isMeshPhysicalNodeMaterial||coated.has(m))return
  coated.add(m)
  m.envNode=environment
  rain?.apply(m)
 })
 const last=new T.Vector3()
 let ready=false,face=0,skip=false,refresh=0
 return {
  update(position,speed,tunnel,dt){
   rain?.update(speed,tunnel,dt)
   const travel=position.distanceToSquared(last)
   // After a respawn refresh all directions over six frames, including
   // when stationary. Only the hidden loading pass renders a full cube.
   if(ready&&travel>144)refresh=6
   if(!refresh&&ready&&travel<.09)return
   if(!refresh&&quality===1&&ready&&travel<100&&(skip=!skip))return
   camera.position.copy(position)
   camera.position.y+=.54
   last.copy(position)
   if(!ready){
    camera.update(renderer,scene)
    ready=true
    return
   }
   // Spread the six faces over successive frames during normal driving.
   camera.updateMatrixWorld()
   const previous=renderer.getRenderTarget()
   try{
    renderer.setRenderTarget(target,face)
    renderer.render(scene,camera.children[face])
    face=(face+1)%6
    if(refresh)refresh--
   }finally{
    renderer.setRenderTarget(previous)
   }
  },
  dispose(){rain?.dispose();target.dispose();filtered.dispose()}
 }
}
