import * as T from 'three'
import {MeshoptSimplifier as simplifier} from 'meshoptimizer'
await simplifier.ready
// Compact only referenced vertices. Simplify only when requested by the importer.
export function prepare(g,low,finish,sourceUV=false,ratio=.17,error=.004){
 const {position,normal}=g.attributes
 let ids=Uint32Array.from(g.index.array)
 if(low&&ids.length>900){
  const target=Math.max(300,Math.floor(ids.length*ratio/3)*3)
  const [reduced]=simplifier.simplify(ids,position.array,3,target,error,['Permissive','PreserveFolds'])
  if(reduced.length)ids=reduced
 }
 const [remap,n]=simplifier.compactMesh(ids)
 const geo=new T.BufferGeometry()
 for(const [key,attr] of Object.entries({position,normal})){
  const array=new Float32Array(n*3)
  for(let i=0;i<remap.length;i++)if(remap[i]<n)array.set(attr.array.subarray(i*3,i*3+3),remap[i]*3)
  geo.setAttribute(key,new T.BufferAttribute(array,3))
 }
 geo.setIndex(new T.BufferAttribute(n>=65535?ids:Uint16Array.from(ids),1))
 // Continuous projection for clearcoat grain, radiator grille and twill.
 const p=geo.attributes.position, uv=new T.BufferAttribute(new Float32Array(n*2),2)
 if(sourceUV||finish==='Badge'){
  for(let i=0;i<remap.length;i++)if(remap[i]<n)uv.setXY(remap[i],g.attributes.uv.getX(i),g.attributes.uv.getY(i))
 }else for(let i=0;i<n;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const f=finish==='Void'?6:finish==='Carbon'?1.4:1
  uv.setXY(i,f*(x+.63*z),f*(y-.59*z+.17*x))
 }
 geo.setAttribute('uv',uv)
 return geo
}
