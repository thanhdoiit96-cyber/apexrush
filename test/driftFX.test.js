import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,PerspectiveCamera,Scene,Vector3} from 'three'
import {Race} from '../src/race.js'
import {createTrack} from '../src/tracks.js'
import {createFX} from '../src/fx.js'

test('rain spray follows the loaded tyre path between slow frames and stops at lift-off',()=>{
 const track=createTrack(0),race=new Race(track),scene=new Scene()
 race.cars.length=1
 const car=race.cars[0],camera=new PerspectiveCamera()
 const fx=createFX(scene,track,2)
 const contactPatches=[-1,1].flatMap(side=>[true,false].map(front=>{
  const hub=new Object3D()
  hub.position.set(side*.8,.32,front?-1.2:1.2)
  return {hub,side,front}
 }))
 const model={contactPatches,outlets:[]}
 const fog=scene.getObjectByName('Turbulent wakes').geometry
 const step=()=>{
  car.distance+=5;race.time+=.1
  fx.update(.1,race.time,race,camera,[model])
 }
 Object.assign(car,{distance:150,offset:0,speed:50,wheelLoad:[0,0,4000,0]})
 step()
 step()
 const points=fog.attributes.position,centres=[]
 for(let i=0;i<fog.drawRange.count/6;i++){
  const centre=new Vector3().fromBufferAttribute(points,4*i)
    .lerp(new Vector3().fromBufferAttribute(points,4*i+2),.5)
  assert.ok(centre.x<0)
  centres.push(centre.z)
 }
 assert.ok(centres.length>8&&Math.max(...centres)-Math.min(...centres)>2)
 car.jump=true
 for(let i=0;i<6;i++)step()
 assert.equal(fog.drawRange.count,0)
})

test('drift emits smoke and distinct, steering-aware tracks at all four contact patches',()=>{
 const track=createTrack(4),race=new Race(track),scene=new Scene()
 const camera=new PerspectiveCamera(55,1.7,.08,2000)
 const fx=createFX(scene,track,2)
 race.cars.length=1
 const p=race.cars[0]
 Object.assign(p,{distance:45,speed:48,offset:0,yaw:.31,drift:true,slip:.87,frontSlip:.15})
 const contactPatches=[-1,1].flatMap(side=>[true,false].map(front=>{
  const hub=new Object3D()
  hub.position.set(side*(front?.69:.77),.3,front?-1.26:1.1)
  hub.rotation.y=front?.27:0
  return {hub,side,front}
 }))
 const model={contactPatches,outlets:[]}
 function step(d){
  p.distance=d
  race.time+=.05
  fx.update(.05,race.time,race,camera,[model])
 }
 step(45)
 const smoke=scene.getObjectByName('Turbulent wakes').geometry
 assert.ok(smoke.drawRange.count>=4*6)
 step(47)
 const marks=scene.getObjectByName('Tyre grooves').geometry
 assert.equal(marks.drawRange.count,4*6)
 const vertex=i=>new Vector3().fromBufferAttribute(marks.attributes.position,i)
 const centres=Array.from({length:4},(_,i)=>vertex(i*4).lerp(vertex(i*4+1),.5))
 const {pos,forward,right}=track.sample(45,0)
 const dir=forward.clone().multiplyScalar(Math.cos(p.yaw)).addScaledVector(right,Math.sin(p.yaw))
 const axle=right.clone().multiplyScalar(Math.cos(p.yaw)).addScaledVector(forward,-Math.sin(p.yaw))
 for(const {hub,front} of contactPatches){
  const expected=pos.clone().addScaledVector(dir,-hub.position.z).addScaledVector(axle,hub.position.x)
  expected.y+=.036
  const i=centres.findIndex(c=>c.distanceTo(expected)<.001)
  assert.ok(i>=0)
  const tilt=vertex(i*4).sub(vertex(i*4+1)).normalize().dot(dir)
  assert.ok(Math.abs(tilt-(front?Math.sin(.27):0))<.001)
 }
 p.jump=true
 step(49)
 p.jump=false
 step(51)
 assert.equal(marks.drawRange.count,24,'no marks across a jump')
 step(53)
 assert.equal(marks.drawRange.count,48)
})
