import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {currentFinishes} from '../src/profile.js'
import {rearPower} from '../src/tailLights.js'
import {cars,createCar} from '../src/cars.js'
import {prepareCar} from '../src/fleet.js'
import {carReflections} from '../src/carReflections.js'
import {compactWheels} from '../src/wheelSurfaces.js'

async function asset(path){
 const bytes=await readFile(new URL('../public'+path,import.meta.url))
 return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
}

test('Ultra Low shares rival wheel geometry without changing contact, steering or spin',async()=>{
 const wheel=compactWheels(),spec=cars[16]
 await prepareCar(spec,true,asset)
 const normal=createCar(16,{},true,0)
 const light=createCar(16,{},true,0,wheel)
 const state={speed:32,steer:.4,brake:true,slip:.1}
 for(const v of [normal,light])v.update(1/60,state)
 const shapes=new Set()
 assert.equal(light.contactPatches.length,4)
 for(const [i,{hub,front}] of light.contactPatches.entries()){
  const reference=normal.contactPatches[i].hub
  assert.ok(hub.position.equals(reference.position))
  assert.ok(hub.quaternion.equals(reference.quaternion))
  assert.equal(hub.children.length,1)
  const [spin]=hub.children
  assert.equal(spin.rotation.x,reference.children[0].rotation.x)
  assert.equal(spin.children.length,1)
  const [mesh]=spin.children,[width,radius]=spec.tires[front?0:1]
  assert.deepEqual(mesh.scale.toArray(),[radius,width,radius])
  shapes.add(mesh.geometry)
 }
 assert.equal(shapes.size,1)
 assert.equal(normal.root.getObjectByName('Compact wheel'),undefined)
})

test('slot 17 transfers paint and lines up the GT3 centre exhaust and rear lamps at both detail levels',async()=>{
 const spec=cars[16]
 assert.equal(spec.key,'gt3')
 const finish={color:'#ab4567'}
 assert.deepEqual(currentFinishes({turbo992:finish}),{gt3:finish})
 assert.deepEqual(currentFinishes({turbo992:finish,gt3:{kit:true}}),{gt3:{kit:true}})
 for(const low of [false,true]){
  await prepareCar(spec,low,asset)
  const {root,rear,outlets}=createCar(16,{},low)
  assert.equal(outlets.length,2)
  for(const {position:p} of outlets){
   assert.ok(Math.abs(p.x)<.08&&p.y>.23&&p.y<.32&&Math.abs(p.z-2.275)<.02)
  }
  assert.equal(root.getObjectByName('Tinted canopy').material.transparent,!low)
  root.position.set(10,1,0)
  rear.update({brake:true},true,0)
  assert.equal(root.getObjectByName('Tail LEDs').material.emissiveIntensity,rear.power.emission)
  for(const {position:p,side} of rear.lamps){
   assert.ok((p.x-10)*side>.53&&(p.x-10)*side<.8&&p.y>1.67&&p.y<1.85&&p.z>2&&p.z<2.28)
  }
 }
})

test('running lights respond to tunnel shade, braking and wrecks independently of nitro',()=>{
 for(const key of ['emission','glow','spill']){
  const day=rearPower({},false,0)[key],night=rearPower({},true,0)[key]
  const shade=rearPower({},false,.5)[key]
  assert.ok(day>0&&day<shade&&shade<night)
  assert.equal(night,rearPower({nitro:true},false,1)[key])
  assert.ok(rearPower({brake:true},true,0)[key]>night)
  assert.equal(rearPower({brake:true,wreck:{}},true,1)[key],0)
 }
})

test('all body styles support independent detailed and rival finishes',async()=>{
 for(const [i,spec] of cars.entries()){
  await Promise.all([prepareCar(spec,false,asset),prepareCar(spec,true,asset)])
  const options={finish:['pearl','matte','metallic'][i%3],livery:true,spoiler:true}
  const car=createCar(i,options,false,1),rival=createCar(i,options,true,1)
  const panel=car.root.getObjectByName('Coachwork'),paint=panel.material
  const glass=car.root.getObjectByName(spec.key?'Tinted canopy':'Smoked glass')
  assert.ok(glass.material.transparent&&!glass.castShadow,spec.name)
  assert.ok(paint.vertexColors&&panel.geometry.attributes.color.normalized,spec.name)
  assert.notEqual(paint,rival.root.getObjectByName('Coachwork').material)
  assert.equal(carReflections(null,null,car.root,0,1),null)
  let tires=0
  car.root.traverse(o=>{
   if(o.material?.name==='Tread'&&o.material.bumpMap)tires++
   if(!o.isMesh)return
   const {position,normal}=o.geometry.attributes
   assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite),spec.name)
  })
  assert.equal(tires,4,spec.name)
  const tail=car.root.getObjectByName('Tail LEDs').material
  const base=[paint.roughness,paint.clearcoat,paint.clearcoatRoughness,tail.emissiveIntensity]
  const version=paint.version
  const {position,normal}=panel.geometry.attributes
  const original=position.array.slice(),shading=normal.array.slice()
  car.update(.1,{damage:.5,brake:true,speed:65,hit:1})
  assert.ok(paint.roughness>base[0]&&tail.emissiveIntensity>base[3])
  car.update(.1,{damage:1,hit:1,speed:25,wreck:{age:.6}})
  assert.ok(paint.clearcoat>0&&paint.clearcoat<.001,spec.name)
  assert.equal(paint.version,version,spec.name+' should keep its shader during a wreck')
  car.update(0,{distance:0})
  assert.equal(paint.version,version)
  assert.deepEqual(position.array,original)
  assert.deepEqual(normal.array,shading)
  assert.equal(car.root.getObjectByName('Contact scrape'),undefined)
  assert.deepEqual([paint.roughness,paint.clearcoat,paint.clearcoatRoughness,tail.emissiveIntensity],base)
 }
})
