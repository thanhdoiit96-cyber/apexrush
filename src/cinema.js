import * as T from 'three/webgpu'
import {pass,uniform,vec2,vec3,vec4,uv,mix,float,renderOutput,rtt} from 'three/tsl'
import {fxaa} from 'three/addons/tsl/display/FXAANode.js'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {ao} from 'three/addons/tsl/display/GTAONode.js'
import {aerialPerspective} from './aerial.js'
import {exhaustPoint} from './nitro.js'

// All light transport is accumulated in scene-linear HDR before the renderer's ACES transform.
export function cinema(renderer,scene,camera,id,quality){
 if(!quality)return {draw:()=>renderer.render(scene,camera),dispose(){}}
 const studio=id<0,night=id===0||id===2
 const pipe=new T.RenderPipeline(renderer)
 const postAA=!studio&&quality===1
 const layer=pass(scene,camera,{samples:postAA?0:4})
 const color=layer.getTextureNode('output')
 const depth=layer.getTextureNode('depth')
 const bloomPass=bloom(color.min(4),studio?.108:night?.235:.117,.36,.91)
 // The city has broad light halos. Blur them at lower resolution while
 // preserving full-resolution light sources, lettering and rain streaks.
 if(id===0){
  bloomPass.setResolutionScale(quality===2?.4:.32)
  bloomPass.strength.value=.20
 }
 const ambient=ao(depth,null,camera)
 ambient.resolutionScale=studio&&quality===2?1:studio||quality===2?.75:.5
 ambient.samples.value=quality===2?(studio?24:16):9
 ambient.radius.value=studio?.34:.83
 ambient.thickness.value=studio?.42:1.5
 const occ=ambient.getTextureNode().r
 const travel=uniform(new T.Vector3()),basis=uniform(new T.Matrix3()),lens=uniform(new T.Vector2())
 const viewRotation=new T.Matrix3()
 const tail=[uniform(new T.Vector2()),uniform(new T.Vector2())],heat=uniform(0),pulse=uniform(0),aspect=uniform(1)
 const projected=new T.Vector3()
 const air=studio?null:aerialPerspective(scene,id,quality,layer,basis,lens)
 const damage=uniform(new T.Vector2())
 const off=uv().sub(vec2(.5,.52))
 const r2=off.dot(off)
 let image=color.rgb
 if(studio){
  // A shallow focal plane behind the rear axle separates the workbenches
  // from the paintwork. Only distant pixels receive the aperture samples.
  const blur=layer.getViewZNode().negate().smoothstep(9.5,16).mul(.0036)
  const radius=vec2(blur.div(aspect),blur)
  const taps=quality===2?14:8
  for(let i=0;i<taps;i++){
   const a=i*2.399963,r=Math.sqrt((i+.5)/taps)
   const sample=uv().add(radius.mul(vec2(r*Math.cos(a),r*Math.sin(a))))
   image=image.add(color.sample(sample).rgb)
  }
  image=image.div(taps+1)
 }else{
  // Project a short physical exposure back along the road tangent. Nearby
  // lane stripes cross more pixels than the skyline. Suppress the shutter
  // over the cockpit, chase car and cracked areas of the windscreen.
  const cracks=mix(damage.x,damage.y,uv().x.smoothstep(.46,.54))
  const depthM=layer.getViewZNode().negate().max(.01)
  const aperture=r2.smoothstep(.085,.25).mul(depthM.smoothstep(1.9,3.6)).mul(cracks.oneMinus())
  const flow=uv().sub(.5).mul(travel.z).sub(travel.xy.div(lens))
  const step=flow.mul(aperture).div(depthM.add(travel.z).max(flow.length().mul(56)))
  // Project the exhausts every frame so the refraction follows steering, flight and all three cameras.
  const envelope=node=>uv().sub(node).mul(vec2(aspect,.72)).length().smoothstep(.006,.058).oneMinus()
  const shimmer=uv().y.mul(234).sub(pulse.mul(21)).sin().mul(uv().x.mul(263).add(pulse.mul(9)).cos())
  let shift=envelope(tail[0]).add(envelope(tail[1])).mul(heat)
  if(id===1||id===5){
   const air=layer.getViewZNode().negate().smoothstep(34,138)
   shift=shift.add(air.mul(uv().y.sub(.46).abs().smoothstep(.03,.15).oneMinus()).mul(.0016))
  }
  const refract=vec2(shimmer,shimmer.mul(.66)).mul(shift)
  const taps=quality===2?7:4
  image=color.sample(uv().add(refract)).rgb
  for(let i=1;i<taps;i++)image=image.add(color.sample(uv().sub(step.mul(i/(taps-1)))).rgb)
  image=image.div(taps)
 }
 image=image.mul(mix(float(studio?.34:.41),float(1),occ))
 if(air)image=air.composite(image)
 const hdr=image.add(bloomPass.rgb)
 const lum=hdr.dot(vec3(.2126,.7152,.0722))
 // Apply contrast to luminance in linear light. Preserve hue on bright paint
 // and keep dark trim legible before the display's ACES shoulder.
 const grade=mix(vec3(.94,.992,1.045),vec3(1.046,1.014,.976),lum.smoothstep(.028,.68))
 const contrast=lum.add(.018).div(.198).pow(studio?.074:.052).clamp(.86,1.085)
 const film=mix(vec3(lum),hdr,studio?.998:.97).mul(grade).mul(contrast).mul(r2.mul(-.48).add(1))
 const output=vec4(film,1)
 const display=postAA?rtt(renderOutput(output,renderer.toneMapping,renderer.outputColorSpace),null,null,
  {depthBuffer:false,type:T.UnsignedByteType}):null
 pipe.outputColorTransform=!postAA
 pipe.outputNode=postAA?fxaa(display):output
 return {
  draw(p,tunnel,ground,outlets,tick,slow=0,cracks,road){
   aspect.value=camera.aspect
   if(!studio){
    camera.updateMatrixWorld()
    air.update(camera,ground,tunnel)
    pulse.value=tick
    const flow=outlets?.[0]?.userData
    heat.value=flow&&!p.wreck
      ? .001*p.throttle+.0024*flow.pressure+.0017*flow.burst : 0
    for(let i=0;i<2&&flow;i++){
     const jet=outlets[i*(outlets.length-1)]
     exhaustPoint(jet,projected,.26+.18*jet.userData.power,.035).project(camera)
     tail[i].value.set(.5+.5*projected.x,.5-.5*projected.y)
    }
    basis.value.setFromMatrix4(camera.matrixWorld)
    lens.value.set(2/camera.projectionMatrix.elements[0],-2/camera.projectionMatrix.elements[5])
    if(cracks)damage.value.copy(cracks)
    else damage.value.set(0,0)
    if(road){
     const lateral=T.MathUtils.clamp(p.lateral||0,-p.speed,p.speed)
     const forward=Math.sqrt(p.speed*p.speed-lateral*lateral)
     const velocity=travel.value.copy(road.forward).multiplyScalar(forward).addScaledVector(road.right,lateral)
     velocity.applyMatrix3(viewRotation.setFromMatrix4(camera.matrixWorldInverse))
     velocity.z=Math.max(0,-velocity.z)
     velocity.multiplyScalar((p.nitro?.008:.0045)*(1-.9*slow))
    }else travel.value.set(0,0,0)
   }
   pipe.render()
  },
  dispose(){display?.dispose();air?.dispose();pipe.dispose();ambient.dispose();bloomPass.dispose();layer.dispose()}
 }
}
