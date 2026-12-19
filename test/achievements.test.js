import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Box3,Raycaster,Vector3,DoubleSide} from 'three'
import {readFile} from 'node:fs/promises'
import {prepareCar} from '../src/fleet.js'
import {cars} from '../src/cars.js'
import {career,purchase,settle} from '../src/career.js'
import {profile} from '../src/profile.js'
import {setLanguage} from '../src/i18n.js'
import {achievements,newAwards} from '../src/achievements.js'
import {raceDriver,openWindscreen} from '../src/driver.js'

test('medals survive old saves and only newly earned milestones are announced',()=>{
 const bank=career({balance:1e6}),start=achievements(bank)
 assert.equal(start.length,12)
 assert.equal(start.some(a=>a.earned),false)
 const player={finished:true,rank:1,finishTime:50,kills:1,totalDrift:4,totalAir:2}
 const race={finished:true,laps:1,cars:[player],track:{id:0}}
 settle(bank,race)
 const earned=achievements(bank)
 assert.deepEqual(newAwards(start,earned).map(a=>a.id),['flag','star'])
 settle(bank,race)
 assert.deepEqual(newAwards(earned,achievements(bank)),[])
 for(const car of [3,4,5])purchase(bank,car,'unlock')
 for(let i=0;i<3;i++)for(const key of ['grip','boost','engine'])purchase(bank,1,key)
 assert.deepEqual(newAwards(earned,achievements(bank)).map(a=>a.id),['tool','garage','motor'])
 assert.deepEqual(achievements(profile({career:bank}).career),achievements(bank))
 bank.stamps.fill(15)
 bank.races=25
 assert.ok(achievements(bank).every(a=>a.earned))
 try{
  setLanguage('en')
  assert.ok(achievements(bank).every((a,i)=>a.title!==start[i].title&&a.description!==start[i].description))
 }finally{setLanguage('vi')}
})
test('track goals are counted once per circuit, parts on different cars do not stack',()=>{
 const bank=career({stamps:[15,2,2,4],upgrades:[{},{engine:3,grip:3},{boost:3}]})
 const value=id=>achievements(bank).find(a=>a.id===id).value
 assert.equal(value('motor'),6)
 assert.equal(value('drift'),3)
 assert.equal(value('crown'),7)
 assert.equal(value('track'),4)
})

test('the two shallow racing canopies allow a clear view of the driver on the grid',async()=>{
 for(const car of cars.filter(c=>['endurance','wedge'].includes(c.key))){
  const model=await prepareCar(car,false,async url=>new Uint8Array(await readFile('public'+url)).buffer)
  const body=model.clone()
  body.name='Sprung chassis'
  body.traverse(m=>{
   if(!m.isMesh)return
   m.geometry=m.geometry.clone()
   m.material=m.material.clone()
   m.material.side=DoubleSide
   m.name={Paint:'Coachwork',Glass:'Tinted canopy',Lining:'Duct lining'}[m.userData.finish]??m.name
  })
  if(car.key==='wedge')openWindscreen(body)
  raceDriver(body,car)
  body.updateMatrixWorld()
  const head=body.getObjectByName('Race driver')
  for(const u of [0,.5,1]){
   const eye=new Vector3(-.61-.41*u,car.roof-.06,-2.23-.52*u)
   const ray=new Raycaster(eye,head.position.clone().sub(eye).normalize())
   const solid=ray.intersectObject(body,true).find(h=>h.object.userData.finish!=='Glass')
   assert.ok(solid.object===head.getObjectByName('Race helmet')||solid.object.parent.name==='Race helmet',car.key+' '+solid.object.name)
  }
 }
})
test('drivers follow all player chassis, fit below the roof and keep the cockpit clear',()=>{
 for(const car of cars){
  const root=new Group(),body=new Group()
  body.name='Sprung chassis'
  root.add(body)
  if(car.suv){
   const cabin=new Group(),wheel=new Group()
   cabin.name='Passenger cell'
   if(car.key==='vf9')cabin.position.y=.127
   body.add(cabin)
   wheel.name='Steering wheel'
   wheel.position.set(-.405,.949,-.443)
   wheel.rotation.z=.58
   cabin.add(wheel)
  }
  const pose=raceDriver(root,car)
  const helmet=root.getObjectByName('Race helmet')
  assert.ok(new Box3().setFromObject(helmet).max.y<car.roof,car.key)
  pose({tireAngle:.1,steer:.4},true)
  assert.equal(helmet.visible,false)
  assert.equal(root.getObjectByName('Driver grip').rotation.z,car.suv?.58:-.75)
  pose({tireAngle:-.13,steer:-1})
  assert.ok(helmet.visible&&helmet.rotation.y>0)
  root.updateMatrixWorld()
  root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
 }
})
