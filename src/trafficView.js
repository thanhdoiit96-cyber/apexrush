import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {fleet,prepareCar,templateFor} from './fleet.js'
import {vinfast} from './vinfast.js'
import {gapTo,trafficLane} from './traffic.js'
import {shadow} from './lighting.js'
import {rearPower} from './tailLights.js'

const models=[fleet.find(c=>c.key==='gtr20'),vinfast[0],vinfast[2]]
const paints=[0xe9e8df,0x647584,0x8b1d21,0x1b4461,0xcf811d,0x397068,0xc9d2dd,0x41424a]
export const prepareTraffic=()=>Promise.all(models.map(spec=>prepareCar(spec,true)))

// Batch low-detail meshes once per model. Keep the four rolling assemblies
// separate from their fixed calipers. Templates in the vehicle cache stay intact.
function template(spec){
 const root=new T.Group(),batches=new Map(),hubs={}
 const wheel=new T.MeshStandardMaterial({vertexColors:true,roughness:.46,metalness:.42,side:T.DoubleSide})
 const materials={
  Paint:new T.MeshStandardMaterial({name:'Traffic paint',roughness:.24,metalness:.38,side:T.DoubleSide}),
  Glass:new T.MeshStandardMaterial({color:0x102231,roughness:.11,metalness:.5,side:T.DoubleSide}),
  White:new T.MeshBasicMaterial({color:new T.Color(4.7,5.4,6),side:T.DoubleSide}),
  Red:new T.MeshBasicMaterial({color:0xef192a,side:T.DoubleSide}),trim:wheel
 }
 templateFor(spec,true).traverse(mesh=>{
  if(!mesh.isMesh)return
  const {part,finish}=mesh.userData
  if(finish.startsWith('Stripe')||part==='Wing'||part==='Support'||part==='Flares'||finish==='Lens'||finish==='TailLens')return
  const rolling=part.startsWith('Wheel')
  const key=rolling?part:materials[finish]?finish:'trim'
  const geo=mesh.geometry.clone()
  for(const attr of Object.keys(geo.attributes))if(!['position','normal'].includes(attr))geo.deleteAttribute(attr)
  if(rolling||key==='trim'){
   const rgb=new T.BufferAttribute(new Uint8Array(geo.attributes.position.count*3),3,true)
   const tint=spec.imported?{Rubber:0x14161a,Rim:0x575861,Rotor:0x45474b,Caliper:0xa1271d,Carbon:0x14171b,Void:0x0a0c0f,Graphite:0x454953}[finish]:null
   const c=tint?new T.Color(tint):mesh.material.color
   for(let j=0;j<rgb.count;j++)rgb.setXYZ(j,c.r,c.g,c.b)
   geo.setAttribute('color',rgb)
  }
  if(rolling){
   const axle=Number(part.at(-2)),side=part.endsWith('L')?-1:1
   const p=hubs[part]??=new T.Vector3(side*spec.tracks[axle]/2,spec.tires[axle][1],spec.axles[axle]*spec.length/2)
   geo.translate(-p.x,-p.y,-p.z)
  }
  if(!batches.has(key))batches.set(key,[])
  batches.get(key).push(geo)
 })
 for(const [key,parts] of batches){
  const mesh=new T.Mesh(mergeGeometries(parts),materials[key]??wheel)
  mesh.name=key
  if(hubs[key]){
   mesh.position.copy(hubs[key])
   mesh.name=key.startsWith('Wheel0')?'Steering knuckle':'Rear carrier'
  }
  mesh.receiveShadow=true
  mesh.castShadow=key==='Paint'||!!hubs[key]
  root.add(mesh)
  for(const p of parts)p.dispose()
 }
 return root
}

// One translucent footprint per car gives both low beams a soft falloff
// without changing the number of lights in every shader as cars pass.
function headlightSpill(){
 const w=96,h=128,pixels=new Uint8Array(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const t=y/h,dx=Math.abs((x/w-.5)*5)-.73,spread=.32+t*.78
  const intensity=Math.exp(-(dx*dx)/(spread*spread))*Math.min(1,t*12)*(1-t)**2
  pixels.set([170,211,255,Math.round(110*intensity)],(y*w+x)*4)
 }
 const map=new T.DataTexture(pixels,w,h)
 map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
 const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const spill=new T.Mesh(new T.PlaneGeometry(5,8),mat)
 spill.rotation.x=-Math.PI/2
 return spill
}

export function trafficView(scene,track,quality,inTunnel){
 const pool=models.map(spec=>[template(spec)])
 const night=track.id===0||track.id===2,output={}
 const beams=night?headlightSpill():null
 for(const [i,[model]] of pool.entries()){
  if(beams){
   const light=beams.clone()
   light.name='Headlight spill'
   light.position.set(0,.026,-models[i].length*.5-3.85)
   model.add(light)
  }
  model.visible=false;scene.add(model)
 }
 return (fleet,player)=>{
  const used=[0,0,0]
  for(const car of fleet){
   const gap=gapTo(player,car,track.length)
   if(car.hidden||gap< -44||gap>[155,235,305][quality])continue
   const list=pool[car.model],i=used[car.model]++
   if(!list[i]){
    const copy=list[0].clone()
    const paint=copy.getObjectByName('Paint')
    paint.material=paint.material.clone()
    const tail=copy.getObjectByName('Red')
    if(tail)tail.material=tail.material.clone()
    scene.add(copy);list.push(copy)
   }
   const o=list[i],d=car.distance
   const {pos,forward}=track.sample(d,car.offset)
   const slope=(trafficLane(track,car,d+1)-trafficLane(track,car,d-1))*.5
   const yaw=Math.atan2(forward.x,forward.z)+(car.contact?car.spin:-Math.atan(slope))
   const pitch=-Math.asin(forward.y)
   o.visible=true
   o.position.copy(pos);o.position.y+=.022
   if(beams)o.getObjectByName('Headlight spill').visible=!car.contact
   const tail=o.getObjectByName('Red')
   if(tail){
    const {emission}=rearPower(car,night,inTunnel?.(d),output)
    tail.material.color.setHex(0xff0308).multiplyScalar(emission)
   }
   o.position.y+=car.height||0
   o.rotation.set(pitch,yaw,car.roll||0,'YXZ')
   o.getObjectByName('Paint').material.color.setHex(paints[car.paint]).multiplyScalar(car.wreck?.12:1)
   for(const wheel of o.children)if(wheel.name==='Steering knuckle'||wheel.name==='Rear carrier'){
    wheel.rotation.x=-car.travel/wheel.position.y
   }
   const contact=o.contact??=shadow(scene,o,models[car.model])
   contact.visible=true;contact.position.copy(pos);contact.position.y+=.026
   contact.rotation.set(pitch-Math.PI/2,yaw,0,'YXZ')
  }
  pool.forEach((list,m)=>{
   for(let i=used[m];i<list.length;i++){
    list[i].visible=false
    if(list[i].contact)list[i].contact.visible=false
   }
  })
 }
}
