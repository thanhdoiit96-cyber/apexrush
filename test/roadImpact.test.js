import {courseCount} from '../src/career.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createTrack} from '../src/tracks.js'
import {Race} from '../src/race.js'

const tracks=Array.from({length:courseCount},(_,i)=>createTrack(i))
const dt=1/120
function solo(t){
 const r=new Race(t)
 r.cars.length=1
 return r
}
test('road work, wet patches and breakaway panels stay clear of jumps and tunnels',()=>{
 for(const t of tracks){
  assert.ok(t.rails.length>=6)
  if([0,2,6,7].includes(t.id))assert.equal(t.tunnels.length,1)
  for(const [start,end] of t.tunnels){
   assert.ok([...t.forks,...t.ramps,...t.fords,...t.rails].every(r=>r.end<start||r.start>end))
  }
  assert.equal(t.props.length,t.rails.filter(r=>!r.landing).length*2)
  assert.equal(t.rails.filter(r=>r.landing).length,t.ramps.length)
  for(const p of [...t.props,...t.puddles]){
   assert.ok(t.tunnels.every(([start,end])=>p.d<start-30||p.d>end+30))
   assert.ok(t.forks.every(f=>p.d<f.start-30||p.d>f.end+18))
   assert.ok(t.ramps.every(r=>p.d<r.start-35||p.d>r.end+120))
  }
  assert.equal(t.puddles.length>0,[0,7].includes(t.id))
  for(const p of t.puddles){
   assert.ok(t.waterAt(p.d,p.x)>.6)
   assert.equal(t.waterAt(p.d,0),0)
   assert.equal(t.waterAt(p.d,p.x+p.rx+.2),0)
   assert.equal(t.waterAt(p.d+t.length,p.x),t.waterAt(p.d,p.x))
  }
 }
})
test('a barrier transfers more momentum than a sign and neither can be hit twice',()=>{
 const t=tracks[1]
 function hit(index,height=0){
  const r=solo(t),c=r.cars[0],prop=r.props[index]
  Object.assign(c,{speed:53,offset:prop.offset-.22,distance:prop.d-1,height})
  r.step(dt,{gas:true})
  return {r,c,prop}
 }
 const sign=hit(0),barrier=hit(1)
 assert.ok(sign.prop.hit&&barrier.prop.hit)
 assert.ok(barrier.c.speed<sign.c.speed&&barrier.c.lateral<0)
 assert.equal(barrier.c.collision.kind,'barrier')
 assert.equal(hit(1,2.6).prop.hit,null)
 assert.equal(solo(t).props[1].hit,null)
 const first=barrier.prop.hit
 barrier.r.step(.018,{gas:true})
 assert.equal(barrier.prop.hit,first)
})
test('high-energy and airborne departures leave the road and recover without lap credit',()=>{
 for(const t of tracks)for(const vault of [false,true]){
  const r=solo(t),c=r.cars[0],section=r.rails[0]
  const {start,side}=section,gate=t.checkpoints.filter(d=>d<start).at(-1)
  Object.assign(c,{gate,checkpoint:t.checkpoints.indexOf(gate),distance:start+3,
    offset:side*(t.width*.5-1),speed:70,lateral:side*(vault?8:18),steer:side,
    jump:vault,height:vault?1.9:0,vertical:vault?3:0,score:70})
  r.step(dt,{gas:true,steer:side})
  assert.ok(c.wreck?.exit)
  assert.equal(!!section.hit,!vault)
  r.step(.45)
  assert.ok(Math.abs(c.offset)>t.width*.5&&c.height>.2)
  assert.ok(Math.abs(c.wreckRoll)>.5)
  r.step(1.97)
  assert.ok(!c.wreck&&c.recovery>0)
  assert.deepEqual([c.gate,c.lap,c.score,c.wreckCount],[gate,1,70,1])
  assert.ok(c.distance>=gate&&c.distance<gate+1)
 }
})
test('a driver can clear the guardrail by steering out during takeoff',()=>{
 const t=tracks[1],r=solo(t),c=r.cars[0],ramp=t.ramps[0]
 Object.assign(c,{speed:75,distance:ramp.start-.5,offset:ramp.offset})
 while(!c.wreck&&r.time<1.5){
  r.step(dt,{gas:true,steer:c.distance>ramp.start+5?Math.sign(ramp.offset):0})
 }
 assert.ok(c.wreck?.exit.height>1.08)
 assert.equal(r.rails.find(s=>s.start===ramp.end).hit,null)
})
test('partial puddle contact pulls towards the wet tyre and slows the car',()=>{
 const t=tracks[0],p=t.puddles[0]
 function run(x){
  const r=solo(t),c=r.cars[0]
  Object.assign(c,{speed:54,distance:p.d,offset:x})
  r.step(dt,{gas:true})
  return c
 }
 const dry=run(0),left=run(p.x+1.8),right=run(p.x-1.8)
 assert.ok(left.speed<dry.speed&&right.speed<dry.speed)
 assert.ok(left.lateral<dry.lateral&&right.lateral>dry.lateral)
})
test('glancing scrapes keep the guardrail intact',()=>{
 const t=tracks[0],r=solo(t),c=r.cars[0],panel=r.rails[0]
 Object.assign(c,{distance:panel.start+2,speed:74,offset:panel.side*(t.width/2-1),lateral:panel.side*4})
 r.step(dt,{gas:true})
 assert.ok(!c.wreck&&!panel.hit&&c.collision.kind==='rail')
})
