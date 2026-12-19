import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {Box3,Vector3} from 'three'
import {profile} from '../src/profile.js'
import {prices} from '../src/career.js'
import {cars,createCar} from '../src/cars.js'
import {prepareCar} from '../src/fleet.js'

const read=async path=>new Uint8Array(await readFile(new URL('../public'+path,import.meta.url))).buffer

test('Senna retains existing ownership and upgrades in the first slot',()=>{
 const saved=profile({car:0,finishes:{car0:{color:'#114477'}},career:{owned:{0:true},upgrades:{0:{engine:2}}}})
 assert.equal(saved.finishes.senna.color,'#114477')
 assert.equal(saved.career.upgrades[0].engine,2)
 assert.ok(saved.career.owned[0])
 assert.equal(profile().career.owned[0],false)
 assert.equal(prices[0],185000)
 assert.deepEqual([0,1,3,4].map(i=>cars[i].key),['senna','zproto','supra','valkyrie'])
 assert.deepEqual(profile(saved),saved)
})

test('model changes retain old unlocks, credits, selected car and paint',async()=>{
 const previous={car:17,finishes:{e30stock:{color:'#222ccc'},ferron:{color:'#008833'},m4g82:{wheels:2}},
  career:{balance:1600,owned:{10:true,17:true},upgrades:{10:{engine:3},17:{boost:2}}}}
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
 assert.equal(prices[17],225000)
 assert.equal(prices[10],82000)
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
test('Supra preserves slot 04 purchases and customization without overwriting a newer finish',()=>{
 const raw={car:3,career:{owned:{3:true},upgrades:{3:{engine:1,boost:2}}},
  finishes:{car3:{color:'#9d1731',spoiler:true,livery:false}}}
 const saved=profile(raw)
 assert.equal(cars[saved.car].key,'supra')
 assert.equal(prices[3],36000)
 assert.equal(profile().career.owned[3],false)
 assert.ok(saved.career.owned[3])
 assert.deepEqual(saved.career.upgrades[3],{engine:1,grip:0,boost:2})
 assert.equal(saved.finishes.supra.color,'#9d1731')
 assert.equal(saved.finishes.supra.spoiler,true)
 assert.equal(saved.finishes.supra.livery,false)
 assert.ok(!('car3' in saved.finishes))
 raw.finishes.supra={color:'#123abc'}
 assert.equal(profile(raw).finishes.supra.color,'#123abc')
 assert.deepEqual(profile(saved),saved)
})
test('Supra decals and lip switch independently, with a detailed player cockpit',async()=>{
 const spec=cars[3]
 for(const low of [false,true]){
  const scene=await prepareCar(spec,low,read)
  assert.equal(scene.children.some(m=>m.userData.part==='Cockpit'),!low)
  const {root,outlets}=createCar(3,{livery:low,spoiler:!low},low)
  assert.equal(!!root.getObjectByName('StripeSupra'),low)
  assert.equal(root.getObjectByName('Aerofoil Carbon').parent.visible,!low)
  assert.equal(root.getObjectByName('Tinted canopy').material.opacity<1,!low)
  assert.equal(outlets.length,2)
  for(const {position:p} of outlets){
   assert.ok(Math.abs(Math.abs(p.x)-.5223)<.001&&Math.abs(p.y-.29425)<.001)
   assert.ok(Math.abs(p.z-2.101)<.001)
  }
 }
})
test('Valkyrie keeps the unlock, upgrades and personal finish of slot 05',()=>{
 const old=profile({car:4,career:{owned:{4:true},upgrades:{4:{engine:2}}},finishes:{car4:{color:'#8172ba'}}})
 assert.equal(cars[old.car].key,'valkyrie')
 assert.equal(prices[4],265000)
 assert.equal(profile().career.owned[4],false)
 assert.ok(old.career.owned[4])
 assert.equal(old.career.upgrades[4].engine,2)
 assert.equal(old.finishes.valkyrie.color,'#8172ba')
 assert.deepEqual(profile(old),old)
})
test('slots 01–07 retain their order, purchases, upgrades and latest paint',()=>{
 assert.deepEqual(cars.slice(0,7).map(c=>c.key),['senna','zproto','challenger','supra','valkyrie','gemera','roadster'])
 for(const [i,price] of [[2,0],[5,195000],[6,132000]]){
  const key=cars[i].key,old='car'+i
  assert.equal(prices[i],price)
  assert.equal(profile().career.owned[i],price===0)
  const raw={car:i,career:{owned:{[i]:true},upgrades:{[i]:{grip:2}}},finishes:{[old]:{color:'#b1253a'}}}
  const saved=profile(raw)
  assert.equal(saved.car,i)
  assert.equal(saved.career.owned[i],true)
  assert.equal(saved.career.upgrades[i].grip,2)
  assert.equal(saved.finishes[key].color,'#b1253a')
  assert.ok(!(old in saved.finishes))
  assert.deepEqual(profile(saved),saved)
  raw.finishes[key]={color:'#246abc'}
  assert.equal(profile(raw).finishes[key].color,'#246abc')
 }
})
test('Replacement cars inherit their legacy garage slots without overwriting newer paint',()=>{
 for(const [i,previous,key,price] of [[7,'car7','sto',148000],[8,'aurex','sian',210000],[9,'vortex','p1gtr',300000],[11,'kairo','gtr20',69000],[12,'zenith','luxa',22000],[13,'vf7','vf3',18000],[14,'vf8','modelx',52000]]){
  const raw={car:i,career:{owned:{[i]:true},upgrades:{[i]:{engine:3,boost:1}}},
   finishes:{[previous]:{color:'#bb1234',caliper:'#123456',wheels:2}}}
  const saved=profile(raw)
  assert.equal(cars[saved.car].key,key)
  assert.equal(prices[i],price)
  assert.equal(profile().career.owned[i],false)
  assert.ok(saved.career.owned[i])
  assert.deepEqual(saved.career.upgrades[i],{engine:3,grip:0,boost:1})
  assert.equal(saved.finishes[key].color,'#bb1234')
  assert.equal(saved.finishes[key].caliper,'#123456')
  assert.equal(saved.finishes[key].wheels,2)
  assert.ok(!(previous in saved.finishes))
  assert.deepEqual(profile(saved),saved)
  raw.finishes[key]={color:'#543210'}
  assert.equal(profile(raw).finishes[key].color,'#543210')
 }
})
test('STO inspection leaves the wing in place and the door decals switch independently',async()=>{
 for(const low of [false,true]){
  await prepareCar(cars[7],low,read)
  const {root}=createCar(7,{livery:true},low)
  const lid=root.getObjectByName('Inspection canopy')
  assert.equal(!!lid,!low)
  if(lid){
   assert.ok(lid.children.length>=2)
   lid.visible=false
   const wing=root.getObjectsByProperty('name','Carbon twill').find(m=>
    m.parent!==lid&&new Box3().setFromObject(m,true).max.y>1.16)
   assert.ok(wing)
  }
  assert.ok(root.getObjectByName('StripeSTO'))
  assert.ok(!createCar(7,{livery:false},low).root.getObjectByName('StripeSTO'))
 }
})
test('P1 GTR doors and wing animate independently and the GT-R keeps its options',async()=>{
 assert.deepEqual(cars.slice(9,12).map(s=>s.key),['p1gtr','c8','gtr20'])
 for(const low of [false,true]){
  await prepareCar(cars[9],low,read)
  await prepareCar(cars[11],low,read)
  const {root,openDoors,update}=createCar(9,{livery:true},low)
  assert.ok(root.getObjectByName('StripeBlack'))
  openDoors(1)
  for(const side of ['L','R']){
   const door=root.getObjectByName('Butterfly '+side)
   assert.ok(door.rotation.x<-.95)
   for(const mat of ['Paint','Glass','Aluminium'])assert.ok(door.getObjectByName('Door'+side+' '+mat))
  }
  const wing=root.getObjectByName('Rear aerofoil')
  update(.2,{speed:46,brake:true})
  assert.ok(wing.visible&&wing.rotation.x<-.1)
  openDoors(0)
  assert.ok(Math.abs(root.getObjectByName('Butterfly R').rotation.x)<1e-6)
  const stock=createCar(11,{spoiler:false,livery:false,kit:false},low)
  const custom=createCar(11,{spoiler:true,livery:true,kit:true},low)
  assert.equal(stock.outlets.length,4)
  assert.equal(custom.root.getObjectByName('Rear aerofoil').visible,true)
  assert.equal(stock.root.getObjectByName('Rear aerofoil').visible,false)
  assert.ok(custom.root.getObjectByName('StripeSilver')&&!stock.root.getObjectByName('StripeSilver'))
  assert.ok(custom.root.getObjectByName('Sprung chassis').children.length>stock.root.getObjectByName('Sprung chassis').children.length+1)
 }
})
test('every garage slot has a local quick selection thumbnail',async()=>{
 for(const [i,spec] of cars.entries()){
  const file=await read('/garage/'+(spec.key??'car'+i)+'.webp')
  assert.equal(Buffer.from(file,8,4).toString(),'WEBP')
 }
})
for(const [index,key,faces] of [[0,'senna',315961],[1,'zproto',74660],[2,'challenger',93690],[3,'supra',630432],[4,'valkyrie',257924],[5,'gemera',64098],[6,'roadster',608850],[7,'sto',248669],[8,'sian',233659],[9,'p1gtr',76628],[10,'c8',127069],[11,'gtr20',767347],[12,'luxa',709382],[13,'vf3',49212],[14,'modelx',388646],[15,'vf9',879384],[16,'gt3',235199],[17,'revuelto',406682]]){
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
