import * as T from 'three/webgpu'
import {Fn,positionLocal,uniform,wgslFn,glslFn,mix} from 'three/tsl'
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
// Projector coordinates are slopes relative to a slightly dipped optical axis.
// A wide shoulder beam surrounds a narrow hotspot just below the cutoff.
function dippedBeam(uv){
 const x=uv.x.sub(.5).mul(1.22),y=uv.y.sub(.5).mul(1.22)
 const cutoff=y.sub(x.smoothstep(.025,.19).mul(.019)).smoothstep(.004,.022).oneMinus()
 const hot=x.mul(x).mul(38).add(y.mul(y).mul(580)).add(1).reciprocal()
 const spill=y.mul(y).mul(54).add(x.mul(x).mul(4)).add(1).reciprocal()
 return hot.add(spill.mul(.075)).mul(cutoff).add(.002)
}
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
 const tunnelWhite=new T.Color(0xd9eaff)
 const beams=[-1,1].map(side=>{
  const lamp=new T.SpotLight(0xf1f6ff,0,58,.548,.76,1.84)
  lamp.colorNode=Fn(([uv])=>dippedBeam(uv))
  lamp.shadow.camera.near=.08
  scene.add(lamp,lamp.target)
  return {side,lamp}
 })
 // Fixed light count. Both rear cones illuminate nearby barriers, cars
 // and asphalt independently of the blue exhaust light.
 const tails=[-1,1].map(()=>{
  const lamp=new T.SpotLight(0xff101b,0,4.65,1.12,.86,2)
  scene.add(lamp,lamp.target)
  return lamp
 })
 const jet=new T.SpotLight(0x11baff,0,4,1.06,.83,2)
 scene.add(jet,jet.target)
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
  const player=vehicles[0],body=player.group
  sun.intensity=(night?1.1:2.2)*(1-tunnel*.988)
  scene.environmentIntensity=(night?.72:.9)*(1-tunnel*.69)
  const lateral=Math.sin(p.distance*.11)*3*(1-tunnel)+tunnel*Math.sign(p.offset)*Math.min(4,Math.abs(p.offset))
  point.position.copy(s.pos).addScaledVector(s.right,lateral)
  point.position.y+=3.6+(1-tunnel)*p.height+3.58*tunnel
  for(const {lamp,side} of beams){
   lamp.position.copy(player.headlamp)
   lamp.position.x*=side
   lamp.position.applyQuaternion(body.quaternion).add(body.position)
   lamp.target.position.set(side*.058,-.036-.009*p.brakePressure,-1).applyQuaternion(body.quaternion).add(lamp.position)
   lamp.intensity=p.wreck?0:(night?1040:0)+tunnel*(night?1240:2280)
  }
  hemi.intensity=(night?.74:1.38)*(1-tunnel)+tunnel*.19
  // The two overhead rows are spaced at 3.8 m. Their pools overlap.
  point.intensity=(night?16:4)*(1-tunnel)+tunnel*(74+6*Math.cos(p.distance*2*Math.PI/3.8))
  if(id===0)point.color.setHSL(.72+.21*Math.sin(p.distance*.088),.86,.68)
  else point.color.setHex(night?0x90efff:0xffeedb)
  point.color.lerp(tunnelWhite,tunnel)
  const rear=player.rear
  for(let i=0;i<tails.length;i++){
   const lamp=tails[i],source=rear.lamps[i]
   const clearance=player.length*.5-source.local.z+.055
   lamp.position.copy(source.position).addScaledVector(rear.backward,clearance)
   lamp.target.position.set(.21*source.side,-.48,.88).applyQuaternion(body.quaternion).add(lamp.position)
   lamp.intensity=rear.power.spill
  }
  jet.position.set(0,.065,player.length*.5+.18).applyQuaternion(body.quaternion).add(body.position)
  jet.target.position.set(0,-.61,.78).applyQuaternion(body.quaternion).add(jet.position)
  jet.intensity=p.nitro?7:0
  if(p.nitro&&player.outlets.length){
   const {tint,power}=player.outlets[0].userData
   jet.color.copy(tint)
   jet.intensity=5.6*power
  }
  if(p.wreck)jet.intensity=0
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
