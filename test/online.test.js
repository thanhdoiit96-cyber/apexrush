import test from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {createTrack} from '../src/tracks.js'
import {snapshot,receive,followRemote} from '../src/liveRace.js'

const drivers=[1,2,3,4].map(id=>({id,name:'Driver '+id}))
function raceFor(id){
 const race=new Race(createTrack(0))
 race.multiplayer(drivers,id)
 return race
}

test('online grid agrees between clients, no bots, contact or drafting',()=>{
 const race=raceFor(2),other=raceFor(4)
 assert.equal(race.cars[0].player,2)
 assert.equal(new Set(race.cars.map(c=>c.offset)).size,4)
 for(const car of race.cars)assert.equal(car.offset,other.cars.find(c=>c.player===car.player).offset)
 const [me,rival]=race.cars
 me.distance=0
 Object.assign(rival,{distance:10,offset:me.offset,speed:45})
 me.speed=40
 race.step(1/120,{gas:true})
 assert.equal(me.draft,false)
 race.step(.5,{gas:true})
 assert.ok(me.distance>rival.distance)
 assert.equal(rival.distance,10)
 assert.equal(rival.speed,45)
 assert.equal(me.rank,1)
 race.respawn()
 assert.equal(me.player,2)
 assert.equal(me.name,'Driver 2')
})

test('opponents interpolate bursty steering, suspension and tyre slip on the sender timeline',()=>{
 const [me,car]=raceFor(1).cars
 const send=(seq,sent,at,distance,steer)=>receive(car,{
  ...snapshot({...me,distance,speed:52,steer,tireAngle:.4*steer,slip:Math.abs(steer),
   frontSlip:.1*steer,brakePressure:.35,drift:true},seq),sent
 },at)
 send(1,50100,100,12,-1)
 send(2,50200,284,17.2,1)
 send(3,50300,300,22.4,1)
 followRemote(car,.3,300)
 assert.ok(car.distance>12&&car.distance<17.2)
 assert.ok(car.steer>-1&&car.steer<1)
 assert.ok(Math.abs(car.tireAngle-car.steer*.4)<.0001)
 assert.ok(car.drift&&car.frontSlip>0&&car.brakePressure>.34)
 const old=car.distance
 followRemote(car,.033,333)
 assert.ok(car.distance>old)
 receive(car,{...snapshot(me,4),tireAngle:Infinity},400)
 assert.equal(car.sample.seq,3)
 for(let i=4;i<=24;i++)send(i,50000+100*i,100*i,6.8+i*5.2,.3)
 assert.ok(car.history.length<=6)
 send(25,52500,2500,4,0)
 assert.equal(car.history.length,1,'recovery drops stale samples')
 followRemote(car,.5,4100)
 assert.ok(!car.drift&&car.speed<.1)
})

test('remote rollover follows the short arc through the wrap at pi',()=>{
 const [me,rival]=raceFor(1).cars
 rival.roll=Math.PI-.1
 const state=snapshot({...me,wreckRoll:Math.PI+.1},1)
 assert.ok(Math.abs(state.roll)<Math.PI)
 receive(rival,state,0)
 followRemote(rival,.05,50)
 assert.ok(Math.abs(rival.roll)>3.1)
})
test('network updates are bounded, ordered and extrapolate only briefly',()=>{
 const [me,car]=raceFor(1).cars
 const packet=snapshot({...me,distance:50,speed:40,nitro:true},2)
 receive(car,{...packet,player:1,id:99,finished:true},0)
 receive(car,{...packet,distance:100,seq:1},10)
 receive(car,{...packet,offset:NaN,seq:3},11)
 receive(car,{...packet,distance:1e6,seq:4},12)
 followRemote(car,.1,100)
 assert.equal(car.distance,54)
 assert.equal(car.id,1)
 assert.equal(car.player,2)
 assert.equal(car.finished,false)
 assert.equal(car.nitro,true)
 followRemote(car,2,5000)
 assert.ok(car.distance<=61)
 assert.equal(car.nitro,false)
 receive(car,{...packet,seq:5,distance:63000},5100)
 followRemote(car,.1,5100)
 assert.equal(car.distance,63000)
})
