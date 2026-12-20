import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {raceDriver} from '../src/driver.js'
import {cars} from '../src/cars.js'
import {cockpit} from '../src/cockpit.js'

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
  if(!spec.suv){
   assert.equal(exterior.visible,false)
   assert.ok(labels.includes(spec.type==='Electric'?'D':'4'))
   assert.ok(root.getObjectByName('Competition cockpit').visible)
  }
  pose(driver,false)
  drive(camera,driver,false,5,0,.016)
  assert.ok(exterior.visible&&!hidden.visible)
  assert.ok(!root.getObjectByName('Competition cockpit')?.visible)
  assert.ok(root.getObjectByName('Race helmet').visible)
 }
})
