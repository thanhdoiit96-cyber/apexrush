import {cityMirror} from './saigonPasses.js'
import * as T from 'three/webgpu'
import {cameraPosition,cameraViewMatrix,float,mat3,mix,output,positionLocal,positionWorld,
 reflector,texture,uniform,vec2,vec3,vec4} from 'three/tsl'
import {rainSlope} from './roadSurface.js'

// Wavelength in metres, amplitude, bearing relative to the westbound swell.
// Smaller wind ripples are resolved in the fragment stage, not in this grid.
const swells={
 6:[[48,.236,.14],[32,.096,-.27]],
 10:[[23,.158,.052],[15,.067,-.22]]
}
export function waveTrain(id){
 return swells[id].map(([length,amplitude,bearing])=>{
  const k=2*Math.PI/length
  return {amplitude,kx:k*Math.cos(bearing),kz:k*Math.sin(bearing),frequency:Math.sqrt(9.81*k)}
 })
}

// Spend triangles along the coast. The distant horizon still uses the
// original mesh bounds, with no junction to crack or pop when the camera moves.
export function waterGrid(id,q,width,height){
 if(!swells[id])return new T.PlaneGeometry(width,height)
 const bay=id===10
 const grid=new T.PlaneGeometry(width,height,bay?[72,116,158][q]:[64,144,216][q],[64,112,174][q])
 const p=grid.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)/width,z=p.getY(i)/height
  const u=x+.5
  p.setX(i,width*(bay?.092*u+.908*u**3-.5:.36*x+.64*16*x**5))
  p.setY(i,height*(bay?.26*z+.74*4*z**3:.64*z+.36*16*z**5))
 }
 return grid
}

// Signed depth at the land mesh vertices in 1/15 m units. Depth outside
// the surveyed lattice fades out to deep water, not a stretched beach.
function bathymetry(mat,land,xy){
 const {heights,nx,nz,cell,waterLine,x0,z0}=land
 const data=new Uint8Array(nx*nz)
 for(let i=0;i<data.length;i++)data[i]=T.MathUtils.clamp(64+(waterLine-heights[i])*15,0,255)
 const map=mat.map=new T.DataTexture(data,nx,nz,T.RedFormat)
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 const coord=xy.sub(vec2(x0,z0)).div(cell).add(.5).div(vec2(nx,nz))
 const edge=coord.sub(.5).abs()
 const depth=texture(map,coord).r.sub(64/255).mul(17)
 return mix(depth,float(12.7),edge.x.max(edge.y).smoothstep(.49,.501))
}

function swell(water,id,clock,xy){
 // Rotation maps plane (u,v,h) to world (x,h,-z). The normals are
 // differentiated from the same wave phases that move the vertices.
 const local=vec2(positionLocal.x.add(water.position.x),float(water.position.z).sub(positionLocal.y))
 let height=float(0),slope=vec2(0),crest=float(0)
 for(const {amplitude,kx,kz,frequency} of waveTrain(id)){
  const k=vec2(kx,kz),phase=clock.mul(frequency)
  // Wind bends each front across its length. Include the derivative of
  // that bend in the normal so sparkling glints follow the crest.
  const spread=kx*.27,drift=phase.mul(.19)
  const bend=xy.y.mul(spread).add(drift)
  const v=local.dot(k).add(phase).add(local.y.mul(spread).add(drift).sin()).sin()
  height=height.add(v.add(v.mul(v).sub(.5).mul(.17)).mul(amplitude))
  const angle=xy.dot(k).add(phase).add(bend.sin()),sine=angle.sin()
  const gradient=vec2(kx,bend.cos().mul(spread).add(kz))
  slope=slope.add(gradient.mul(angle.cos().mul(sine.mul(.34).add(1)).mul(-amplitude)))
  crest=crest.add(sine.mul(amplitude))
 }
 water.material.positionNode=positionLocal.add(vec3(0,0,height))
 return {slope,crest}
}

function cityLights(xy,atlas,clock){
 // Long broken streaks from lamps along the northern embankment.
 const view=xy.sub(cameraPosition.xz)
 const grain=texture(atlas,xy.mul(vec2(.22,.83)).add(clock.mul(vec2(.02,.19)))).g
 const reach=xy.y.add(407).max(0)
 const source=xy.x.add(view.x.mul(reach).div(view.y.negate().max(1)))
 const band=source.abs().sub(28).add(grain.sub(.5).mul(reach.mul(.27).add(1))).mul(Math.PI/9).cos().max(0).pow(26)
 const glints=band.mul(reach.mul(-.025).exp()).mul(grain).mul(view.y.negate().smoothstep(0,6))
 return vec3(1,.52,.18).mul(glints)
}

export function waterSurface(water,id,q,clock,atlas,land){
 const base=water.material
 const mat=water.material=new T.MeshPhysicalNodeMaterial({normalMap:base.normalMap,ior:1.333,metalness:0})
 base.dispose()
 const xy=positionWorld.xz,view=cameraPosition.sub(positionWorld)
 const distance=view.length(),ocean=!!swells[id],polar=id===2
 const depth=land?bathymetry(mat,land,xy):float(9)
 const wave=ocean?swell(water,id,clock,xy):{slope:vec2(0),crest:float(0)}
 // The rivers have distinct channels. Two independent velocity bands
 // avoid sliding a single normal map uniformly across the water.
 const flow=id===0?vec2(-.78,.04):id===9?vec2(-.11,1.27):id===3?vec2(-.37,-.13):
  polar?vec2(.18,-.06):vec2(1.31,-.19)
 const current=xy.add(flow.mul(clock))
 const wind=texture(atlas,current.mul(vec2(.022,.039))).r
 const ripple=texture(atlas,current.mul(vec2(.126,.186)).add(clock.mul(vec2(.021,.008)))).r
 const broad=texture(mat.normalMap,current.mul(vec2(.037,.083))).rg.sub(128/255)
 const turbulence=vec2(wind,ripple).sub(.59).mul(ocean?.29:polar?.036:.15)
 let slope=wave.slope.add(turbulence).add(broad.mul(ocean?.91:polar?.26:.66))
 if(q){
  const capillary=texture(mat.normalMap,xy.yx.mul(vec2(.14,.24)).add(clock.mul(vec2(.024,.073)))).gr.sub(128/255)
  slope=slope.add(capillary.mul(distance.smoothstep(30,165).oneMinus()).mul(ocean?.56:.33))
  if(id===0)slope=slope.add(rainSlope(xy,clock,distance).mul(.29))
 }
 const shoal=uniform(new T.Color([0x154252,0,0x9ac9d6,0x528a86,0,0,0x55cbba,0,0,0x53ab92,0x46cabc][id]))
 const deep=uniform(new T.Color([0x103543,0,0x395978,0x224957,0,0,0x006786,0,0,0x086560,0x005b83][id]))
 // Optical thickness controls how much light returns from the bed.
 const depthTint=depth.max(0).mul(ocean?-.31:-.48).exp()
 const surface=mix(deep,shoal,depthTint).mul(wind.mul(.39).add(.73))
 let foam=float(0),rough=wind.mul(.14).add(polar?.18:id===0?.13:.068)
 if(ocean){
  const reach=depth.add(wave.crest).add(ripple.sub(.6).mul(.75))
  const wash=reach.smoothstep(.02,.66).oneMinus()
  const breaking=wave.crest.add(wind.sub(.6).mul(.21)).add(ripple.sub(.5).mul(.088))
   .smoothstep(id===6?.16:.11,id===6?.285:.197)
  // Offshore breakers dissipate. On the beach, froth spreads behind the
  // crest and fragments during backwash, following actual seabed depth.
  const near=depth.smoothstep(1.2,5.2).oneMinus()
  const foamLace=ripple.smoothstep(.26,.73)
  const wake=depth.mul(2.42).add(clock.mul(1.32)).add(wind.mul(3.9)).sin().smoothstep(.58,1)
  const cap=breaking.mul(ripple.smoothstep(.7,.93)).mul(wind.smoothstep(.52,.84))
  foam=wash.add(near.mul(breaking.add(wake.mul(.38)))).mul(foamLace).add(cap.mul(.43)).clamp(0,1)
  mat.emissiveNode=surface.mul(depthTint.mul(.22).add(.13))
 }else if(polar){
  // Stationary slush accumulates against the edges of the fjord.
  const crust=texture(atlas,xy.mul(.052)).r
  foam=depth.add(crust.mul(3.6)).smoothstep(2,3.38).oneMinus().mul(crust.smoothstep(.22,.58))
  slope=slope.mul(foam.oneMinus())
 }else if(id===0){
  mat.emissiveNode=cityLights(xy,atlas,clock)
 }else{
  // Partial occlusion and eddies below river banks.
  const bank=depth.smoothstep(0,2.6).oneMinus()
  mat.aoNode=bank.mul(-.43).add(1)
  foam=bank.mul(ripple.smoothstep(.68,.91)).mul(id===9?.38:.19)
  if(id===9)mat.emissiveNode=surface.mul(.15)
 }
 mat.colorNode=mix(surface,vec3(.81,.93,.95),foam)
 rough=rough.add(foam.mul(polar?.53:.39)).add(distance.smoothstep(150,740).mul(.106))
 mat.roughnessNode=rough
 const normal=vec3(slope.x,1,slope.y).normalize()
 mat.normalNode=mat3(cameraViewMatrix).mul(normal)
 // Replace part of the PBR environment with the local planar capture.
 // Fresnel at normal incidence is ~2% for water. Foam scatters this energy.
 const gaze=view.normalize()
 const lit=output.rgb
 let result=lit
 if(q>0&&(id===3||id===6||[0,9,10].includes(id)&&q===2)){
  const mirror=reflector({resolutionScale:id===0?.375:q===2?.5:.33,generateMipmaps:true,bounces:false})
  water.add(mirror.target)
  if(id===0)cityMirror(mirror,true)
  const jitter=mat3(cameraViewMatrix).mul(vec3(slope.x,0,slope.y))
  mirror.uvNode=mirror.uvNode.add(jitter.xz.mul(vec2(.052,.128)))
  const fresnel=normal.dot(gaze).abs().saturate().oneMinus().pow(5).mul(.98).add(.02)
  const weight=fresnel.mul(foam.oneMinus()).mul(distance.smoothstep(180,810).oneMinus())
  const mip=rough.mul(6.4).add(distance.mul(.0035)).clamp(.65,4.35)
  result=mix(result,mirror.level(mip).rgb,weight.mul(ocean?.61:.81))
  mat.addEventListener('dispose',()=>mirror.dispose())
 }
 if(ocean){
  const mask=distance.smoothstep(210,990).oneMinus()
  const scatter=depthTint.mul(.34).add(.16).mul(mask)
  result=mix(result,surface.add(vec3(.88,.92,.91).mul(foam)),scatter)
 }
 if(result!==lit)mat.outputNode=vec4(result,output.a)
}
