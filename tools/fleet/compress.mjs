// Repack Blender's separate attribute streams in place. Keep object extras,
// topology, materials and coordinate space intact for suspension and damage.
import {MeshoptEncoder as encoder,MeshoptDecoder as decoder} from 'meshoptimizer'
import {readFile,writeFile,readdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const folder=new URL('../../public/fleet/',import.meta.url)
const ext='EXT_meshopt_compression'
await Promise.all([encoder.ready,decoder.ready])
for(const name of await readdir(process.argv[2]??folder)){
 if(!name.endsWith('.glb'))continue
 if(process.argv[3]&&![process.argv[3]+'.glb',process.argv[3]+'-low.glb'].includes(name))continue
 const path=new URL(name,folder),data=await readFile(process.argv[2]?process.argv[2]+'/'+name:path)
 const end=20+data.readUInt32LE(12)
 const doc=JSON.parse(data.toString('utf8',20,end))
 if(doc.extensionsRequired?.includes(ext))continue
 assert.equal(doc.buffers.length,1)
 assert.equal(doc.bufferViews.length,doc.accessors.length)
 // Spatially local triangles improve the index codec and the GPU cache.
 const array=(index,Type)=>{
  const a=doc.accessors[index],v=doc.bufferViews[a.bufferView]
  return new Type(data.buffer,data.byteOffset+end+8+(v.byteOffset||0),v.byteLength/Type.BYTES_PER_ELEMENT)
 }
 // Blender shares identical wheel index streams across separate primitives.
 // Reuse one permutation per index accessor. Skip incompatible shared attributes.
 const primitives=doc.meshes.flatMap(m=>m.primitives)
 const owner=new Map(),skip=new Set(),permutations=new Map(),done=new Set()
 for(const p of primitives)for(const index of Object.values(p.attributes)){
  if(owner.has(index)&&owner.get(index)!==p.indices){
   skip.add(p.indices)
   skip.add(owner.get(index))
  }
  owner.set(index,p.indices)
 }
 for(const p of primitives){
  if(skip.has(p.indices))continue
  if(!permutations.has(p.indices)){
   const attr=doc.accessors[p.indices]
   const indices=array(p.indices,attr.componentType===5123?Uint16Array:Uint32Array)
   const temp=new Uint32Array(indices)
   permutations.set(p.indices,encoder.reorderMesh(temp,true,true))
   indices.set(temp)
  }
  const [remap,vertices]=permutations.get(p.indices)
  for(const index of Object.values(p.attributes)){
   if(done.has(index))continue
   done.add(index)
   assert.equal(doc.accessors[index].count,vertices)
   const dest=array(index,Float32Array),source=dest.slice(),size=dest.length/vertices
   for(let i=0;i<vertices;i++)for(let k=0;k<size;k++)dest[remap[i]*size+k]=source[i*size+k]
  }
 }
 const bin=[],align=n=>(4-n%4)%4
 let packed=0,raw=0
 for(const a of doc.accessors){
  const view=doc.bufferViews[a.bufferView],count=a.count,stride=view.byteLength/count
  assert.ok(!view.extensions&&!view.byteStride&&!a.byteOffset)
  const input=new Uint8Array(data.buffer,data.byteOffset+end+8+(view.byteOffset||0),view.byteLength)
  let stream=input,mode='TRIANGLES',filter='NONE'
  if(a.type!=='SCALAR'){
   assert.equal(a.componentType,5126)
   mode='ATTRIBUTES';filter='EXPONENTIAL'
   const floats=new Float32Array(input.buffer,input.byteOffset,input.length/4)
   // Tiled UVs on the M4 span thousands of repeats. A shared exponent
   // would smear small UV islands, so keep those streams lossless.
   if(a.type==='VEC2'&&a.min&&[...a.min,...a.max].some(v=>Math.abs(v)>=32))filter='NONE'
   else stream=encoder.encodeFilterExp(floats,count,stride,a.min?(a.type==='VEC2'?21:18):a.type==='VEC2'?15:13,'SharedComponent')
   if(a.min){
    const decoded=new Float32Array(floats.length)
    decoder.decodeGltfBuffer(new Uint8Array(decoded.buffer),count,stride,encoder.encodeGltfBuffer(stream,count,stride,mode),mode,filter)
    a.min.fill(Infinity);a.max.fill(-Infinity)
    decoded.forEach((v,i)=>{
     assert.ok(Math.abs(v-floats[i])<.00005, name+' accessor '+doc.accessors.indexOf(a)+' component '+i+': '+floats[i]+' -> '+v)
     const axis=i%a.min.length
     a.min[axis]=Math.min(a.min[axis],v);a.max[axis]=Math.max(a.max[axis],v)
    })
   }
  }
  const bytes=encoder.encodeGltfBuffer(stream,count,stride,mode)
  view.buffer=1;view.byteOffset=raw
  view.extensions={[ext]:{buffer:0,byteOffset:packed,byteLength:bytes.length,byteStride:stride,count,mode,filter}}
  bin.push(bytes,Buffer.alloc(align(bytes.length)))
  packed+=bytes.length+align(bytes.length)
  raw+=view.byteLength+align(view.byteLength)
 }
 doc.buffers=[{byteLength:packed},{byteLength:raw,extensions:{[ext]:{fallback:true}}}]
 for(const prop of ['extensionsRequired','extensionsUsed'])(doc[prop]??=[]).push(ext)
 const json=Buffer.from(JSON.stringify(doc)),length=json.length+align(json.length)
 const total=28+length+packed
 const header=values=>Buffer.from(new Uint32Array(values).buffer)
 const output=Buffer.concat([header([0x46546c67,2,total,length,0x4e4f534a]),json,Buffer.alloc(length-json.length,32),header([packed,0x004e4942]),...bin])
 assert.equal(output.length,total)
 await writeFile(path,output)
 console.log(name,data.length,'->',total)
}
