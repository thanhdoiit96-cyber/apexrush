import * as T from 'three'

// Bound instance buffers to the densest visible stretch. A batch may span
// 15 km, but even when crossing the line we upload only the local window.
export function routeInstances(group,geometry,material,items,length,range,behind,far=range,localShadows=false){
 const count=Math.ceil(length/64),step=length/count
 const bins=Array.from({length:count},()=>[])
 for(const item of items)bins[Math.floor(((item.d%length+length)%length)/step)%count].push(item)
 items.length=0
 const back=Math.ceil(behind/step),front=Math.ceil(far/step)
 const span=Math.min(count,front+back+1)
 let capacity=0,sum=0
 for(let i=0;i<count+span-1;i++){
  sum+=bins[i%count].length
  if(i>=span)sum-=bins[(i-span)%count].length
  capacity=Math.max(capacity,sum)
 }
 const mesh=new T.InstancedMesh(geometry,material,capacity)
 mesh.frustumCulled=false
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.setColorAt(0,bins.find(bin=>bin.length)[0].c)
 mesh.instanceColor.setUsage(T.DynamicDrawUsage)
 group.add(mesh)
 // Pack local casters first, so a 40 m sun frustum never has to
 // transform a full kilometre of detailed foliage or masonry.
 let nearby=0,visible=0
 if(localShadows){
  mesh.onBeforeShadow=()=>{mesh.count=nearby}
  mesh.onAfterShadow=()=>{mesh.count=visible}
 }
 function update(d){
  let n=0
  const start=Math.floor(d/step)-back+count
  for(let pass=0;pass<=(localShadows?1:0);pass++){
   for(let j=0;j<span;j++)for(const item of bins[(start+j)%count]){
    const delta=(item.d-d+length)%length
    const ahead=item.lod===2?far:item.lod===0?range*.55:range
    if(delta>ahead&&delta<length-behind)continue
    if(localShadows&&Number(delta>105&&delta<length-105)!==pass)continue
    mesh.setMatrixAt(n,item.m)
    mesh.setColorAt(n++,item.c)
   }
   if(!pass)nearby=n
  }
  mesh.count=visible=n
  mesh.visible=n>0
  if(n)for(const attr of [mesh.instanceColor,mesh.instanceMatrix]){
   attr.clearUpdateRanges()
   attr.addUpdateRange(0,n*attr.itemSize)
   attr.needsUpdate=true
  }
 }
 return {mesh,update}
}
