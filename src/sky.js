import * as T from 'three/webgpu'
import {Fn,positionLocal,positionWorld,cameraPosition,uniform,wgslFn,glslFn,mix,texture,vec2,vec3,float,fog,densityFogFactor} from 'three/tsl'
import {events,probe} from './lighting.js'
import {cloudField} from './cloudField.js'
import {airFields,daylight} from './daylight.js'

// Resolve the integrated water column to transmittance, sunlit fraction
// and forward lobes. The normalised phase function is scaled to a finite
// peak to account for multiple scattering inside a cumulus bank.
const scatterGL=glslFn(`vec3 cloudLight(float mass, float density, float upstream, float mu) {
 float column = max(0.,mass) * density;
 float transmitted = exp(-column);
 float direct = exp(-max(0.,upstream)*density*1.65);
 float phase = pow(.0324/(1.6724-1.64*mu),1.5);
 float edge = direct * (0.42+0.58*transmitted);
 return vec3(1.-transmitted,edge,(0.8*phase+pow(mu,12.)*.35)*(transmitted+edge));
}`)
const scatterGPU=wgslFn(`fn cloudLight(mass: f32, density: f32, upstream: f32, mu: f32) -> vec3f {
 let column = max(0.,mass) * density;
 let transmitted = exp(-column);
 let direct = exp(-max(0.,upstream)*density*1.65);
 let phase = pow(.0324/(1.6724-1.64*mu),1.5);
 let edge = direct * (0.42+0.58*transmitted);
 return vec3f(1.-transmitted,edge,(0.8*phase+pow(mu,12.)*.35)*(transmitted+edge));
}`)

function weatherSky(id,quality,gpu,bearing,clouds,clock,sun,scene,weather){
 const [,,,zen,horizon,sunColor]=events[id],night=id===0||id===2,wet=id===0||id===7
 const {atlas,base,drift,period,threshold,extinction,shadow}=clouds
 const advection=uniform(drift),toward=uniform(bearing)
 const dir=positionLocal.normalize(),mu=dir.dot(toward).saturate()
 const elev=dir.y.max(0),fade=elev.smoothstep(.002,.093)
 const top=uniform(new T.Color(zen)),low=uniform(new T.Color(horizon)),source=uniform(new T.Color(sunColor))
 const altitude=float(base).sub(cameraPosition.y).max(95).div(period)
 const origin=cameraPosition.xz.div(period).add(advection)
 // Curved horizon approximation bounds the grazing-ray path. Two levels
 // of the same drifting field give the cloud banks thickness at low angles.
 const slope=dir.xz.div(elev.mul(elev).add(.0016).sqrt())
 const ray=toward.xz.div(toward.y)
 const bottom=origin.add(slope.mul(altitude))
 const field=texture(atlas,bottom)
 const thickness=wet?.012:.018
 const higher=bottom.add(slope.mul(field.r.oneMinus().mul(thickness)))
 const detail=quality?texture(atlas,higher.mul(3.37).add(advection.mul(.44))):field
 const body=quality?texture(atlas,higher).r:field.r
 // At grazing angles, integrate through a rounded bank instead of
 // stretching a single alpha sheet to the horizon. The upper layers
 // erode into smaller cells with their base in the same weather field.
 let mass=mix(field.r,body,.42).add(detail.g.sub(.5).mul(.135)).sub(threshold)
 if(quality===2){
  const middle=texture(atlas,bottom.add(slope.mul(thickness*.62)))
  const crown=texture(atlas,bottom.add(slope.mul(thickness*1.52)))
  const core=middle.r.sub(threshold).add(middle.g.sub(.5).mul(.23))
  const cap=crown.r.sub(threshold+.072).add(crown.a.sub(.5).mul(.23))
  const bank=core.max(cap).max(mass)
  mass=mix(mass,bank,wet?.25:.53).add(detail.a.sub(.5).mul(.085))
 }
 const depth=mass.add(.103).mul(4.1).max(0)
 const upstream=texture(atlas,higher.add(ray.mul(.014))).r.sub(threshold).add(.08).mul(4.6)
 const light=(gpu?scatterGPU:scatterGL)(depth,elev.mul(-.45).add(1.34).mul(extinction),upstream,mu)
 const cover=light.x.mul(id===7?elev.smoothstep(.028,.32):fade)
 const haze=mu.pow(7).mul(.26).mul(elev.mul(-1.8).exp())
 const sunDisk=mu.smoothstep(.999961,.999984).mul(night?1.8:id===7?3.2:18)
 const sunGlow=mu.pow(76).mul(.36).add(mu.pow(2350).mul(.96)).add(haze)
 const skyTint=mix(low,top,elev.pow(weather.gradient).mul(1.38).min(1))
 let sky=skyTint.add(source.mul(sunGlow.mul(night?.083:id===7?.19:1)))
 // The high cirrus sheet shears independently from the lower layer.
 if(quality){
  const veil=texture(atlas,origin.add(slope.mul(.176)).add(advection.mul(.67)))
  const fibres=veil.b.add(veil.r.mul(.59)).smoothstep(.71,1.07).mul(fade)
  sky=mix(sky,low.add(source.mul(night?.034:.34)),fibres.mul(wet?.29:.48))
 }
 if(id===2){
  const phase=dir.x.mul(4).add(dir.z.mul(2)).add(clock.mul(.083))
  const ripple=texture(atlas,vec2(phase.mul(.096),elev.mul(.45))).g
  const lat=dir.y.sub(phase.sin().mul(.065)).sub(phase.mul(2.7).cos().mul(.027)).add(ripple.mul(.025))
  const rays=ripple.mul(.88).add(.16)
  const glow=lat.sub(.192).abs().mul(-15).exp().mul(rays).mul(fade)
  sky=sky.add(uniform(new T.Color(0x39efbe)).mul(glow))
    .add(uniform(new T.Color(0x9064e4)).mul(lat.sub(.31).abs().mul(-14).exp().mul(rays).mul(.38)))
 }
 const baseTint=uniform(new T.Color([0x18213a,0x9db0c4,0x283d62,0x705272,0x8b9fae,0xb8a08b,0x8ca2b5,0x607688,0xad9c9b,0x999991,0x88a5bf][id]))
 const interior=depth.mul(-.96).exp().mul(.76).add(.64).mul(detail.a.mul(.23).add(.88))
 // A sun-facing wall can be lit while its underside is in shadow.
 // The second sample also softens the edge of deep cloud shadows.
 let edge=light.y
 if(quality===2){
  const sunward=texture(atlas,higher.add(ray.mul(.038))).r
  const wall=body.sub(sunward).mul(2.6).clamp(-.28,.48)
  edge=edge.mul(wall.add(1)).add(wall.max(0).mul(.42))
 }
 edge=edge.mul(.82).add(light.z.mul(1.74)).add(.072)
 const vapor=baseTint.mul(interior).add(source.mul(edge.mul(weather.rim)))
 sky=mix(sky,vapor,cover)
 if(id===7){
  const horizonMist=uniform(new T.Color(0x91a9b7))
  sky=mix(horizonMist,sky,elev.smoothstep(.045,.36))
 }
 if(id===0){
  // Upward spill from the riverfront warms the base of the rain clouds.
  const bank=dir.z.negate().smoothstep(.15,.92)
  const glow=elev.mul(-6.4).exp().mul(bank.mul(.72).add(.28))
  sky=sky.add(vec3(.084,.043,.026).mul(glow).mul(body.mul(.85).add(.54)))
 }
 sky=sky.add(source.mul(sunDisk).mul(cover.oneMinus().pow(2)))
 const mat=new T.MeshBasicNodeMaterial({side:T.BackSide,depthWrite:false,fog:false})
 mat.colorNode=sky
 mat.addEventListener('dispose',()=>atlas.dispose())
 const dome=new T.Mesh(new T.SphereGeometry(2050,40,24),mat)
 // Late opaque rendering allows the depth test to reject covered pixels.
 dome.renderOrder=10000;dome.layers.enable(2);scene.add(dome)
 const beam=uniform(new T.Color())
 if(!night&&quality){
  // Sample the same field along the solar ray at each receiving surface.
  // A broad mip level softens the moving penumbra on the track and cars.
  const plane=positionWorld.xz.add(ray.mul(float(base).sub(positionWorld.y))).div(period).add(advection)
  const shade=texture(atlas,plane).level(1.62).r.smoothstep(threshold-.09,threshold+.14)
  sun.colorNode=beam.mul(shade.mul(-shadow).add(1))
 }
 return {dome,beam}
}
// Projector coordinates are slopes relative to a slightly dipped optical axis.
// A wide shoulder beam surrounds a narrow hotspot just below the cutoff.
function dippedBeam(uv){
 const x=uv.x.sub(.5).mul(1.22),y=uv.y.sub(.5).mul(1.22)
 const cutoff=y.sub(x.smoothstep(.025,.19).mul(.019)).smoothstep(.004,.022).oneMinus()
 const hot=x.mul(x).mul(38).add(y.mul(y).mul(580)).add(1).reciprocal()
 const spill=y.mul(y).mul(54).add(x.mul(x).mul(4)).add(1).reciprocal()
 return hot.add(spill.mul(.075)).mul(cutoff).add(.002)
}
export function lights(scene,id,quality,gpu,track){
 const [,,,,horizon,sunColor,density]=events[id],night=id===0||id===2
 const weather=daylight(id)
 scene.fog=new T.FogExp2(horizon,density*(night?1:.88));scene.background=new T.Color(horizon)
 const hemi=new T.HemisphereLight(weather.sky,weather.ground,weather.fill)
 const sun=new T.DirectionalLight(sunColor,weather.direct)
 const bearing=new T.Vector3(.45,[.34,.82,.2,.14,.68,.24,.65,.52,.36,.32,.74][id],-.85).normalize()
 const clouds=cloudField(id,Math.random()*760)
 const air={clouds,bearing,mist:1,solar:weather.direct}
 airFields.set(scene,air)
 scene.environment=probe(id,bearing,clouds);scene.environmentIntensity=weather.environment
 sun.castShadow=quality>0
 // The road mirror and chase camera share one world-space directional
 // shadow map. Refresh it once per simulation draw, not once per camera.
 sun.shadow.autoUpdate=false
 Object.assign(sun.shadow.camera,{left:-40,right:40,top:40,bottom:-40,near:.5,far:175})
 sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.mapSize.setScalar(quality===2?2048:1024);sun.shadow.normalBias=.035;sun.shadow.bias=-.00028
 const point=new T.PointLight(night?0x90efff:0xffeedb,night?22:5,11,2)
 scene.add(hemi,sun,sun.target,point)
 const tunnelWhite=new T.Color(0xd9eaff)
 // One centred headlight preserves night and tunnel visibility on Low.
 // Omit extra lights from the shader entirely, even when their power is zero.
 const beams=(quality?[-1,1]:[0]).map(side=>{
  const lamp=new T.SpotLight(0xf1f6ff,0,58,.548,.76,1.84)
  lamp.colorNode=Fn(([uv])=>dippedBeam(uv))
  lamp.shadow.camera.near=.08
  scene.add(lamp,lamp.target)
  return {side,lamp}
 })
 // Fixed light count. Both rear cones illuminate nearby barriers, cars
 // and asphalt independently of the blue exhaust light.
 const tails=(quality?[-1,1]:[]).map(()=>{
  const lamp=new T.SpotLight(0xff101b,0,4.65,1.12,.86,2)
  scene.add(lamp,lamp.target)
  return lamp
 })
 const jet=quality?new T.SpotLight(0x11baff,0,4,1.06,.83,2):null
 if(jet)scene.add(jet,jet.target)
 const clock=uniform(0)
 const {dome,beam}=weatherSky(id,quality,gpu,bearing,clouds,clock,sun,scene,weather)
 const hazeTint=new T.Color(id===7?0x90a8b7:horizon)
 const valley=uniform(density)
 if(id===7){
  // One continuous extinction law for distant peaks, terrain and needles.
  // The ridges rise above the denser, brighter air close to the road.
  const height=positionWorld.y.sub(cameraPosition.y).smoothstep(3,100)
  const tint=mix(uniform(scene.fog.color),uniform(new T.Color(0x778fa4)),height)
  scene.fogNode=fog(tint,densityFogFactor(valley.mul(height.mul(-.32).add(1))))
 }
 const overcast=new T.Color(weather.sky)
 hemi.layers.enable(2)
 const fires=Array.from({length:quality?2:0},()=>{
  const flame=new T.PointLight(0xff7424,0,15,2)
  scene.add(flame);return flame
 })
 let held=false
 return (time,camera,s,p,tunnel,vehicles,racers,countdown,pools)=>{
  clock.value=time
  dome.position.copy(camera.position)
  clouds.advance(time)
  const cover=clouds.coverage(bearing.x,bearing.y,bearing.z,s.pos.x,s.pos.y,s.pos.z)
  const mist=weather.mist(s.pos.y,cover)
  air.mist=mist
  scene.fog.density=density*mist*(1-tunnel*.62)
  valley.value=scene.fog.density*.78
  scene.fog.color.copy(hazeTint).lerp(overcast,cover*(night?.016:.15)).lerp(tunnelWhite,tunnel*(night?.025:.18))
  const sunlight=1-cover*clouds.shadow
  sun.target.position.copy(s.pos);sun.position.copy(s.pos).addScaledVector(bearing,84)
  // The moving grid camera shares a static world-space shadow until launch.
  const hold=id===0&&countdown
  sun.shadow.needsUpdate=sun.castShadow&&!(held&&hold)
  held=hold
  const player=vehicles[0],body=player.group
  const lux=weather.direct*(1-tunnel*.988)
  air.solar=lux
  beam.value.copy(sun.color).multiplyScalar(lux)
  sun.intensity=lux*sunlight
  scene.environmentIntensity=weather.environment*(.74+.26*sunlight)*(1-tunnel*.69)
  const lateral=Math.sin(p.distance*.11)*3*(1-tunnel)+tunnel*Math.sign(p.offset)*Math.min(4,Math.abs(p.offset))
  point.position.copy(s.pos).addScaledVector(s.right,lateral)
  point.position.y+=3.6+(1-tunnel)*p.height+3.58*tunnel
  for(const {lamp,side} of beams){
   lamp.position.copy(player.headlamp)
   lamp.position.x*=side
   lamp.position.applyQuaternion(body.quaternion).add(body.position)
   lamp.target.position.set(side*.058,-.036-.009*p.brakePressure,-1).applyQuaternion(body.quaternion).add(lamp.position)
   const dipped=night?1040:weather.dipped
   lamp.intensity=p.wreck?0:(dipped+tunnel*(2280-dipped))*(quality?1:1.8)
  }
  hemi.intensity=weather.fill*(1+cover*.055)*(1-tunnel)+tunnel*.19
  // The two overhead rows are spaced at 3.8 m. Their pools overlap.
  point.intensity=(night?16:4)*(1-tunnel)+tunnel*(74+6*Math.cos(p.distance*2*Math.PI/3.8))
  const station=id===3&&track?Math.round((p.distance%track.length-51)/24)*24+51:null
  if(track?.lanterns?.has(station)){
   point.position.copy(track.sample(station).pos)
   point.position.y+=4.7
   point.color.setHex(0xff8736)
   point.intensity=66
  }else if(id===0)point.color.setHSL(.72+.21*Math.sin(p.distance*.088),.86,.68)
  else point.color.setHex(night?0x90efff:0xffeedb)
  point.color.lerp(tunnelWhite,tunnel)
  if(!quality)return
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
  if(player.outlets.length){
   const {tint,pressure,burst}=player.outlets[0].userData
   jet.color.copy(tint).lerp(tunnelWhite,.14*burst)
   jet.intensity=5.1*pressure+2.6*burst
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
  if(!burning.length)pools?.(fires,p.distance)
 }
}
