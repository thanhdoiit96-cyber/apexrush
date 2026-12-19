import * as T from 'three'
import {prepare} from './compact.mjs'
import {components} from './components.mjs'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {readFile} from 'node:fs/promises'

export function modelXMaterial(id,name){
 // The bright door surrounds and the turned faces of the wheels share aluminium.
 if(id===1&&Number(name.split('_')[1])<36)return ['Rim','Wheel']
 const finish=['Rubber','Aluminium','Black','Paint','Glass','Black','Satin','Aluminium','TailLens','White','Lens','Lens'][id]
 return [finish,id===0||id===2?'Wheel':'Body']
}
export function splitModelX(name,g,add,id){
 if(id!==9)return false
 const p=g.attributes.position,idx=g.index.array,lights={Red:[],White:[]}
 for(let i=0;i<idx.length;i+=3){
  lights[p.getZ(idx[i])>0?'Red':'White'].push(idx[i],idx[i+1],idx[i+2])
 }
 for(const [color,ids] of Object.entries(lights))if(ids.length)add('Body',color,g.clone().setIndex(ids))
 return true
}
export function vf9Material(id,name){
 // The running boards share the tyre shader. Only these four meshes rotate.
 if(id===15&&!/^Plane(015|027|032|033)_/.test(name))return ['Satin','Body']
 if(id===13&&name.startsWith('Cylinder'))return ['Aluminium','Wheel']
 if(id===12&&name.startsWith('Plane'))return ['TailLens','Body']
 const finish=['Paint','Black','Red','White','Satin','Void','Titanium','Glass','Aluminium','White','Aluminium',
  'Titanium','Lens','Aluminium','Black','Rubber','Rim','Black','Lens','Satin','Reflector'][id]
 return [finish,id>=15&&id<=17?'Wheel':'Body']
}

export function suvBrakes(groups,add){
 for(const corner of ['0L','0R','1L','1R']){
  const box=new T.Box3(),side=corner.endsWith('L')?-1:1
  for(const g of groups.get('Wheel'+corner+' Rubber'))box.union(new T.Box3().setFromBufferAttribute(g.attributes.position))
  const center=box.getCenter(new T.Vector3()),width=box.getSize(new T.Vector3()).x
  const x=center.x+side*width*.13,{y,z}=center
  for(const [radius,depth,finish] of [[.208,.027,'Rotor'],[.096,.086,'Titanium']]){
   add('Wheel'+corner,finish,new T.CylinderGeometry(radius,radius,depth,64).rotateZ(Math.PI/2).translate(x,y,z))
  }
  add('Brake'+corner,'Caliper',new RoundedBoxGeometry(.084,.191,.089,3,.027).translate(x,y,z+(corner[0]==='0'?.182:-.182)))
 }
}

// Both downloads are exterior models. Reuse the game's five- and seven-seat
// cabins, leaving the dashboard and movable steering wheel in vehicle space.
export async function addCabin(model,key){
 const bytes=await readFile(new URL('./sources/v-line/'+key+'.glb',import.meta.url))
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const {scene}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
 for(const mesh of [...scene.children]){
  if(!['Cabin','Handwheel'].includes(mesh.userData.part))continue
  // Keep the imported windscreen pillars. The V-Line pillars follow a
  // different roof profile and would break through the new glass.
  if(mesh.userData.part==='Cabin'&&mesh.userData.finish==='Dash'){
   const keep=[]
   for(const {box,indices} of components(mesh.geometry)){
    if(box.min.z< -1&&box.max.y>1.5)continue
    keep.push(...indices)
   }
   mesh.geometry=prepare(mesh.geometry.setIndex(keep),false,'Dash',!!mesh.geometry.attributes.uv)
  }
  // The five-seat donor has a V emblem made from two chrome strokes.
  if(key==='vf8'&&mesh.userData.part==='Handwheel'&&mesh.userData.finish==='Satin'){
   const keep=[]
   for(const {box,indices} of components(mesh.geometry)){
    if(box.min.x>-.44&&box.max.x<-.37)continue
    keep.push(...indices)
   }
   mesh.geometry=prepare(mesh.geometry.setIndex(keep),false,'Satin',!!mesh.geometry.attributes.uv)
  }
  mesh.userData.finish='Interior'+mesh.userData.finish
  model.add(mesh)
 }
}
