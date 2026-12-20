import {test} from 'node:test'
import assert from 'node:assert/strict'
import {screenTilt,steeringAxis,drivingPad} from '../src/mobileControls.js'
import {raceSignal} from '../src/raceSignals.js'
import {Race} from '../src/race.js'
import {createTrack} from '../src/tracks.js'

const dt=1/60
const car={speed:38,boost:.5}
test('screen-relative steering reverses axes for the opposite landscape orientation',()=>{
 for(const angle of [90,270,-90]){
  const sign=angle===90?1:-1
  assert.ok(Math.abs(screenTilt(sign*23,51,angle)-23)<1e-8)
  assert.ok(Math.abs(screenTilt(-sign*23,51,angle)+23)<1e-8)
 }
 assert.equal(screenTilt(null,0,0),null)
 assert.equal(screenTilt(NaN,0,90),null)
 assert.ok(Math.abs(screenTilt(0,19,0)-19)<1e-8)
 assert.equal(steeringAxis(2,1),0)
 assert.ok(steeringAxis(13,2)>steeringAxis(13,1))
 assert.ok(steeringAxis(13,1)>steeringAxis(13,0))
 assert.equal(steeringAxis(-14,1),-steeringAxis(14,1))
 assert.equal(steeringAxis(60,0),1)
})

test('multiple pointers, sliding between arrows and cancellation release independent controls',()=>{
 const pad=drivingPad(),read=()=>pad.sample(dt,car,0,false)
 assert.equal(read().gas,false)
 pad.press(1,'gas')
 pad.press(2,'left')
 pad.press(3,'left')
 pad.release(2)
 assert.equal(read().steer,-1)
 pad.press(3,'right')
 assert.equal(read().steer,1)
 assert.equal(read().gas,true)
 pad.press(4,'brake')
 pad.release(4)
 assert.equal(read().drift,true)
 pad.clear()
 assert.deepEqual(read(),{brake:false,drift:false,gas:false,steer:0,nitro:false})
})

test('a quick tap between frames drifts, straightening ends it, and a long hold brakes',()=>{
 const pad=drivingPad(),read=(axis=.68)=>pad.sample(dt,car,axis,true)
 assert.equal(read().gas,true)
 pad.press(1,'brake')
 pad.release(1)
 assert.equal(read().drift,true)
 for(let i=0;i<14;i++)read(0)
 assert.equal(read(0).drift,false)
 pad.press(2,'brake')
 for(let i=0;i<20;i++)read()
 assert.deepEqual(read(),{steer:.68,brake:true,gas:false,drift:false,nitro:false})
 pad.release(2)
 assert.equal(read().gas,true)
})

test('nitro toggles with a tap, releases on brake and does not restart after depletion',()=>{
 const pad=drivingPad(),read=(v=car)=>pad.sample(dt,v,0,true)
 const tap=()=>{pad.press(1,'boost');pad.release(1)}
 tap();assert.equal(read().nitro,true)
 tap();assert.equal(read().nitro,false)
 tap();assert.equal(read({...car,boost:0}).nitro,false)
 assert.equal(read().nitro,false)
 tap();pad.press(2,'brake')
 assert.equal(read().nitro,false)
 pad.release(2)
 tap();assert.equal(read({...car,wreck:{}}).nitro,false)
})

test('auto throttle, manual touch and keyboard countdown prompts stay distinct',()=>{
 const race=new Race(createTrack(2))
 for(const autoGas of [0,1])assert.doesNotMatch(raceSignal(race,'count',0,{autoGas}).title,/W|↑/)
 assert.match(raceSignal(race,'count').title,/W/)
})
