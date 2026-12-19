import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Box3,Vector3} from 'three'
import {prepareCar} from '../src/fleet.js'
import {cars,createCar} from '../src/cars.js'
import {collectCars} from '../src/collectCars.js'
import {profile} from '../src/profile.js'

const asset=async path=>new Uint8Array(await readFile(new URL('../public'+path,import.meta.url))).buffer
const triangles=scene=>scene.children.reduce((n,m)=>n+m.geometry.index.count/3,0)

test('Collect Cars appends five locked vehicles to 18-slot saves',()=>{
 const before=profile({car:17,career:{balance:218,owned:{17:true},upgrades:{17:{grip:2}}}})
 before.career.upgrades.length=before.career.owned.length=18
 const saved=profile(before)
 assert.equal(saved.car,17)
 assert.equal(saved.career.upgrades[17].grip,2)
 assert.equal(saved.career.balance,218)
 assert.deepEqual(cars.slice(18,23),collectCars)
 assert.deepEqual(saved.career.owned.slice(18,23),[false,false,false,false,false])
})

test('full imports retain the original shell, axle centres and working lamps',async()=>{
 const minimum={endurance:247752,hypercar:196500,rally:127812,wedge:71240,streamliner:389520}
 for(const car of collectCars){
  const slot=cars.indexOf(car)
  const full=await prepareCar(car,false,asset),low=await prepareCar(car,true,asset)
  assert.ok(triangles(full)>=minimum[car.key],car.key)
  assert.ok(triangles(low)<triangles(full)*.4,car.key)
  for(const src of [full,low]){
   const model=createCar(slot,{color:'#18b76b'},src===low)
   const body=model.root.getObjectByName('Coachwork')
   assert.equal(body.material.color.getHexString(),'18b76b')
   const original=src.children.find(m=>m.userData.part==='Body'&&m.userData.finish==='Paint')
   assert.deepEqual(body.geometry.attributes.position.array,original.geometry.attributes.position.array)
   assert.equal(model.outlets.length,car.type==='Electric'?0:2)
   const lights=model.root.getObjectByName('Tail LEDs').material
   model.update(.016,{speed:28})
   const initial=lights.emissiveIntensity
   model.update(.016,{speed:28,brake:true,tireAngle:.26})
   assert.ok(lights.emissiveIntensity>initial)
   for(const side of ['L','R'])for(const axle of [0,1]){
    const tire=src.children.find(m=>m.userData.part==='Wheel'+axle+side&&m.userData.finish==='Rubber')
    const p=new Box3().setFromObject(tire,true).getCenter(new Vector3())
    const x=(side==='L'?-1:1)*car.tracks[axle]/2
    const target=new Vector3(x,car.tires[axle][1],car.axles[axle]*car.length/2)
    assert.ok(p.distanceTo(target)<.008,car.name+' tyre centre '+axle+side)
   }
  }
 }
})
