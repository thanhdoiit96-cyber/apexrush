import {courseCount} from '../src/career.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createTrack,wrap} from '../src/tracks.js'
import {vinfast} from '../src/vinfast.js'
import {Race} from '../src/race.js'
import {steerTo} from '../tools/simulated-driver.js'
import {approaching,createTraffic,gapTo,meetTraffic,moveTraffic,trafficLane} from '../src/traffic.js'

const circuits=Array.from({length:courseCount},(_,id)=>createTrack(id))

test('traffic is reproducible per match, stays off the grid and travels against race direction',()=>{
 for(const t of circuits){
  const fleet=createTraffic(t,'race'),reference=createTraffic(t,'race')
  assert.deepEqual(fleet,reference)
  assert.notDeepEqual(fleet,createTraffic(t,'next'))
  assert.ok(fleet.every(c=>c.distance>100&&c.distance<t.length-54))
  for(let time=1;time<=260;time++){
   const last=fleet.map(c=>c.distance)
   moveTraffic(t,fleet,time)
   for(const [i,car] of fleet.entries()){
    const advance=wrap(last[i]-car.distance,t.length)
    assert.ok(advance>15&&advance<27)
    assert.ok(Math.abs(car.offset)<t.width*.5-1)
    assert.ok(wrap(fleet[(i+1)%fleet.length].distance-car.distance,t.length)>40)
   }
  }
  moveTraffic(t,reference,260)
  assert.deepEqual(fleet,reference)
 }
})

test('online traffic agrees at the same match time after dropped frames',()=>{
 const players=[{id:1},{id:2}]
 const clients=players.map(({id})=>{
  const race=new Race(circuits[0])
  race.multiplayer(players,id)
  race.traffic=createTraffic(race.track,'room42')
  return race
 })
 clients[0].time=6
 clients[1].time=5.5
 clients[1].trafficOffset=.5
 for(const race of clients)race.step(1/120)
 assert.deepEqual(clients[0].traffic,clients[1].traffic)
 assert.equal(clients[0].cars.length,2)
})

test('both directions of lane change leave the launch ramps clear',()=>{
 for(const t of circuits)for(const ramp of t.ramps){
  for(const car of createTraffic(t,93)){
   for(let d=ramp.start-3;d<=ramp.end+3;d++){
    assert.ok(Math.abs(trafficLane(t,car,d)-ramp.offset)>ramp.width/2+1)
   }
  }
  const driver={speed:60,distance:ramp.end-60}
  const other={speed:20,distance:ramp.end+20,lane:ramp.offset}
  assert.equal(approaching(t,driver,other,1.2),-ramp.offset)
  assert.equal(approaching(t,driver,other,.8),null)
 }
})

test('a head-on impact across the lap line slows the driver once and keeps them on the road',()=>{
 const track=circuits[3],race=new Race(track,{},2)
 const driver=race.cars[0],other={distance:2,offset:4,speed:25}
 race.traffic=[other]
 Object.assign(driver,{distance:track.length-1,offset:4.1,speed:60,nitro:true})
 assert.equal(gapTo(driver,other,track.length),3)
 for(const state of [{height:2},{branch:true},{recovery:1},{wreck:{}},{finished:true}]){
  const protectedCar={...driver,...state}
  meetTraffic(race,protectedCar)
  assert.equal(protectedCar.damage,0)
 }
 meetTraffic(race,driver)
 assert.ok(driver.speed<60&&driver.damage>0&&!driver.nitro)
 assert.ok(driver.wreck&&driver.impactSpeed>80)
 assert.ok(Math.abs(driver.offset)<track.width/2-1)
 const damage=driver.damage
 driver.offset=4;driver.hit=0
 meetTraffic(race,driver)
 assert.equal(driver.damage,damage)
 driver.distance+=12
 meetTraffic(race,driver)
 assert.equal(driver.contact,null)
 assert.equal(driver.kills,0)
})

test('traffic does not prevent finishing or enter the standings on any circuit',()=>{
 for(const t of circuits){
  const race=new Race(t)
  race.traffic=createTraffic(t,'finish')
  while(!race.finished&&race.time<race.goal/19)race.step(1/30,{gas:true,steer:steerTo(t,race.cars[0],0)})
  assert.ok(race.finished,'circuit '+t.id)
  assert.deepEqual(race.cars.map(c=>c.rank).sort(),[1,2,3,4,5,6])
  assert.ok(race.cars.every(c=>Number.isFinite(c.distance)&&c.distance>.65*t.length))
  const distance=race.traffic[0].distance
  race.coast(.1)
  assert.notEqual(distance,race.traffic[0].distance)
 }
})

test('oncoming hits transfer momentum by mass and overlap without reapplying damage',()=>{
 function collision(offset,model){
  const r=new Race(circuits[0]),p=r.cars[0]
  const o={distance:4,offset:0,speed:22,model,start:4,lane:0,phase:0}
  Object.assign(p,{distance:0,speed:44,offset,nitro:true})
  r.traffic=[o]
  meetTraffic(r,p)
  assert.ok(!p.wreck&&!p.nitro&&p.damage>0)
  assert.equal(p.collision.kind,'traffic')
  assert.equal(approaching(r.track,p,o,1),null)
  const after=p.speed
  meetTraffic(r,p)
  assert.equal(p.speed,after)
  moveTraffic(r.track,r.traffic,.2,p)
  assert.ok(o.spin!==0&&o.offset*p.lateral<0)
  return p
 }
 const direct=collision(.2,0),heavy=collision(.2,2),graze=collision(1.83,0)
 assert.ok(heavy.speed<direct.speed&&direct.speed<graze.speed)
 assert.ok(graze.speed>35&&graze.damage<direct.damage)
})

test('two VF 3s only collide when their compact body footprints overlap',()=>{
 const spec=vinfast[0]
 const r=new Race(circuits[0],spec),p=r.cars[0]
 Object.assign(p,{distance:0,offset:0,speed:33})
 const o={distance:spec.length+.05,offset:0,speed:18,model:1}
 r.traffic=[o]
 meetTraffic(r,p)
 assert.equal(p.contact,null)
 o.distance=spec.length-.05
 o.offset=spec.width+.05
 meetTraffic(r,p)
 assert.equal(p.contact,null)
 o.offset=0
 meetTraffic(r,p)
 assert.equal(p.contact,o)
 assert.ok(p.speed<33)
})

test('severe traffic impacts spin both cars, then recover without takedown credit',()=>{
 const r=new Race(circuits[0]),p=r.cars[0]
 r.cars.length=1
 const o={start:4,lane:0,phase:0,model:1}
 r.traffic=[o]
 Object.assign(p,{distance:0,speed:65,offset:0})
 r.step(1/120,{gas:true})
 assert.ok(p.wreck&&o.wreck&&p.speed<30)
 r.step(.4)
 assert.ok(Math.abs(p.spin)>1&&p.spin*o.spin<0)
 r.step(2.1)
 assert.ok(!p.wreck&&p.recovery>0)
 assert.equal(p.wreckCount,1)
 assert.equal(p.kills,0)
 r.step(1)
 assert.ok(!o.wreck&&!o.contact)
})
