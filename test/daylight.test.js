import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Scene,Vector3} from 'three/webgpu'
import {courseCount} from '../src/career.js'
import {daylight,airFields} from '../src/daylight.js'
import {lights} from '../src/sky.js'

test('every climate has a distinct lighting balance and mist decreases above the valley',()=>{
 const tones=new Set()
 for(let id=0;id<courseCount;id++){
  const air=daylight(id)
  tones.add(air.sky+':'+air.ground)
  for(const cover of [0,.4,1]){
   const sea=air.mist(0,cover)
   assert.equal(air.mist(-20,cover),sea)
   assert.ok(sea<2&&sea>air.mist(60,cover)&&air.mist(60,cover)>air.mist(180,cover))
  }
  assert.ok(air.direct>0&&air.fill>0&&air.environment>0)
  assert.ok(air.mist(0,1)>air.mist(0,0))
 }
 assert.equal(tones.size,courseCount)
 assert.ok(daylight(7).mist(0,.5)>daylight(6).mist(0,.5))
 assert.ok(daylight(7).dipped>daylight(6).dipped)
})

test('performance lights the road with a single beam and no auxiliary spill lights',()=>{
 const scene=new Scene()
 const rig=lights(scene,0,0,true)
 const car={group:new Group(),headlamp:new Vector3(.75,.12,-2)}
 const p={distance:0,offset:0,height:0,brakePressure:0}
 const draw=()=>rig(0,{position:new Vector3()},{pos:new Vector3(),right:new Vector3(1,0,0)},p,1,[car],[p])
 draw()
 const spots=scene.children.filter(o=>o.isSpotLight)
 assert.equal(spots.length,1)
 assert.equal(spots[0].position.x,0)
 assert.ok(spots[0].intensity>0)
 assert.equal(scene.children.filter(o=>o.isPointLight).length,1)
 assert.ok(!scene.children.some(o=>o.isLight&&o.castShadow))
 p.wreck={age:1}
 draw()
 assert.equal(spots[0].intensity,0)
 scene.environment.dispose()
 scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
})

test('a cloud-forest tunnel occludes directional light and keeps the local dipped beams',()=>{
 const scene=new Scene()
 const rig=lights(scene,7,2,true)
 const camera={position:new Vector3(1,2,3)}
 const point={pos:new Vector3(0,0,0),right:new Vector3(1,0,0)}
 const car={group:new Group(),headlamp:new Vector3(.75,.12,-2),length:4,outlets:[],
  rear:{power:{spill:0},backward:new Vector3(0,0,1),lamps:[-1,1].map(side=>({
   side,position:new Vector3(side,0,2),local:new Vector3(side,.2,2)}))}}
 const p={id:0,distance:0,offset:0,height:0,brakePressure:0}
 const draw=tunnel=>rig(10,camera,point,p,tunnel,[car],[p])
 const sun=scene.children.find(o=>o.isDirectionalLight)
 const lamps=scene.children.filter(o=>o.isSpotLight).slice(0,2)
 draw(0)
 const outside=sun.intensity,fog=scene.fog.density
 const atmosphere=airFields.get(scene)
 assert.ok(outside>0&&outside<=atmosphere.solar)
 assert.ok(lamps.every(o=>o.intensity>0&&o.intensity<500))
 draw(1)
 assert.ok(sun.intensity<outside*.02&&scene.fog.density<fog)
 assert.ok(lamps.every(o=>o.intensity>2000))
 assert.ok(lamps[0].position.x<0&&lamps[1].position.x>0)
 p.wreck={age:1,severity:.7,duration:3}
 draw(1)
 assert.ok(lamps.every(o=>o.intensity===0))
 scene.environment.dispose()
 scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
})
