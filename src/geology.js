import * as T from 'three/webgpu'
import {bumpMap,float,positionWorld,normalWorldGeometry,texture,triplanarTexture} from 'three/tsl'
const {sin,cos,PI,abs,pow,floor}=Math
const hash=(x,y)=>{
 let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0
 h=Math.imul(h^h>>>13,1274126177)
 return ((h^h>>>16)>>>0)/4294967296
}
const smooth=x=>x*x*(3-2*x)
const lerp=(a,b,x)=>a+(b-a)*x
function noise(x,y){
 const i=floor(x),j=floor(y),u=smooth(x-i),v=smooth(y-j)
 return lerp(lerp(hash(i,j),hash(i+1,j),u),lerp(hash(i,j+1),hash(i+1,j+1),u),v)
}
// Sandstone bedding, grain, fissures, erosion channels and glacial streaks.
function mineralSurface(id,q,atlas){
 const n=512,texels=new Uint8Array(n*n*4),desert=id===1
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const p=(j*n+i)*4,x=i/n,y=j/n
  const grain=hash(i,j),warp=noise(6*x,7*y),z=y+.055*warp+.008*noise(x*27,y*15)
  const layers=noise(x*4,z*156)*.56+noise(x*7,z*64)*.44
  const cracks=abs(noise(27*x+warp*2,z*3)-.51)
  const veins=Math.min(1,cracks*16)
  const mass=noise(x*13,z*12)*.47+noise(x*44,z*39)*.31+noise(x*105,z*90)*.22
  const v=Math.min(255,52+grain*23+mass*100+layers*(desert?83:41)+veins*41+warp*26)
  texels[p]=v;texels[p+1]=v*(desert?.89+.11*warp:1);texels[p+2]=v*(desert?.78+.2*mass:1);texels[p+3]=255
 }
 const map=new T.DataTexture(texels,n,n);map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true
 map.wrapS=map.wrapT=T.RepeatWrapping;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
 const mat=new T.MeshStandardNodeMaterial({map,vertexColors:true,roughness:id===2?.57:.93,side:T.DoubleSide})
 if(q){
  const bedding=texture(map)
  const detail=triplanarTexture(texture(atlas),null,null,float(.145),positionWorld,normalWorldGeometry).r
  const exposed=normalWorldGeometry.y.smoothstep(.16,.85)
  const wear=detail.sub(.58).mul(.92).add(1).add(exposed.mul(.26))
  const crack=detail.smoothstep(.32,.73)
  const strata=texture(atlas,positionWorld.xz.mul(.047).add(positionWorld.y.mul(.2))).r
  const rock=crack.mul(.49).add(.67).mul(strata.mul(.53).add(.7))
  mat.colorNode=bedding.rgb.mul(wear).mul(rock)
  mat.roughnessNode=detail.mul(.22).add(id===2?.37:.73)
  mat.normalNode=bumpMap(detail.mul(.52).add(bedding.r),float(.33))
 }
 return mat
}
function escarpment(id,seed,q){
 const desert=id===1,ice=id===2
 const n=[17,31,43][q],levels=[13,23,33][q],V=[],uv=[],color=[],idx=[]
 const s=seed*67+12,shade=new T.Color()
 const slant=hash(s,34)-.5,cap=desert?.078+.25*hash(s,42):ice?.13+.19*hash(s,62):.19+.15*hash(s,55)
 for(let j=0;j<=levels;j++){
  const v=j/levels
  const layer=noise(s,v*14),strata=(desert?.065:.03)*(layer-.5)
  for(let i=0;i<=n;i++){
   const u=i/n,a=u*PI*2,dx=cos(a),dz=sin(a)
   const mottled=noise(s+dx*4+v,dz*4+v*4),notch=noise(s+dx*7,dz*7+.45*v)
   const ridge=noise(s+dx*2+v*.46,dz*2-v*.24)
   const ledge=desert?.053*Math.tanh((noise(s,v*7)-.5)*22):.05*(noise(s+dx*11,v*16+dz*8)-.5)
   const erosion=.075*Math.max(0,1-Math.abs(noise(dx*6+v*.53,dz*6+s)-.42)*17)
   const radial=.57-(desert?.24:.33)*v+(cap-.25)*v*v+strata+.21*(ridge-.55)+.146*(notch-.57)+.104*(mottled-.4)+ledge-erosion
   const apron=desert?.12*Math.max(0,1-v*1.9):0
   const r=Math.max(.055,radial+apron)*(j===levels?0:1)
   const x=r*dx+.21*v*slant,z=r*dz*.89
   let y=v-.28+(desert?.19:.32)*v*v*(ridge-.45)+.055*(mottled-.52)
   if(!desert&&!ice){
    y+=.086*sin(a*2+seed)*sin(v*PI)+.026*sin(29*v+notch*5)
    y-=.14*v*v+.095*erosion
   }
   if(j===levels)y=(desert||ice)?.735:.603
   V.push(x,y,z);uv.push(u*2,v)
   const tone=(.68+.24*ridge+.17*layer+.11*mottled)*(1-erosion*5+ledge*1.85)
   if(desert)shade.setRGB(1,.78+.32*layer,.75+.3*layer)
   else if(ice&&v>.78+.12*(mottled-.5)&&seed!==1)shade.setRGB(1.85,1.76,1.6)
   else if(!ice&&v+layer*.22+mottled*.28>.94)shade.setRGB(.57,.84,.41)
   else shade.setRGB(.8+.27*mottled,.84+.16*ridge,.95)
   shade.multiplyScalar(tone*(.71+.3*v)).toArray(color,color.length)
   const k=j*(n+1)+i
   if(i&&j)idx.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
  }
 }
 const g=new T.BufferGeometry()
 for(const [name,arr,d] of [['position',V,3],['uv',uv,2],['color',color,3]])g.setAttribute(name,new T.Float32BufferAttribute(arr,d))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}
export function geology(id,q,atlas){
 const surfaces=mineralSurface(id,q,atlas)
 const shapes=Array.from({length:5},(_,i)=>escarpment(id,i,q))
 // Riverbank rocks never approach the car. Use the lowest tessellation
 // and share one batch regardless of the roadside geometry setting.
 const bank=id===9?escarpment(id,6,0):null
 return {surfaces,shapes,bank}
}
