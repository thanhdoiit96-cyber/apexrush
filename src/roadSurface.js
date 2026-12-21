import {cityMirror} from './saigonPasses.js'
import {outreach,setback} from './streetLights.js'
import {Vector3} from 'three'
import {attribute,cameraPosition,cameraViewMatrix,mat3,mix,normalMap,normalWorld,positionWorld,
  reflector,texture,uniform,uv,vec2,vec3} from 'three/tsl'

export {aggregateSlopes} from './paving.js'

// Jittered, expanding capillary rings. A pair of lobes describes the steep
// front and its negative wake, then falls away before the cell boundary.
export function rainSlope(world,tick,range){
  const grid=world.mul(2.65)
  const cell=grid.floor()
  const hash=cell.dot(vec2(.1031,.11369)).fract()
  const seed=hash.mul(hash.add(33.33)).mul(23.147).fract()
  const clock=tick.mul(1.17).add(seed)
  const phase=clock.floor().mul(.617).add(hash)
  const jitter=vec2(phase.mul(11.3),phase.mul(7.9)).fract().sub(.5).mul(.28)
  const xy=grid.fract().sub(.5).sub(jitter)
  const age=clock.fract(),radius=xy.length().max(.002)
  const delta=radius.sub(age.mul(.39)).mul(16)
  const wave=delta.mul(delta.abs().smoothstep(.12,1).oneMinus())
  const fade=age.smoothstep(.05,.7).oneMinus().mul(range.smoothstep(5,17).oneMinus())
  return xy.mul(wave.mul(fade).div(radius))
}

// All frequencies below the asphalt atlas are world-locked. A road patch,
// paint and its water film share the same aggregate and rain phase.
export function roadSurface(asphalt,track,quality,group,ultra=false){
  const {id,precipitation}=track
  const rainy=precipitation==='rain',ice=precipitation==='snow'
  const world=positionWorld.xz,view=cameraPosition.sub(positionWorld),distance=view.length()
  const close=distance.smoothstep(6,38).oneMinus()
  const atlas=texture(asphalt.roughnessMap)
  const normal=texture(asphalt.normalMap)
  const grains=texture(asphalt.grainMap,world.mul(.358))
  const chip=grains.r.sub(.48),large=texture(asphalt.grainMap,world.mul(.0215)).g.sub(.45)
  const gradient=grains.ba.sub(128/255)
  const roadLight=precipitation||id===3?attribute('roadLight','vec3'):vec3(1,0,0)
  const exposed=roadLight.r
  const film=atlas.r.mul(exposed.mul(.67).add(.33))
  const channel=uv().x.sub(.5).abs()
  const curb=channel.smoothstep(.423,.498)
  const tick=uniform(0)
  const impacts=rainy&&quality?rainSlope(world,tick,distance):null
  const drops=impacts?impacts.mul(id===0?.21:.13):vec2(0,0)
  const drySlope=gradient.mul(film.mul(-.68).add(1)).mul(id===3?.32:.51)
  const slope=drySlope.add(drops.mul(exposed).mul(film))
  const tilt=s=>mat3(cameraViewMatrix).mul(vec3(s.x,0,s.y))
  // Ultra Low reads the baked asphalt maps directly. Keep the night lamp
  // lattice and emissive signs below so the route is legible in the dark.
  if(!ultra)asphalt.normalNode=normalMap(normal.rgb).add(tilt(slope)).normalize()
  const response=chip.mul(.69).mul(close).add(large.mul(.31)).add(1)
  const color=texture(asphalt.map).rgb
  // Deposits collect next to kerbs in the lee of the rail. Use the same
  // mineral and moisture masks for colour, reflection and pore roughness.
  const deposit=ice?vec3(.52,.64,.73):id===1?vec3(.29,.118,.048):id===5?vec3(.44,.29,.135):
    id===10||id===6?vec3(.35,.254,.143):id===7||id===8||id===9?vec3(.096,.061,.028):null
  const amount=deposit?channel.add(large.mul(.083)).add(chip.mul(.036)).smoothstep(ice?.355:.412,.498)
    .mul(exposed).mul(ice?.91:rainy?.22:id===1||id===5?.48:.27):null
  const surface=color.mul(response)
  if(!ultra)asphalt.colorNode=amount?mix(surface,deposit.mul(chip.mul(.82).add(.95)),amount):surface
  const baseRough=atlas.g.add(chip.mul(.19)).add(large.mul(.088))
    .add(exposed.oneMinus().mul(rainy||ice?.17:0)).clamp(.115,.97)
  const rough=amount?mix(baseRough,.86,amount):baseRough
  if(!ultra)asphalt.roughnessNode=rough
  // Indirect contact darkening under the guardrail and inside paver joints.
  if(!ultra)asphalt.aoNode=curb.mul(-.42).add(1).mul(atlas.b)

  // Static street lamps are sampled on the same lattice as the roadway.
  // Only their longitudinal attenuation is interpolated. The transverse
  // falloff is evaluated per pixel so a wide carriageway needs no new mesh.
  let radiance=vec3(0)
  if(id===0||ice||id===3){
    const lightWidth=id===3?4.3:6.1
    const pool=offset=>{
      const x=offset.mul(track.width).sub(id===3?1.97:outreach-setback).div(lightWidth)
      return x.mul(x).add(1).pow(-2)
    }
    const spill=pool(uv().x).mul(roadLight.g).add(pool(uv().x.oneMinus()).mul(roadLight.b))
    const tint=id===3?vec3(.86,.4,.14):ice?vec3(.16,.23,.32):vec3(.48,.66,.9)
    radiance=color.mul(spill).mul(tint)
  }
  const planeOrigin=uniform(new Vector3()),planeNormal=uniform(new Vector3(0,1,0))
  let mirror
  if(quality&&(id===0||ice||id===7&&quality===2)){
    // One shared planar capture. The rougher shoulders see a larger cone of
    // reflected light. Keep the grade approximation local to the camera.
    mirror=reflector({resolutionScale:id===0?(quality===2?.5:.32):quality===2?(id===7?.42:.65):.4,generateMipmaps:true,bounces:false})
    const perturb=normal.rg.sub(.5).add(slope.mul(.84))
    mirror.uvNode=mirror.uvNode.add(perturb.mul(vec2(.029,.123)))
    group.add(mirror.target)
    if(id===0)cityMirror(mirror)
    const falloff=distance.smoothstep(9,id===7?31:52).oneMinus()
    const cos=normalWorld.dot(view.normalize()).abs().saturate()
    const fresnel=cos.oneMinus().pow(5).mul(.98).add(.02)
    const mip=rough.mul(6.4).add(distance.mul(.022)).clamp(.75,4.5)
    const weight=film.mul(.75).add(.15).mul(falloff).mul(fresnel).mul(ice?.63:id===7?.72:.97)
    // Fade a planar capture where the local slope diverges from the
    // camera's reflection plane at a summit or at the far end of a dip.
    const deviation=positionWorld.sub(planeOrigin).dot(planeNormal).abs()
    const mask=deviation.smoothstep(.08,.62).oneMinus().mul(amount?amount.oneMinus():1)
    radiance=radiance.add(mirror.level(mip).rgb.mul(weight).mul(mask))
  }
  if(asphalt.emissiveMap){
    const city=uv().y.smoothstep(12,13.25).mul(.82).add(.18)
    const signs=texture(asphalt.emissiveMap).rgb.mul(exposed).mul(city)
    radiance=radiance.add(signs.mul(mirror?.26:.69))
  }
  if(mirror||id===0||ice||id===3)asphalt.emissiveNode=radiance
  return {mirror,tick,tilt,gradient,drops,planeOrigin,planeNormal}
}
