import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars.js'
import {createTrack} from '../src/tracks.js'
import {Race} from '../src/race.js'
import {drivetrain} from '../src/vehicleDynamics.js'
import {selectRivals} from '../src/opponents.js'

const track=createTrack(4)
test('all solo grids match five distinct models to the selected engine tier',()=>{
 for(const [index,car] of cars.entries())for(const engine of [0,1,2,3]){
  const tune={engine,grip:engine,boost:engine}
  const roster=selectRivals(cars,index,tune)
  assert.equal(roster.length,5)
  assert.equal(new Set([index,...roster]).size,6)
  const models=roster.map(i=>cars[i])
  for(const level of [0,1,2]){
   const r=new Race(track,{...car,index},1,level,tune,models)
   assert.deepEqual(r.specs[0],drivetrain(car,0,level,tune))
   for(const [j,model] of models.entries()){
    const rival=r.specs[j+1],original=drivetrain(model)
    assert.equal(rival.mass,original.mass)
    assert.equal(rival.electric,original.electric)
    assert.ok(Math.abs(rival.top/r.top-1)<.050001)
    assert.ok(Math.abs(rival.accel/r.accel-1)<.080001)
   }
  }
 }
 assert.notDeepEqual(selectRivals(cars,1),selectRivals(cars,1,{engine:3}))
})

test('difficulty adjusts passing reaction time without a velocity impulse',()=>{
 for(const [level,multiplier] of [1.15,1.20,1.25].entries()){
  const race=new Race(track,cars[1],1,level)
  race.cars.length=2
  const [p,bot]=race.cars
  Object.assign(p,{distance:312,speed:46,offset:0})
  Object.assign(bot,{distance:300,speed:54,offset:0})
  race.driveAI(bot,300,0,null,1/120)
  assert.ok(Math.abs(bot.passTimer*multiplier-.62)<1e-8)
  assert.equal(bot.speed,54)
  assert.equal(bot.distance,300)
 }
})

test('a neutral wheel leaves momentum to correct on straights and in bends',()=>{
 const offset=(bend,lateral,drift)=>{
  const race=new Race({...track,curvature:()=>bend})
  race.cars.length=1
  const p=race.cars[0]
  Object.assign(p,{speed:50,lateral,offset:0})
  for(let i=0;i<84;i++)race.step(1/120,{gas:true,drift})
  return p.offset
 }
 assert.ok(offset(0,6,false)>2.65)
 assert.ok(offset(.006,0,false)<-1.5)
 assert.ok(offset(.006,0,true)<-1.1)
})

test('a glancing ramp contact cannot launch a full jump with one wheel outside',()=>{
 const r=new Race(track),ramp=track.ramps[0],p=r.cars[0]
 const edge=ramp.offset+ramp.width/2
 p.offset=edge-.1
 r.jump(p,1/120,ramp.start-.1,ramp.start)
 assert.ok(!p.ramp)
 p.offset=edge-r.specs[0].track/2-.1
 r.jump(p,1/120,ramp.start-.1,ramp.start)
 assert.equal(p.ramp,ramp)
})
