import * as T from 'three/webgpu'
import {positionWorld,normalWorldGeometry,cameraPosition,texture,reflector,vec2,mix,float,bumpMap} from 'three/tsl'

// One non-repeating height field across the bay. Low areas retain wash water.
// The other channels hold concrete mottling, aggregate and rubber deposits.
function surfaceMap(){
 const n=1024,bytes=new Uint8Array(4*n*n),lattice=new Float32Array(256*256)
 let seed=75918
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let i=0;i<lattice.length;i++)lattice[i]=rand()-.5
 const ease=t=>t*t*(3-2*t),lerp=(a,b,t)=>a+(b-a)*t
 function noise(x,y){
  const u=Math.floor(x),v=Math.floor(y),f=ease(x-u),g=ease(y-v)
  const a=u&255,b=(u+1)&255,c=(v&255)*256,d=((v+1)&255)*256
  return lerp(lerp(lattice[c+a],lattice[c+b],f),lerp(lattice[d+a],lattice[d+b],f),g)
 }
 const byte=v=>Math.max(0,Math.min(255,Math.round(v*255)))
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=(x/n-.5)*19.8,b=(y/n-.5)*19.8,k=(y*n+x)*4
  const coarse=noise(a*.75+46,b*.92+19)
  let relief=coarse*.56,gain=.25
  for(let f=2;f<=64;f*=2){
   relief+=gain*noise(a*f,b*f)
   gain*=.68
  }
  const grit=rand()-.5
  const line=Math.abs(Math.abs(a+.043*Math.sin(b*2.1))-.84)
  const tyre=line<.146&&b>-.95?(.6+.37*Math.sin(line*188))*(.62+coarse):0
  bytes[k]=byte(.48+relief+.21*grit)
  bytes[k+1]=byte(.52+grit*.69+relief*.34)
  const wash=Math.exp(-((a+2.23)**2/.7+(b+1.34)**2/3.1))
  const pool=Math.exp(-((a+1.74)**2/2.8+(b+2.31)**2/.43))
  bytes[k+2]=byte(.4+relief+noise(23+a*.49,b*.58)*.2+.033*grit+.36*wash+.29*pool)
  bytes[k+3]=byte(tyre)
 }
 const map=new T.DataTexture(bytes,n,n)
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true;map.anisotropy=8;map.needsUpdate=true
 return map
}

export function bayFloor(scene,wear,quality){
 const map=surfaceMap(),xy=positionWorld.xz
 const slab=texture(map,xy.div(19.8).add(.5))
 const grit=texture(wear,xy.mul(.36)).r
 const level=slab.b.add(grit.sub(.5).mul(.095))
 const water=level.smoothstep(.515,.55),damp=level.smoothstep(.36,.52)
 const matte=water.oneMinus()
 const floor=new T.MeshStandardNodeMaterial({map,roughnessMap:wear,metalness:.065})
 const tint=mix(new T.Color(0x343b40),new T.Color(0x777b7e),slab.r)
 floor.colorNode=tint.mul(grit.mul(.85).add(.52)).mul(slab.a.mul(-.65).add(1)).mul(damp.mul(-.57).add(1))
 floor.roughnessNode=mix(grit.mul(.36).add(.49).sub(damp.mul(.27)),float(.093),water)
 const relief=grit.mul(.39).add(slab.g.mul(.38)).add(slab.r.mul(.23))
 floor.normalNode=bumpMap(mix(relief,float(.49),water),float(.034))
 const mirror=reflector({resolutionScale:quality===2?.84:.59,generateMipmaps:true,bounces:false})
 const distortion=vec2(grit.sub(.52),slab.g.sub(.5)).mul(matte.mul(.031).add(.0018))
 mirror.uvNode=mirror.uvNode.add(distortion)
 const fresnel=normalWorldGeometry.dot(cameraPosition.sub(positionWorld).normalize()).abs().saturate().oneMinus().pow(5)
 const strength=mix(damp.mul(.078).add(.035),fresnel.mul(.83).add(.23),water)
 floor.emissiveNode=mirror.level(matte.mul(3.1).add(.58)).rgb.mul(strength)
 const plane=new T.Mesh(new T.PlaneGeometry(24,24),floor)
 plane.rotation.x=-Math.PI/2;plane.receiveShadow=true
 plane.add(mirror.target);scene.add(plane)
}
