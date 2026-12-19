import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {cars} from '../src/cars.js'
import {exhaustJets} from '../src/nitro.js'
import {Race} from '../src/race.js'
import {createTrack} from '../src/tracks.js'

const dt=1/120,track=createTrack(4)
function solo(stats){
 const race=new Race(track,stats)
 race.cars.length=1
 return race
}

test('all combustion cars progress through the ratios, EVs have a single reduction',()=>{
 for(const stats of cars){
  const r=solo(stats),p=r.cars[0],electric=stats.type==='Electric'
  const gears=new Set([1])
  let firstShift
  for(let i=0;i<1080;i++){
   r.step(dt,{gas:true})
   gears.add(p.gear)
   if(p.gear===2)firstShift??=p.speed*3.6
   assert.ok(p.rpm>=0&&p.rpm<=8500)
  }
  assert.deepEqual([...gears],electric?[1]:stats.key==='zproto'?[1,2,3,4,5,6]:['turbo992','m4g82','revuelto','c8','supra'].includes(stats.key)?[1,2,3,4,5,6,7,8]:[1,2,3,4,5,6,7],stats.name)
  if(!electric)assert.ok(firstShift>45&&firstShift<65)
 }
})

test('partial throttle shifts earlier and the clutch cuts drive during engagement',()=>{
 const first=gas=>{
  const r=solo(cars[0]),p=r.cars[0]
  for(let i=0;i<600&&p.gear===1;i++)r.step(dt,{gas})
  assert.equal(p.gear,2)
  const v=p.speed,rpm=p.rpm
  r.step(.08,{gas})
  assert.ok(p.clutch<.5)
  r.step(.1,{gas})
  assert.ok(p.clutch>.99&&p.rpm<rpm)
  return v
 }
 assert.ok(first(.48)<first(1))
})

test('exhaust pulses with engine load, tapers to transparency and shuts off on wreck',()=>{
 const {outlets,update}=exhaustJets(new T.Group(),[[0,0,0]],'#00cfff',false)
 const [jet]=outlets,cmd={nitro:true,throttle:1,rpm:6800,speed:40}
 update(.2,cmd)
 const full=jet.scale.z
 update(.02,cmd)
 assert.notEqual(jet.scale.z,full)
 update(.2,{...cmd,throttle:0})
 assert.ok(jet.scale.z<full*.6)
 const color=jet.geometry.getAttribute('color')
 assert.ok(color.getW(0)>0&&color.getW(color.count-1)===0)
 assert.ok(color.getX(color.count-1)>color.getX(0))
 update(dt,{...cmd,wreck:{}})
 assert.equal(jet.visible,false)
})
