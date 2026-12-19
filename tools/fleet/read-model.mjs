// Build-time loading only. The game uses the existing Meshopt decoder.
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import draco from 'draco3dgltf'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const dir=new URL('../../evidence/modern/',import.meta.url)
globalThis.ProgressEvent??=class {}
async function dracoLoader(){
 const api=await draco.createDecoderModule({})
 return {
  preload(){},
  decodeDracoFile(data,done,attributes){
   const decoder=new api.Decoder(),mesh=new api.Mesh(),input=new api.DecoderBuffer()
   try{
    input.Init(new Int8Array(data),data.byteLength)
    const status=decoder.DecodeBufferToMesh(input,mesh)
    if(!status.ok())throw Error(status.error_msg())
    const g=new T.BufferGeometry()
    for(const [name,id] of Object.entries(attributes)){
     const attr=decoder.GetAttributeByUniqueId(mesh,id),width=attr.num_components()
     const size=mesh.num_points()*width*4,ptr=api._malloc(size)
     try{
      decoder.GetAttributeDataArrayForAllPoints(mesh,attr,api.DT_FLOAT32,size,ptr)
      g.setAttribute(name,new T.BufferAttribute(new Float32Array(api.HEAPF32.buffer,ptr,size/4).slice(),width))
     }finally{api._free(ptr)}
    }
    const size=mesh.num_faces()*12,ptr=api._malloc(size)
    try{
     decoder.GetTrianglesUInt32Array(mesh,size,ptr)
     g.setIndex(new T.BufferAttribute(new Uint32Array(api.HEAPU32.buffer,ptr,size/4).slice(),1))
    }finally{api._free(ptr)}
    done(g)
   }finally{
    api.destroy(input);api.destroy(mesh);api.destroy(decoder)
   }
  }
 }
}
export async function readModel({file,url,sha256}){
 const path=new URL(file+'.glb',dir)
 const data=await readFile(path).catch(async err=>{
  if(err.code!=='ENOENT'||!url)throw err
  const res=await fetch(url)
  if(!res.ok)throw Error(res.status+' '+url)
  return Buffer.from(await res.arrayBuffer())
 })
 if(sha256&&createHash('sha256').update(data).digest('hex')!==sha256)throw Error('Unexpected source '+file)
 if(url){
  await mkdir(dir,{recursive:true})
  await writeFile(path,data,{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e})
 }
 const end=20+data.readUInt32LE(12),doc=JSON.parse(data.toString('utf8',20,end))
 const materials=doc.materials
 doc.materials=materials.map((_,i)=>({name:'M'+i}))
 const image=i=>{
  const v=doc.bufferViews[doc.images[i].bufferView]
  const start=end+8+(v.byteOffset||0)
  return data.subarray(start,start+v.byteLength)
 }
 const blob=URL.createObjectURL(new Blob([data.subarray(end+8)]))
 doc.buffers[0].uri=blob
 try{
  const loader=new GLTFLoader()
  if(doc.extensionsUsed?.includes('KHR_draco_mesh_compression'))loader.setDRACOLoader(await dracoLoader())
  const {scene}=await loader.parseAsync(doc,'')
  scene.updateMatrixWorld(true)
  return {scene,materials,image,credit:doc.asset.extras}
 }finally{URL.revokeObjectURL(blob)}
}
