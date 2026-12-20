import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,PerspectiveCamera,Scene,Vector3} from 'three'
import {Race} from '../src/race.js'
import {createTrack} from '../src/tracks.js'
import {createFX} from '../src/fx.js'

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
