import * as T from 'three/webgpu'
import {positionLocal,uniform,wgslFn,glslFn,mix} from 'three/tsl'
import {events,probe} from './lighting.js'
const cloudGL=glslFn(`float veil(vec3 dir, float tick) {
 vec2 p=dir.xz/max(0.06,dir.y+.07)*2.2; p.x+=tick*.025;
 float h=0.,a=.53;
 for(int i=0;i<6;i++){
  vec2 t=fract(p);t=t*t*(3.-2.*t);
  float base=dot(floor(p),vec2(1.,157.));
  vec4 v=fract(sin(base+vec4(0.,1.,157.,158.))*15371.371);
  h+=mix(mix(v.x,v.y,t.x),mix(v.z,v.w,t.x),t.y)*a;
  p=vec2(p.x*1.63+p.y*1.21,p.y*1.63-p.x*1.21)+vec2(21.3,45.7);
  a*=.51;
 }
 return smoothstep(.455,.763,h)*smoothstep(.0,.19,dir.y);
}`)
const cloudGPU=wgslFn(`fn veil(dir: vec3f, tick: f32) -> f32 {
 var p=dir.xz/max(0.06,dir.y+.07)*2.2; p.x+=tick*.025;
 var h=0.0;var a=.53;
 for(var i=0;i<6;i++){
  var t=fract(p);t=t*t*(vec2f(3.)-2.*t);
  let base=dot(floor(p),vec2f(1.,157.));
  let v=fract(sin(vec4f(base)+vec4f(0.,1.,157.,158.))*15371.371);
  h+=mix(mix(v.x,v.y,t.x),mix(v.z,v.w,t.x),t.y)*a;
  p=vec2f(p.x*1.63+p.y*1.21,p.y*1.63-p.x*1.21)+vec2f(21.3,45.7);
  a*=.51;
 }
 return smoothstep(.455,.763,h)*smoothstep(.0,.19,dir.y);
}`)
export function lights(scene,id,quality,gpu){
 const [,,,zen,horizon,sunColor,density]=events[id],night=id===0||id===2
 scene.fog=new T.FogExp2(horizon,density*(night?1:.88));scene.background=new T.Color(horizon)
 const hemi=new T.HemisphereLight(night?0xabcfff:0xddeeff,night?0x6c6585:0xc1ad9c,night?.95:1.42)
 const sun=new T.DirectionalLight(sunColor,night?1.1:2.2)
 const bearing=new T.Vector3(.45,[.34,.82,.2,.14,.68,.24,.65,.52][id],-.85).normalize()
 scene.environment=probe(id,bearing);scene.environmentIntensity=night?.72:.9
 sun.castShadow=quality>0
 Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:.5,far:175})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.setScalar(quality===2?2048:1024);sun.shadow.normalBias=.035;sun.shadow.bias=-.00028
 const point=new T.PointLight(night?0x90efff:0xffeedb,night?22:5,11,2)
 scene.add(hemi,sun,sun.target,point)
 const beams=quality===0?[]:[-1,1].map(side=>{
  const lamp=new T.SpotLight(0xddeeff,0,39,.31,.8,1.75)
  scene.add(lamp,lamp.target)
  return {side,lamp}
 })
 // Aim the spill away from the tail panel to avoid a specular hotspot
 // between the two brake lights. Keep the forward pair first for cinema.
 const brake=new T.SpotLight(0xff1641,0,4,1.06,.83,2)
 scene.add(brake,brake.target)
 const mat=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false})
 const dir=positionLocal.normalize(),clock=uniform(0),light=dir.dot(uniform(bearing)).max(0)
 const clouds=(gpu?cloudGPU:cloudGL)(dir,clock)
 const top=uniform(new T.Color(zen)),low=uniform(new T.Color(horizon))
 let sky=mix(low,top,dir.y.max(0).pow(.52).mul(1.26).min(1))
 const sunTint=uniform(new T.Color(sunColor))
 // Thin edges scatter more direct light than the dense cloud base.
 const silver=clouds.oneMinus().pow(2).mul(light.pow(5).mul(1.48).add(.53))
 const shade=low.mul(night?.19:id===7?.52:.7)
 const vapor=shade.add(sunTint.mul(silver.add(dir.y.max(0).mul(.35))).mul(night?.084:1.32))
 sky=mix(sky,vapor,clouds.smoothstep(0,.85).mul(night?.4:.84))
 sky=sky.add(sunTint.mul(light.pow(64).mul(night?.042:.52).add(light.pow(11000).mul(6))).mul(clouds.mul(-.82).add(1)))
 if(id===2)sky=sky.add(uniform(new T.Color(0x28e7b8)).mul(dir.x.mul(6).add(clock.mul(.15)).sin().mul(.15).add(.36).sub(dir.y).abs().mul(-13).exp().mul(dir.z.mul(100).sin().mul(.15).add(.45))))
 mat.colorNode=sky
 const dome=new T.Mesh(new T.SphereGeometry(2050,40,24),mat);dome.renderOrder=-9;scene.add(dome)
 dome.layers.enable(2)
 hemi.layers.enable(2)
 const fires=Array.from({length:quality===0?1:2},()=>{
  const flame=new T.PointLight(0xff7424,0,15,2)
  scene.add(flame);return flame
 })
 return (time,camera,s,p,tunnel,vehicles,racers)=>{
  clock.value=time;dome.position.copy(camera.position)
  sun.target.position.copy(s.pos);sun.position.copy(s.pos).addScaledVector(bearing,84)
  sun.intensity=(night?1.1:2.2)*(1-tunnel*.95);scene.environmentIntensity=(night?.72:.9)*(1-tunnel*.55)
  point.position.copy(s.pos).addScaledVector(s.right,Math.sin(p.distance*.11)*3);point.position.y+=3.6+p.height
  for(const {lamp,side} of beams){
   lamp.position.copy(s.pos).addScaledVector(s.forward,2.2).addScaledVector(s.right,side*.72+p.yaw*2.2)
   lamp.position.y+=p.height+.54
   lamp.target.position.copy(s.pos).addScaledVector(s.forward,15).addScaledVector(s.right,side*1.43+p.yaw*13)
   lamp.target.position.y+=p.height-.83+p.pitch*12
   lamp.intensity=p.jump||p.wreck?0:(night?72:2)+tunnel*108
  }
  hemi.intensity=(night?.74:1.38)*(1-tunnel*.69)
  point.intensity=(night?16:4)+tunnel*(18+13*Math.sin(p.distance*1.653))
  if(id===0)point.color.setHSL(.72+.21*Math.sin(p.distance*.088),.86,.68)
  const player=vehicles[0]
  brake.position.set(0,.065,player.length*.5+.18).applyQuaternion(player.group.quaternion).add(player.group.position)
  brake.target.position.set(0,-.61,.78).applyQuaternion(player.group.quaternion).add(brake.position)
  brake.intensity=p.nitro?7:p.brake?4:night?.74:0;brake.color.setHex(p.nitro?0x11baff:0xff1636)
  if(p.nitro&&player.outlets.length){
   const {tint,power}=player.outlets[0].userData
   brake.color.copy(tint)
   brake.intensity=5.6*power
  }
  if(p.wreck)brake.intensity=0
  const burning=racers.filter(c=>c.wreck&&vehicles[c.id].group.visible)
  const range=c=>vehicles[c.id].group.position.distanceToSquared(s.pos)
  if(burning.length>fires.length)burning.sort((a,b)=>range(a)-range(b))
  fires.forEach((flame,i)=>{
   const car=burning[i]
   if(!car){flame.intensity=0;return}
   const {age,severity,duration}=car.wreck
   flame.position.set(0,.94,1.22).applyQuaternion(vehicles[car.id].group.quaternion).add(vehicles[car.id].group.position)
   const blast=Math.exp(-age*7)
   flame.color.setRGB(1,.17+blast*.43,.023+blast*.2)
   flame.intensity=severity*(blast*530+58+12*Math.sin(54*time+i)+7*Math.sin(93*time))*Math.min(1,(duration-age)*6)
  })
 }
}
