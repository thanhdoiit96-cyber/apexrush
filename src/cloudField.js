import * as T from 'three/webgpu'

// Cloud base in metres, air flow in m/s, condensate threshold and extinction.
// A dry canyon has little more than cirrus. The low wet stratus in Đà Lạt
// casts a much softer shadow than the broken marine cumulus over Hải Vân.
const climates=[
 [620,9,-4,.30,2.05,.44],
 [1780,-6,4,.656,1.1,.36],
 [1090,8,3,.548,1.48,.47],
 [975,3,-2,.558,1.44,.58],
 [1210,-14,6,.532,1.82,.51],
 [1520,8,2,.612,.83,.33],
 [1310,-6,-8,.618,1.45,.47],
 [570,5,3,.32,2.28,.66],
 [815,4,2,.507,1.35,.47],
 [970,-9,5,.56,1.57,.54],
 [1340,-8,-4,.574,1.62,.48]
]

const size=512,mask=size-1,period=8700
const clamp=x=>Math.max(0,Math.min(1,x))
function smooth(x){
 x=clamp(x)
 return x*x*(3-2*x)
}
let cached
// Rotated integer lattice vectors keep every octave periodic across the
// texture borders. The three fields are optical mass, erosion and fibres.
function bake(){
 const out=new Uint8Array(size*size*4)
 const seed=new Float32Array(size*size)
 let state=283109
 for(let i=0;i<seed.length;i++){
  state=(Math.imul(1664525,state)+1013904223)>>>0
  seed[i]=state/4294967296-.5
 }
 function noise(u,v,a,b,dx){
  const p=u+b*v,q=v-b*u
  const x=(p-Math.floor(p))*a,y=(q-Math.floor(q))*a
  const i=Math.floor(x),j=Math.floor(y)
  const s=x-i,t=y-j,fx=s*s*(3-2*s),fy=t*t*(3-2*t)
  const left=(i+dx)&mask,right=(i+1===a?dx:left+1)&mask,row=j*size,next=j+1===a?0:row+size
  const top=seed[row+left]*(1-fx)+seed[row+right]*fx
  const bottom=seed[next+left]*(1-fx)+seed[next+right]*fx
  return top*(1-fy)+bottom*fy
 }
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/size,v=y/size
  const sx=noise(u,v,7,0,35),sy=noise(u,v,9,0,97)
  const p=u+sx*.041,q=v+sy*.041
  const high=noise(p,q,70,1,128)*.42+noise(p,q,172,0,220)*.31+noise(p,q,245,-1,353)*.2
  const medium=noise(p,q,22,-1,66)*.54+noise(p,q,49,0,112)*.34+high*.37
  const low=noise(p,q,4,1,7)*.39+noise(p,q,11,0,21)*.33+noise(p,q,15,1,31)*.26+medium*.35
  const striation=noise(p,q*6,14,0,155)*.57+noise(p,q*8,29,0,198)*.34+high*.23
  const k=(x+y*size)*4
  out[k]=clamp(.5+low)*255
  out[k+1]=clamp(.5+medium+high*.34)*255
  out[k+2]=clamp(.5+striation)*255
  out[k+3]=clamp(.5+high)*255
 }
 return out
}
export function cloudField(id,phase){
 cached??=bake()
 const atlas=new T.DataTexture(cached,size,size)
 atlas.wrapS=atlas.wrapT=T.RepeatWrapping
 atlas.minFilter=T.LinearMipmapLinearFilter
 atlas.magFilter=T.LinearFilter
 atlas.generateMipmaps=true
 atlas.needsUpdate=true
 const [base,windX,windZ,threshold,extinction,shadow]=climates[id]
 const drift=new T.Vector2()
 function advance(t){
  drift.set((t+phase)*windX/period,(t+phase)*windZ/period)
 }
 advance(0)
 function sample(x,z){
  const u=x*size-.5,v=z*size-.5
  const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j
  const left=i&mask,right=(i+1)&mask,top=(j&mask)*size,below=((j+1)&mask)*size
  return ((cached[(top+left)*4]*(1-s)+cached[(top+right)*4]*s)*(1-t)
       +(cached[(below+left)*4]*(1-s)+cached[(below+right)*4]*s)*t)/255
 }
 function coverage(dx,dy,dz,x=0,y=0,z=0){
  const distance=(base-y)/Math.max(.042,dy)
  const mass=sample(drift.x+(x+dx*distance)/period,drift.y+(z+dz*distance)/period)
  return smooth((mass-threshold+.09)/.23)
 }
 return {atlas,advance,coverage,base,period,drift,threshold,extinction,shadow}
}
