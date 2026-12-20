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

test('both bumpers stay inside intact rails during sideways driving, spin and recovery',()=>{
 const t=tracks[2]
 for(const side of [-1,1])for(const yaw of [-.78,.78]){
  const r=new Race(t,{length:5.24,width:2.12})
  r.cars.length=1
  const c=r.cars[0]
  Object.assign(c,{distance:118,speed:43,offset:side*(t.width/2-1.1),yaw})
  const verify=()=>{
   const angle=c.yaw-c.spin
   for(const x of [-1.06,1.06])for(const z of [-2.62,2.62]){
    assert.ok(Math.abs(c.offset+x*Math.cos(angle)+z*Math.sin(angle))<t.width*.5)
   }
  }
  r.step(dt,{gas:true})
  verify()
  assert.ok(!c.wreck&&side*c.offset>t.width/2-3)
  r.wreckCar(c,side,.92)
  for(let frame=0;frame<300;frame++){r.step(dt);verify()}
  assert.ok(!c.wreck&&c.recovery>0)
 }
})

test('a shove cannot move a car through a wall between physics steps',()=>{
 const t=tracks[2],r=new Race(t,{length:5.1,width:2.14})
 r.cars.length=2
 const [outer,inner]=r.cars
 Object.assign(outer,{distance:132,offset:t.width/2-1.19,speed:36})
 Object.assign(inner,{distance:132,offset:outer.offset-1.1,speed:36})
 r.step(dt)
 assert.ok(outer.offset+1.07<t.width/2)
 assert.ok(outer.lateral>0)
})

test('inside the fork the barrier follows the branch slope at the rear bumper',()=>{
 const t=tracks[2],r=solo(t),c=r.cars[0],f=t.forks[0]
 const d=f.entry+12
 for(const side of [-1,1]){
  Object.assign(c,{fork:f,branch:true,distance:d,offset:f.offset(d)+side*f.width/2,yaw:-side*.52})
  r.contain(c,d)
  for(const z of [-2.3,2.3])for(const x of [-.99,.99]){
   const along=z*Math.cos(c.yaw)-x*Math.sin(c.yaw)
   const lateral=c.offset+x*Math.cos(c.yaw)+z*Math.sin(c.yaw)
   const center=f.offset(d+along/(1-t.curvature(d)*c.offset))
   assert.ok(Math.abs(lateral-center)<f.width*.5)
  }
 }
})
test('the outer rear corner stays inside the curved divider at low and high mesh detail',()=>{
 const track=tracks[4],f=track.forks[1],d=f.entry+25
 const r=new Race(track,{length:5.22,width:2.44}),c=r.cars[0]
 Object.assign(c,{fork:f,branch:true,offset:f.offset(d)-f.width/2+1.2,yaw:.21,spin:Math.PI})
 r.contain(c,d)
 const {pos,forward,right}=track.sample(d,c.offset)
 const a=c.yaw-c.spin
 const corner=pos.addScaledVector(right,1.22*Math.cos(a)-2.61*Math.sin(a))
  .addScaledVector(forward,-2.61*Math.cos(a)-1.22*Math.sin(a))
 for(const spacing of [2.75,1.85]){
  const step=track.length/Math.ceil(track.length/spacing)
  const divider=s=>track.sample(s,f.offset(s)-f.width*.5).pos
  let checked=false
  for(let s=Math.floor(d/step)*step;s<d+10;s+=step){
   const start=divider(s),v=divider(s+step).sub(start),delta=corner.clone().sub(start)
   const u=delta.dot(v)/v.lengthSq()
   if(u<0||u>1)continue
   checked=true
   assert.ok(v.x*delta.z-v.z*delta.x>0)
  }
  assert.ok(checked)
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
  assert.equal(section.hit,null)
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
