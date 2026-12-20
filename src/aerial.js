import * as T from 'three/webgpu'
import {airFields} from './daylight.js'
import {Fn,If,Loop,rtt,lightShadowMatrix,texture,uniform,vec2,vec3,vec4,uv,mix,float,screenSize} from 'three/tsl'

// Near-field extinction per metre, vertical falloff, forward lobe,
// headlight scattering. The scene's exponential fog continues beyond it.
const profiles=[
 [.00128,.10,.51,.009], [.00063,.13,.67,.003], [.00204,.063,.49,.014],
 [.00112,.102,.62,.004], [.00081,.09,.54,.004], [.00166,.084,.58,.007],
 [.00069,.086,.59,.004], [.00292,.075,.48,.012],
 [.00139,.067,.62,.005], [.00092,.082,.64,.004], [.0007,.094,.57,.003]
]

export function aerialPerspective(scene,id,quality,layer,basis,lens){
 const [extinction,falloff,g,beam]=profiles[id]
 const air=airFields.get(scene)
 const clouds=air?.clouds
 const drift=clouds&&uniform(clouds.drift)
 const terrainHaze=id===7||id===8||id===9
 const shaftsFromClouds=clouds&&quality===2&&id!==0&&id!==2
 const solarSlope=shaftsFromClouds&&uniform(new T.Vector2(air.bearing.x,air.bearing.z).divideScalar(air.bearing.y))
 const sun=scene.children.find(o=>o.isDirectionalLight)
 const direction=uniform(new T.Vector3()),origin=uniform(new T.Vector3())
 const altitude=uniform(0),sky=uniform(new T.Color()),direct=uniform(new T.Color())
 const power=uniform(1),moisture=uniform(1)
 const lamps=scene.children.filter(n=>n.isSpotLight).slice(0,2).map(light=>({
  light,position:uniform(new T.Vector3()),axis:uniform(new T.Vector3()),strength:uniform(0)
 }))
 // The rainy skyline has soft haze. Keep the full beam sample count and
 // depth-aware reconstruction at the edges of cars and tunnel fixtures.
 const scale=id===0?(quality===2?.4:.28):quality===2?.5:.333
 const steps=quality===2?18:10
 const ray=basis.mul(vec3(uv().sub(.5).mul(lens),-1))
 const range=layer.getViewZNode().negate().mul(ray.length()).min(290)
 const axis=ray.normalize()
 // Integrate extinction, illuminated column and dipped beams separately.
 // The sun's existing depth map supplies occlusion from the actual scenery.
 const march=Fn(()=>{
  const column=float(0).toVar(),lit=float(0).toVar(),shafts=float(0).toVar()
  const jitter=uv().mul(screenSize).dot(vec2(.06711056,.00583715)).fract().mul(52.982).fract()
  const shadow=sun.shadow.map?.depthTexture
  Loop(steps,({i})=>{
   const a=float(i).div(steps),b=float(i).add(1).div(steps)
   const delta=b.mul(b).sub(a.mul(a)).mul(range)
   const d=a.mul(a).mul(range).add(delta.mul(jitter.mul(.72).add(.14)))
   const offset=axis.mul(d),world=origin.add(offset)
   const height=altitude.add(offset.y).max(0)
   // A skewed slice through the cloud atlas produces advected, irregular
   // ground mist. World coordinates keep wisps fixed through camera cuts.
   let density=height.mul(-falloff).exp()
   if(clouds){
    const field=world.xz.add(world.y.mul(vec2(.53,-.67))).div(terrainHaze?860:1170)
    const cell=texture(clouds.atlas,field.add(drift.mul(1.9))).level(1.1)
    const water=cell.r.mul(.72).add(cell.g.mul(.28)).smoothstep(.29,.71)
    const contrast=terrainHaze?.69:id===2||id===5?.52:.33
    density=density.mul(water.mul(2*contrast).add(1-contrast))
   }
   const volume=density.mul(delta)
   column.addAssign(volume)
   let sunlit=volume
   if(shaftsFromClouds){
    // Use the same solar projection and threshold as the road shader.
    const plane=world.xz.add(solarSlope.mul(float(clouds.base).sub(world.y))).div(clouds.period).add(drift)
    const shade=texture(clouds.atlas,plane).level(1.62).r.smoothstep(clouds.threshold-.09,clouds.threshold+.14)
    sunlit=volume.mul(shade.mul(-clouds.shadow).add(1))
   }
   if(shadow){
    const sc=lightShadowMatrix(sun).mul(vec4(world,1))
    const coord=sc.xyz.div(sc.w)
    const visibility=texture(shadow,vec2(coord.x,coord.y.oneMinus())).compare(coord.z.sub(.0004)).r
    const edge=coord.sub(.5).abs()
    const fade=edge.x.max(edge.y).max(edge.z).smoothstep(.41,.498)
    lit.addAssign(sunlit.mul(mix(visibility,float(1),fade)))
   }else lit.addAssign(sunlit)
  })
  // Restrict this second integral to projector range so distant depth
  // never makes a close, sharply cut-off headlight beam disappear.
  const reach=range.min(62),samples=quality===2?12:7
  If(lamps[0].strength.greaterThan(0),()=>Loop(samples,({i})=>{
   const point=axis.mul(reach.mul(float(i).add(jitter).div(samples)))
   for(const lamp of lamps){
    const delta=point.sub(lamp.position)
    const r=delta.length().max(.01),mu=delta.dot(lamp.axis).div(r)
    const cone=mu.smoothstep(Math.cos(lamp.light.angle),Math.cos(lamp.light.angle*(1-lamp.light.penumbra)))
    const attenuation=r.div(lamp.light.distance).pow(4).oneMinus().saturate().pow(2).div(r.mul(r).add(3))
    const slope=delta.y.div(r).sub(lamp.axis.y)
    const pattern=slope.smoothstep(.005,.031).oneMinus().div(slope.mul(slope).mul(73).add(1))
    shafts.addAssign(cone.mul(pattern).mul(attenuation).mul(lamp.strength))
   }
  }))
  return vec4(column,lit,shafts.mul(reach).div(samples),range)
 })
 const volume=rtt(march(),null,null,{resolutionScale:scale,depthBuffer:false})
 // Joint bilateral upsampling rejects samples on the opposite side of
 // bodywork or a bridge parapet. Keep full-resolution silhouettes.
 function composite(image){
  const size=screenSize.mul(scale).floor().max(1)
  const coord=uv().mul(size).sub(.5),base=coord.floor().add(.5)
  const f=coord.fract()
  let sum=vec3(0),weight=float(0)
  for(const x of [0,1])for(const y of [0,1]){
   const v=volume.sample(base.add(vec2(x,y)).div(size))
   const spatial=(x?f.x:f.x.oneMinus()).mul(y?f.y:f.y.oneMinus())
   const dz=v.w.sub(range).abs().div(range.mul(.055).add(.15))
   const w=spatial.div(dz.mul(dz).add(1))
   sum=sum.add(v.rgb.mul(w));weight=weight.add(w)
  }
  const field=sum.div(weight.max(.002))
  const optical=field.x.mul(power)
  const scatter=optical.negate().exp().oneMinus()
  const mu=axis.dot(direction).clamp(-1,1)
  const phase=float(1-g*g).div(float(1+g*g).sub(mu.mul(2*g)).pow(1.5))
  const rays=direct.mul(phase.mul(.24)).mul(field.y.div(field.x.max(.001)))
  const light=sky.add(rays).mul(scatter).add(vec3(.72,.87,1).mul(field.z).mul(moisture))
  return image.mul(scatter.oneMinus()).add(light)
 }
 function update(camera,ground,tunnel){
  origin.value.copy(camera.position);altitude.value=camera.position.y-ground
  direction.value.subVectors(sun.position,sun.target.position).normalize()
  const night=id===0||id===2
  sky.value.copy(scene.fog.color).multiplyScalar(night?.53:.71)
  const solar=shaftsFromClouds?air.solar:sun.intensity
  direct.value.copy(sun.color).multiplyScalar(solar*(night?.105:.36))
  power.value=extinction*(air?.mist??1)*(1-.93*tunnel)
  moisture.value=beam*(1-.48*tunnel)+.002*tunnel
  for(const {light,position,axis,strength} of lamps){
   position.value.subVectors(light.position,camera.position)
   axis.value.subVectors(light.target.position,light.position).normalize()
   strength.value=light.intensity*.055
  }
 }
 return {composite,update,dispose:()=>volume.dispose()}
}
