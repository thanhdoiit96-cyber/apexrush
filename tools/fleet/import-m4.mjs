// From the project root run node tools/fleet/import-m4.mjs
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {prepare} from './compact.mjs'
import {execFileSync} from 'node:child_process'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {packAccessors} from './coachwork.mjs'


const url='https://raw.githubusercontent.com/lukaizj/car-mod-saas/2a4cbf3b06769d7dff84bfdd3d1f445ef672be1a/public/models/bmw-m4.glb'
const dir=new URL('../../evidence/modern/',import.meta.url)
await mkdir(dir,{recursive:true})
const path=new URL('bmw.glb',dir)
const bytes=await readFile(path).catch(async err=>{
 if(err.code!=='ENOENT')throw err
 const response=await fetch(url)
 if(!response.ok)throw Error(response.status+' '+url)
 const file=Buffer.from(await response.arrayBuffer())
 await writeFile(path,file)
 return file
})
if(createHash('sha256').update(bytes).digest('hex')!=='913ac951ba2645777c91393b86aed2def2433a807e57e626b203908aa474b8fb')throw Error('Unexpected M4 revision')
const end=20+bytes.readUInt32LE(12)
const doc=JSON.parse(bytes.toString('utf8',20,end))
const folder=new URL('../../public/fleet/',import.meta.url)
// Share the original PNGs between both detail levels. Source images 0, 5 and 7 are identical.
const images=[0,1,2,3,6,9,10,11]
for(const i of images){
 const view=doc.bufferViews[doc.images[i].bufferView]
 const start=end+8+(view.byteOffset??0)
 await writeFile(new URL('m4-'+i+'.png',folder),bytes.subarray(start,start+view.byteLength))
}
doc.materials=doc.materials.map((_,i)=>({name:'M'+i}))
const blob=URL.createObjectURL(new Blob([bytes.subarray(end+8)]))
doc.buffers[0].uri=blob
globalThis.ProgressEvent??=class {}
const {scene}=await new GLTFLoader().parseAsync(doc,'')
URL.revokeObjectURL(blob)
scene.updateMatrixWorld(true)
const bounds=new T.Box3().setFromObject(scene,true),center=bounds.getCenter(new T.Vector3())
const length=4.794,scale=length/(bounds.max.z-bounds.min.z)
const finishes=['Satin','Grille','Paint','Leather','Lining','CabinTrim','Piano','Lens','Badge','Cluster',
 'Polished','Red','Leather','Leather','Optics','Engine','Inserts','Twill','Inserts','Glass','Badge','White',
 'StripeM','Reflector','Grille','Caliper','Rim','Rubber']
const maps={Grille:0,CabinTrim:1,Badge:2,Cluster:3,Optics:0,Engine:0,Inserts:0,Twill:6,StripeM:9,HubBadge:10,Rubber:11}
const styles={
 Satin:[0x272931,.2,.39],Grille:[0xd8dbdf,.53,.25],Leather:[0x25232a,0,.66],
 CabinTrim:[0xffffff,.15,.53],Piano:[0x101117,.45,.19],Lens:[0x718490,.06,.11],
 Badge:[0xffffff,.3,.22],Cluster:[0xffffff,.05,.36],Polished:[0xa4afb9,.85,.16],
 Optics:[0xe7ecf3,.68,.14],Engine:[0x70767d,.34,.46],Inserts:[0xf2f2f2,.29,.34],
 Twill:[0xd4dade,.36,.26],StripeM:[0xffffff,.25,.29],Reflector:[0x7a0007,.27,.21],HubBadge:[0xffffff,.28,.21]
}
const batches=new Map()
function add(part,finish,geo){
 const key=part+' '+finish
 if(!batches.has(key))batches.set(key,[])
 batches.get(key).push(prepare(geo,false,finish,finish in maps))
}
scene.traverse(o=>{
 if(!o.isMesh)return
 const id=Number(o.material.name.slice(1)),finish=finishes[id]
 const g=o.geometry.clone().applyMatrix4(o.matrixWorld).translate(-center.x,-bounds.min.y,-center.z)
  .rotateY(Math.PI).scale(scale,scale,scale)
 if(id<25)return add('Body',finish,g)
 // The four wheels share one index stream per material. Split triangles,
 // keeping each original logo and the brake disc separate from the spokes.
 const groups=new Map(),p=g.attributes.position,u=g.attributes.uv,idx=g.index.array
 for(let j=0;j<idx.length;j+=3){
  const a=idx[j],b=idx[j+1],c=idx[j+2]
  const corner=(p.getZ(a)<0?'0':'1')+(p.getX(a)<0?'L':'R')
  const part=(id===25?'Brake':'Wheel')+corner
  const s=id===26?(u.getX(a)+u.getX(b)+u.getX(c))/3:1
  const mat=s<.27?'HubBadge':s<.89?'Rotor':finish
  const k=part+' '+mat
  if(!groups.has(k))groups.set(k,[])
  groups.get(k).push(a,b,c)
 }
 for(const [key,indices] of groups)add(...key.split(' '),g.clone().setIndex(indices))
})
const sources=new Map([...batches].map(([k,v])=>[k,mergeGeometries(v)]))
function box(key){
 const g=sources.get(key)
 g.computeBoundingBox()
 return g.boundingBox
}
const size=b=>b.getSize(new T.Vector3())
const tires=[],tracks=[],centres=[]
for(const i of [0,1]){
 const wheel='Wheel'+i+'L ',b=box(wheel+'Rubber'),c=b.getCenter(new T.Vector3())
 tracks.push(-2*c.x)
 centres.push(c.z)
 tires.push([size(b).x,size(b).y/2,size(box(wheel+'Rim')).y/2])
}
// The source front tyres sit 18 mm above the ground. Centre each corner
// on its physical spin axis, moving its non-rotating caliper with it.
for(const i of [0,1])for(const side of [-1,1]){
 const id=i+(side<0?'L':'R')
 const c=box('Wheel'+id+' Rubber').getCenter(new T.Vector3())
 for(const [k,g] of sources)if(k.startsWith('Wheel'+id+' ')||k.startsWith('Brake'+id+' ')){
  g.translate(side*tracks[i]/2-c.x,tires[i][1]-c.y,centres[i]-c.z)
 }
}
const dims={length,width:size(bounds).x*scale,roof:size(bounds).y*scale,shellWidth:size(box('Body Paint')).x,tires,tracks,centres}
console.log(dims)
for(const low of [false,true]){
 const model=new T.Scene()
 for(const [name,g] of sources){
  const [part,finish]=name.split(' ')
  const [color,metalness,roughness]=styles[finish]??[0xffffff,0,.5]
  const m=new T.MeshStandardMaterial({name:finish,side:T.DoubleSide,color,metalness,roughness})
  if(finish==='Lens'){m.transparent=true;m.opacity=.22;m.depthWrite=false}
  const mesh=new T.Mesh(low?prepare(g,true,finish,true):g,m)
  mesh.name=name
  mesh.userData={part,finish}
  if(finish in maps)mesh.userData.texture='m4-'+maps[finish]+'.png'
  model.add(mesh)
 }
 model.userData={...doc.asset.extras,changes:'Apex Rush conversion. See modern-cars.txt'}
 const file=low?'m4g82-low.glb':'m4g82.glb'
 const data=Buffer.from(await new GLTFExporter().parseAsync(model,{binary:true}))
 await writeFile(new URL(file,folder),packAccessors(data))
 console.log(file,model.children.reduce((total,o)=>total+o.geometry.index.count/3,0),'triangles')
}
execFileSync(process.execPath,['tools/fleet/compress.mjs','public/fleet','m4g82'],{stdio:'inherit'})
