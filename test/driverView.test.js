import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {raceDriver} from '../src/driver.js'
import {cars} from '../src/cars.js'
import {cockpit} from '../src/cockpit.js'
import {driverOptics} from '../src/driverOptics.js'

test('each racing cockpit follows the seat, turns with the car and restores exterior visibility',t=>{
 const labels=[],ctx={fillText(value){labels.push(String(value))},
  fillRect(){},drawImage(){},translate(){},rotate(){},save(){},restore(){},beginPath(){},stroke(){},arc(){}}
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 t.after(()=>{delete globalThis.document})
 for(const spec of cars){
  labels.length=0
  const root=new Group(),shell=new Group(),exterior=new Group(),hidden=new Group()
  shell.name='Sprung chassis'
  root.add(shell)
  hidden.visible=false
  shell.add(exterior,hidden)
  if(spec.suv){
   const cell=new Group()
   cell.name='Passenger cell'
   shell.add(cell)
  }
  const pose=raceDriver(root,spec),drive=cockpit(root,{},spec)
  const driver={steer:.7,tireAngle:.09,yaw:.1,gear:4,boost:.63,brakePressure:.25,speed:50,throttle:.8,rpm:5800}
  const camera=new PerspectiveCamera(69,16/9,.08,2600)
  root.position.set(-220,27,93)
  shell.rotation.set(.09,-.6,.048)
  pose(driver,true)
  drive(camera,driver,true,4,.001,.016)
  const seat=root.getObjectByName('Race driver')
  assert.ok(camera.position.distanceTo(seat.getWorldPosition(new Vector3()))<.18,spec.name)
  assert.ok(camera.getWorldDirection(new Vector3()).dot(shell.getWorldDirection(new Vector3()))<-.9)
  assert.ok(labels.includes('180'))
  assert.equal(root.getObjectByName('Windshield').visible,true)
  assert.equal(root.getObjectByName('Water beads'),undefined)
  if(!spec.suv){
   assert.equal(exterior.visible,false)
   assert.ok(labels.includes(spec.type==='Electric'?'D':'4'))
   assert.ok(root.getObjectByName('Competition cockpit').visible)
  }
  pose(driver,false)
  drive(camera,driver,false,5,0,.016)
  assert.ok(exterior.visible&&!hidden.visible)
  assert.equal(root.getObjectByName('Windshield').visible,false)
  assert.ok(!root.getObjectByName('Competition cockpit')?.visible)
  assert.ok(root.getObjectByName('Race helmet').visible)
 }
})

test('eye rig follows lateral and longitudinal loads while looking through a slide',()=>{
 const pilot=new Group(),camera=new PerspectiveCamera(69,16/9,.08,2600)
 const drive=driverOptics(pilot,cars[1],10)
 const c={steer:0,yaw:0,lateral:0,speed:39,distance:0}
 drive(camera,c,true,2,0,.02)
 const initial=camera.position.clone()
 Object.assign(c,{steer:.35,yaw:.4,loadX:1.3,loadZ:-1.6,landing:.35})
 for(let i=0;i<35;i++)drive(camera,c,true,2+i/60,0,1/60)
 assert.ok(camera.position.x<initial.x-.02)
 assert.ok(camera.position.z<initial.z-.02)
 assert.ok(camera.position.y<initial.y)
 assert.ok(camera.getWorldDirection(new Vector3()).x<0)
 drive(camera,c,false,3,0,.016)
 assert.equal(pilot.getObjectByName('Windshield').visible,false)
})

test('glass water builds only in precipitation and a covered wiper completes its stroke and parks',()=>{
 for(const id of [0,2,7]){
  let tunnel=0
  const pilot=new Group(),camera=new PerspectiveCamera(69,16/9,.08,2600)
  const rig=driverOptics(pilot,cars[1],id,()=>tunnel)
  const c={steer:0,yaw:0,lateral:0,speed:39,distance:0}
  const wiper=pilot.getObjectByName('Windshield wiper'),water=pilot.getObjectByName('Water beads')
  rig(camera,c,true,0,0,1/60)
  const initial=water.count
  for(let i=1;i<=23;i++)rig(camera,c,true,i/60,0,1/60)
  assert.ok(wiper.rotation.z>1&&water.count<initial)
  tunnel=1
  const light=rig(camera,c,true,24/60,0,1/60)
  if(id===7)assert.ok(light<.7)
  for(let i=25;i<140;i++)rig(camera,c,true,i/60,0,1/60)
  assert.equal(wiper.rotation.z,0)
  assert.ok(water.instanceMatrix.array.every(Number.isFinite))
 }
})
