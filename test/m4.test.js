import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Box3,Vector3} from 'three'
import {prepareCar} from '../src/fleet.js'
import {cars,createCar} from '../src/cars.js'
import {m4} from '../src/m4.js'
import {profile} from '../src/profile.js'

const read=async path=>new Uint8Array(await readFile(new URL('../public'+path,import.meta.url))).buffer
test('M4 keeps both quarter panels when the original M graphics are disabled',async()=>{
 const index=cars.indexOf(m4)
 assert.equal(index,23)
 const saved=profile({car:22,career:{balance:250,owned:Array(23).fill(true)}})
 assert.equal(saved.car,22)
 assert.equal(saved.career.balance,250)
 assert.equal(saved.career.owned[index],false)
 assert.ok(profile({career:{owned:Array(24).fill(true)}}).career.owned[index])
 for(const low of [false,true]){
  const src=await prepareCar(m4,low,read)
  const triangles=src.children.reduce((n,m)=>n+m.geometry.index.count/3,0)
  if(low)assert.ok(triangles<60000)
  else assert.equal(triangles,206593)
  if(!low)for(const tire of src.children.filter(m=>m.userData.finish==='Rubber')){
   const part=tire.userData.part,i=Number(part.at(-2)),side=part.endsWith('L')?-1:1
   const c=new Box3().setFromObject(tire,true).getCenter(new Vector3())
   const hub=new Vector3(side*m4.tracks[i]/2,m4.tires[i][1],m4.axles[i]*m4.length/2)
   assert.ok(c.distanceTo(hub)<.001,part)
  }
  const maps=new Set(src.children.map(m=>m.userData.texture).filter(Boolean))
  assert.equal(maps.size,8)
  for(const file of maps)assert.ok((await read('/fleet/'+file)).byteLength>0)
  const graphic=createCar(index,{livery:true},low)
  const solid=createCar(index,{color:'#ea2727',livery:false},low)
  const stripe=graphic.root.getObjectByName('StripeM')
  const panels=solid.root.getObjectsByProperty('name','Coachwork')
  assert.equal(panels.length,2)
  assert.ok(panels.every(m=>m.material.color.getHexString()==='ea2727'))
  assert.ok(panels.some(m=>m.geometry.attributes.position.array.length===stripe.geometry.attributes.position.array.length))
  assert.equal(solid.outlets.length,4)
  assert.equal(solid.root.getObjectsByProperty('name','Exhaust bore').length,4)
  assert.equal(solid.root.getObjectsByProperty('name','Caliper').length,4)
  assert.equal(solid.root.getObjectsByProperty('name','Ventilated rotor').length,4)
 }
})
