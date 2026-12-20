import test from 'node:test'
import assert from 'node:assert/strict'
import {createTrack} from '../src/tracks.js'
import {Race} from '../src/race.js'

const track=createTrack(0),starter={type:'Street Sports',speed:54,accel:53,handling:67}
test('normal rivals fit starter performance and change driving decisions with the gap',()=>{
 const [easy,normal,hard]=[0,1,2].map(level=>new Race(track,starter,2,level))
 assert.ok(normal.specs[5].top<normal.top*1.06)
 assert.ok(easy.specs[5].top<normal.specs[5].top&&normal.specs[5].top<hard.specs[5].top)
 const [p,bot]=normal.cars
 Object.assign(bot,{distance:300,speed:69})
 const decision=gap=>{
  p.distance=bot.distance-gap
  return normal.driveAI(bot,300,0,null,1/120)
 }
 assert.equal(decision(160).brake,true)
 assert.equal(decision(160).nitro,false)
 assert.equal(decision(-160).gas,true)
 assert.equal(bot.speed,69)
 assert.equal(bot.distance,300)
})

test('high-speed side hits wreck a rival once, light rubbing and low speed do not',()=>{
 function strike(speed,lateral,nitro=false){
  const race=new Race(track,starter)
  race.cars.length=2
  const [player,rival]=race.cars
  Object.assign(player,{distance:60,offset:0,speed,lateral})
  Object.assign(rival,{distance:60.4,offset:1.91,speed})
  race.step(1/120,{gas:true,steer:1,nitro})
  return race
 }
 for(const [speed,side,boost] of [[77,12,false],[70,10,true]]){
  const race=strike(speed,side,boost),[p,r]=race.cars
  assert.equal(r.wreck?.source,0)
  assert.ok(p.speed<speed&&p.lateral<0)
  race.step(.22)
  assert.equal(p.kills,1)
  assert.equal(r.wreckCount,1)
 }
 for(const [speed,side] of [[78,1],[40,11],[72,4]])assert.equal(strike(speed,side,true).cars[1].wreck,null)
})
