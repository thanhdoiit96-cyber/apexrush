import * as T from 'three/webgpu'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {uv,positionLocal,positionWorld,vec3,uniform,texture,bumpMap,float,normalWorldGeometry} from 'three/tsl'

let library,pending
export function prepareVerge(){
 return pending??=new GLTFLoader().loadAsync('/verge.glb').then(({scene})=>{
  const source={}
  for(const name of ['RainTree','Crown','Rosette','Scree']){
   const mesh=scene.getObjectByName(name)
   source[name]=mesh.geometry
   mesh.material.dispose()
  }
  library=source
 }).catch(error=>{
  // The primitive biome remains available on a partial offline install.
  pending=null
  console.warn('Using fallback vegetation',error)
 })
}

// The branch origin is at the lower edge. GLB UVs have a top-left origin.
// Each bent spray holds dozens of alternating leaflets, with a continuous
// midrib, backlit tips and irregular bites around the blade perimeter.
function leafSpray(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=512
 const ctx=canvas.getContext('2d')
 let seed=85312
 const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 function line(a,b,c,d,width,color){
  ctx.beginPath()
  ctx.moveTo(a,b);ctx.lineTo(c,d)
  ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
 }
 function blade(x,y,angle,w,l){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle)
  const shade=.67+.33*rnd()
  const color=k=>'rgb('+k*shade*.97+','+k*shade+','+k*shade*.89+')'
  const grad=ctx.createLinearGradient(0,0,0,-l)
  grad.addColorStop(0,color(136));grad.addColorStop(.71,color(247));grad.addColorStop(1,color(217))
  ctx.beginPath();ctx.moveTo(0,0)
  ctx.bezierCurveTo(w,-l*.12,w,-l*.66,w*.12,-l)
  ctx.bezierCurveTo(-w,-l*.61,-w*.74,-l*.19,0,0)
  ctx.fillStyle=grad;ctx.fill()
  line(0,0,w*.07,-l*.88,1.6,color(255))
  for(let j=1;j<5;j++)for(const sign of [-1,1])
   line(0,-j*l*.137,sign*w*.52,-j*l*.137-l*.13,.77,color(255))
  ctx.restore()
 }
 line(256,512,250,64,8,'#605240')
 for(let k=0;k<11;k++){
  const sign=k%2?-1:1,y=482-k*39,x=256-.6*k,w=(115+rnd()*78)*(1-k*.048)
  const d=sign*w,h=-(58+rnd()*57)
  line(x,y,x+d,y+h,4.6,'#95915e')
  for(let j=0;j<12;j++){
   const t=(j+rnd()*.6)/12,a=Math.atan2(d,-h)+(j%2?1:-1)*(.57+.66*rnd())
   blade(x+d*t,y+h*t,a,13+rnd()*19,31+rnd()*45)
  }
  blade(x+d,y+h,sign*.57,21,57)
 }
 const map=new T.CanvasTexture(canvas)
 map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}

export function vergeKit(id,quality,atlas,grove){
 if(!library||!quality)return null
 const wet=id===0||id===7
 const breeze=uniform(0)
 function foliage(map,strength){
  const mat=new T.MeshStandardNodeMaterial({vertexColors:true,side:T.DoubleSide,map,
   alphaTest:map?.31:0,roughness:wet?.46:.83,envMapIntensity:.68})
  const gust=positionLocal.x.mul(.37).add(positionLocal.z.mul(.64)).add(breeze.mul(1.94))
  const sway=gust.sin().add(gust.mul(2.72).sin().mul(.23)).mul(uv().y.oneMinus()).mul(strength)
  mat.positionNode=positionLocal.add(vec3(sway,sway.mul(.13),sway.mul(.43)))
  // Slight lift through the shadowed side of the leaf.
  mat.emissiveNode=vec3(.009,.017,.003).mul(uv().y.oneMinus())
  return mat
 }
 const kit={update(time){breeze.value=time}}
 if(grove&&id!==5){
  const bark=grove.material.clone()
  bark.map=bark.bumpMap=grove.material.map.clone()
  bark.map.wrapT=T.RepeatWrapping
  bark.vertexColors=true
  kit.trunk={geometry:library.RainTree.clone(),material:bark}
  kit.crown={geometry:library.Crown.clone(),material:foliage(leafSpray(),id===4?.071:.036)}
 }
 if(id!==2)kit.herb={geometry:library.Rosette.clone(),material:foliage(null,.029)}
 if([1,2,6,7,8,9,10].includes(id)){
  const mat=new T.MeshStandardNodeMaterial({vertexColors:true,roughness:wet?.51:.91})
  const grain=texture(atlas,positionWorld.xz.add(positionWorld.yx.mul(.71)).mul(.61)).r
  mat.colorNode=grain.mul(.76).add(.53).xxx
  if(id===2)mat.colorNode=mat.colorNode.add(normalWorldGeometry.y.add(grain.mul(.47)).smoothstep(.49,.95).mul(.76).xxx)
  if(quality===2)mat.normalNode=bumpMap(grain,float(.094))
  kit.scree={geometry:library.Scree.clone(),material:mat}
 }
 return kit
}
