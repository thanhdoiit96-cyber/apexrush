import {AdditiveBlending,Color,MathUtils,Vector3} from 'three'
import {MeshBasicNodeMaterial} from 'three/webgpu'
import {cameraPosition,positionWorld,uv,vec3} from 'three/tsl'

// Optical centre of the two banks in streetlight.glb, in metres.
export const outreach=2.58, mountingHeight=7.25, setback=.58

// A vertical slice through the scattering volume, oriented across the road.
// Fade out as the camera reaches the plane and let opaque geometry occlude it.
export function lampMist(){
 const mat=new MeshBasicNodeMaterial({
  transparent:true,depthWrite:false,blending:AdditiveBlending,fog:false
 })
 const x=uv().x.sub(.5).mul(10),y=uv().y.sub(.75).mul(12)
 const range=positionWorld.sub(cameraPosition).length()
 const fade=range.smoothstep(7,14).mul(range.smoothstep(85,185).oneMinus())
 const r2=x.mul(x).add(y.mul(y))
 const halo=r2.mul(4.6).add(1).reciprocal().mul(r2.smoothstep(2,9).oneMinus())
 const h=y.negate().max(0),width=h.mul(.47).add(.42)
 const cone=x.div(width).abs().smoothstep(.08,1).oneMinus()
 const veil=cone.mul(h.smoothstep(0,.52)).mul(h.smoothstep(1,7.25).oneMinus())
 mat.colorNode=vec3(.72,.86,1).mul(halo.mul(.32).add(veil.mul(.035))).mul(fade)
 return mat
}

// Pool two existing lights between fires and luminaires. Bucket by station
// so the moving car sees both sides of one span, even across the lap seam.
export function streetPools(stations,length){
 const span=15,count=Math.ceil(length/span),bins=Array.from({length:count},()=>[])
 for(const {a,s,x} of stations){
  const position=new Vector3().copy(a.pos).addScaledVector(a.right,x-s*outreach)
  position.y+=mountingHeight
  bins[Math.floor(a.d/span)].push({position,d:a.d,index:s<0?0:1})
 }
 const white=new Color(0xd9eaff)
 return (lamps,d)=>{
  const current=(d%length+length)%length,bin=Math.floor(current/span)
  // The last bin may be shorter than a full span.
  for(let j=-2;j<=2;j++)for(const source of bins[(bin+j+count)%count]){
   const light=lamps[source.index]
   if(!light)continue
   const delta=Math.abs(source.d-current)
   const distance=Math.min(delta,length-delta)
   const power=66*(1-MathUtils.smoothstep(distance,2,13))
   if(power<=light.intensity)continue
   light.position.copy(source.position)
   light.color.copy(white)
   light.intensity=power
  }
 }
}
