import * as T from 'three/webgpu'
import {texture,vec2,vec3,positionLocal,normalWorldGeometry,uniform,materialClearcoatNormal,
 materialClearcoatRoughness,modelViewMatrix,mat3} from 'three/tsl'

// A tile of spherical caps and short drainage tails in vehicle space.
// RG stores the slopes, B the height. The mip chain averages subpixel beads.
function beads(){
 const n=512,pixels=new Uint8Array(n*n*4)
 for(let k=0;k<pixels.length;k+=4){pixels[k]=pixels[k+1]=128;pixels[k+3]=255}
 let seed=520
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let j=0;j<3200;j++){
  const a=random()*n,b=random()*n,r=1+random()**4*5.6
  const tail=r>5?random()**3*6:0
  for(let y=Math.floor(b-r);y<=b+r*(tail+1);y++)for(let x=Math.floor(a-r);x<=a+r;x++){
   const k=4*((y&511)*n+(x&511))
   const dy=(y-b)/r,dx=(x-a)/r
   const t=Math.min(tail,Math.max(0,dy))
   const h=1-dx*dx*(1+t*3.5)-(dy-t)**2
   if(h<=0)continue
   const height=255*Math.sqrt(h)/(1+t*1.6)
   if(height<=pixels[k+2])continue
   pixels[k]=128+dx*122
   pixels[k+1]=128+(dy-t)*122
   pixels[k+2]=height
  }
 }
 const map=new T.DataTexture(pixels,n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
 map.generateMipmaps=true;map.needsUpdate=true
 return map
}

export function rainFinish(){
 const map=beads(),wet=uniform(.85),stretch=uniform(.86)
 const p=positionLocal
 // Flatten the longitudinal gradient in the slipstream without sliding
 // every bead along the panels when the driver accelerates.
 const top=texture(map,vec2(p.x,p.z.mul(.86)).mul(1.34))
 const vertical=texture(map,vec2(p.x.add(p.z.mul(.81)),p.y.mul(.79)).mul(1.53))
 const face=normalWorldGeometry.y.smoothstep(.24,.87)
 const xy=vertical.rg.sub(128/255),xz=top.rg.sub(128/255)
 const grad=face.mix(vec3(xy.x,xy.y,xy.x.mul(.81)),vec3(xz.x,0,xz.y.mul(stretch)))
 const coverage=face.mix(vertical.b,top.b).mul(wet)
 const slope=mat3(modelViewMatrix).mul(grad).mul(wet)
 return {
  apply(material){
   const normal=materialClearcoatNormal
   const tangent=slope.sub(normal.mul(normal.dot(slope)))
   material.clearcoatNormalNode=normal.add(tangent.mul(.78)).normalize()
   material.clearcoatRoughnessNode=materialClearcoatRoughness.mul(wet.mul(-.24).add(1)).add(coverage.mul(.14))
  },
  update(speed,tunnel,dt){
   const amount=.93-.58*tunnel-.19*Math.min(1,speed/80)
   wet.value=T.MathUtils.damp(wet.value,amount,tunnel?.36:1.75,dt)
   stretch.value=T.MathUtils.damp(stretch.value,1-.43*Math.min(1,speed/78),1.2,dt)
  },
  dispose(){map.dispose()}
 }
}
