import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {Box3,Vector3} from 'three'
import {profile} from '../src/profile.js'
import {prices} from '../src/career.js'
import {cars,createCar} from '../src/cars.js'
import {prepareCar} from '../src/fleet.js'

const read=async path=>new Uint8Array(await readFile(new URL('../public'+path,import.meta.url))).buffer

test('model changes retain old unlocks, credits, selected car and paint',async()=>{
 const previous={car:17,finishes:{e30stock:{color:'#222ccc'},ferron:{color:'#008833'},m4g82:{wheels:2}},
  career:{balance:1600,owned:{10:true},upgrades:{10:{engine:3},17:{boost:2}}}}
 const saved=profile(previous)
 assert.equal(cars[saved.car].key,'revuelto')
 assert.equal(saved.career.balance,1600)
 assert.ok(saved.career.owned[10]&&saved.career.owned[17])
 assert.equal(saved.career.upgrades[10].engine,3)
 assert.equal(saved.career.upgrades[17].boost,2)
 assert.equal(saved.finishes.revuelto.color,'#222ccc')
 assert.equal(saved.finishes.c8.color,'#008833')
 assert.equal(saved.finishes.m4g82.wheels,2)
 assert.deepEqual(profile(saved),saved)
 assert.equal(prices[17],0)
 assert.equal(prices[10],2800)
 const files=await readdir(new URL('../public/fleet/',import.meta.url))
 assert.ok(!files.some(f=>/^(e30|ferron)/.test(f)))
})
test('the second starter car retains its paint and upgrades after conversion',()=>{
 const saved=profile({car:1,finishes:{car1:{color:'#193dc2'}},career:{upgrades:{1:{grip:2}}}})
 assert.equal(cars[saved.car].key,'zproto')
 assert.equal(prices[1],0)
 assert.ok(saved.career.owned[1])
 assert.equal(saved.career.upgrades[1].grip,2)
 assert.equal(saved.finishes.zproto.color,'#193dc2')
 assert.ok(!('car1' in saved.finishes))
 assert.deepEqual(profile(saved),saved)
})
test('Valkyrie keeps the unlock, upgrades and personal finish of slot 05',()=>{
 const old=profile({car:4,career:{owned:{4:true},upgrades:{4:{engine:2}}},finishes:{car4:{color:'#8172ba'}}})
 assert.equal(cars[old.car].key,'valkyrie')
 assert.equal(prices[4],1400)
 assert.equal(profile().career.owned[4],false)
 assert.ok(old.career.owned[4])
 assert.equal(old.career.upgrades[4].engine,2)
 assert.equal(old.finishes.valkyrie.color,'#8172ba')
 assert.deepEqual(profile(old),old)
})
test('every garage slot has a local quick selection thumbnail',async()=>{
 for(const [i,spec] of cars.entries()){
  const file=await read('/garage/'+(spec.key??'car'+i)+'.webp')
  assert.equal(Buffer.from(file,8,4).toString(),'WEBP')
 }
})
for(const [index,key,faces] of [[1,'zproto',74660],[4,'valkyrie',257924],[10,'c8',127069],[17,'revuelto',406682]]){
 test(key+' keeps correct geometry, independent brakes, paint and lights',async()=>{
  const spec=cars[index]
  assert.equal(spec.key,key)
  for(const low of [false,true]){
   const scene=await prepareCar(spec,low,read)
   const count=scene.children.reduce((sum,m)=>sum+m.geometry.index.count/3,0)
   if(low)assert.ok(count<faces*.3)
   else assert.equal(count,faces)
   for(const m of scene.children){
    const {part,finish,texture}=m.userData
    if(texture)assert.ok((await read('/fleet/'+texture)).byteLength>0)
    if(finish!=='Rubber'||low)continue
    const c=new Box3().setFromObject(m,true).getCenter(new Vector3())
    const i=Number(part.at(-2)),side=part.endsWith('L')?-1:1
    const hub=new Vector3(side*spec.tracks[i]/2,spec.tires[i][1],spec.axles[i]*spec.length/2)
    assert.ok(c.distanceTo(hub)<.001,part)
   }
   const {root,outlets,update}=createCar(index,{color:'#2546ba'},low)
   assert.equal(root.getObjectByName('Coachwork').material.color.getHexString(),'2546ba')
   assert.equal(outlets.length,spec.ports.length)
   const brakes=root.getObjectsByProperty('name','Caliper')
   assert.equal(brakes.length,4)
   const lamp=root.getObjectByName('Tail LEDs').material
   update(.1,{speed:36})
   const base=lamp.emissiveIntensity
   update(.1,{speed:36,brake:true,tireAngle:.24})
   assert.ok(lamp.emissiveIntensity>base)
   for(const caliper of brakes){
    const hub=caliper.parent
    assert.ok(/knuckle|carrier/.test(hub.name))
    assert.ok(Math.abs(hub.getObjectByName('Forged rims').parent.rotation.x)>.001)
    assert.equal(caliper.rotation.x,0)
   }
  }
 })
}
