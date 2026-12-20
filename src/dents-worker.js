import {BufferGeometry,BufferAttribute} from 'three'
import {dent} from './dents.js'

let parts,base,coat,panels
function restore(){
 parts=base.map(({positions,normals,index})=>{
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(positions.slice(),3))
  g.setAttribute('normal',new BufferAttribute(normals.slice(),3))
  if(index)g.setIndex(new BufferAttribute(index,1))
  return g
 })
}
self.onmessage=({data})=>{
 if(data.base){
  base=data.base;coat=data.coat;panels=base.length
  restore()
  return
 }
 if(data.reset){restore();return}
 const {changed,mark}=dent(parts,coat,parts.length-panels,data.hit)
 if(mark){changed.push(parts.length);parts.push(mark)}
 const transfer=[]
 const changes=changed.map(i=>{
  const {position,normal,uv}=parts[i].attributes
  const p=position.array.slice(),n=normal.array.slice()
  transfer.push(p.buffer,n.buffer)
  return {i,p,n,uv:parts[i]===mark?uv.array:undefined}
 })
 self.postMessage({generation:data.generation,changes},transfer)
}
