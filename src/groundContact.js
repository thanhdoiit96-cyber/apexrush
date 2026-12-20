import {DataTexture,RedFormat,LinearFilter,LinearMipmapLinearFilter} from 'three'
import {positionWorld,texture,vec2} from 'three/tsl'

// The static scenery is planted once after the ground tiles have been
// generated. Accumulate nearby loss of sky visibility into one R8 field.
// This is shared by every tile and stays put when distant trees swap LOD.
export function groundContact(material,q,x0,z0,width,height){
 if(!q)return ()=>{}
 const pitch=q===2?1:1.8
 const w=Math.ceil(width/pitch),h=Math.ceil(height/pitch)
 const data=new Uint8Array(w*h).fill(255)
 const mask=new DataTexture(data,w,h,RedFormat)
 mask.generateMipmaps=true
 mask.minFilter=LinearMipmapLinearFilter
 mask.magFilter=LinearFilter
 mask.needsUpdate=true
 material.contactMap=mask
 const coord=positionWorld.xz.sub(vec2(x0,z0)).div(vec2(pitch*w,pitch*h))
 const ambient=texture(mask,coord).r
 material.aoNode=ambient
 // Leaves also attenuate diffuse daylight below the canopy outside the
 // small dynamic shadow frustum. Keep enough fill in dense overlapping stands.
 material.colorNode=material.colorNode.mul(ambient.mul(.54).add(.46))
 return (point,radius,strength)=>{
  const cx=(point.x-x0)/pitch-.5,cz=(point.z-z0)/pitch-.5
  const r=Math.max(1.4,radius/pitch),inv=1/(r*r)
  const endX=Math.min(w-1,Math.floor(cx+r)),endZ=Math.min(h-1,Math.floor(cz+r))
  for(let z=Math.max(0,Math.ceil(cz-r));z<=endZ;z++){
   const dz=(z-cz)**2
   for(let x=Math.max(0,Math.ceil(cx-r));x<=endX;x++){
    const falloff=1-((x-cx)**2+dz)*inv
    if(falloff<=0)continue
    const i=z*w+x
    data[i]=Math.max(80,Math.round(data[i]*(1-strength*falloff**2)))
   }
  }
 }
}
