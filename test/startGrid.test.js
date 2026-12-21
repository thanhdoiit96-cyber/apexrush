import test from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars.js'
import {courseCount} from '../src/career.js'
import {Race} from '../src/race.js'
import {selectRivals} from '../src/opponents.js'
import {createTrack,wrap} from '../src/tracks.js'
import {startLine} from '../src/startGrid.js'
import {createTraffic,gapTo} from '../src/traffic.js'
import {snapshot,validSnapshot,receive} from '../src/liveRace.js'
import {gridScale} from '../src/framePacing.js'

test('all six slots are clear of traffic, bends, wet sections and obstacles on every circuit',()=>{
 for(let i=0;i<courseCount;i++){
  const t=createTrack(i)
  const rivals=selectRivals(cars,1,{engine:3}).map(id=>cars[id])
  const race=new Race(t,cars[1],2,1,{engine:3},rivals)
  const order=[...race.cars].sort((a,b)=>a.rank-b.rank)
  assert.equal(race.cars[0].id,0)
  for(const [index,c] of order.entries()){
   const prev=order[index-1]
   assert.ok(c.distance+3<startLine(t))
   if(prev){
    assert.ok(prev.distance-c.distance>=11&&prev.offset*c.offset<0)
    assert.ok(race.specs[prev.id].accel<=race.specs[c.id].accel)
   }
   const d=wrap(c.distance,t.length)
   assert.ok(Math.abs(t.curvature(d))<.005&&Math.abs(t.grade(d))<.02)
   assert.ok(Math.abs(c.offset)+1.3<t.width/2)
   assert.ok(!t.waterAt(d,c.offset)&&!t.railAt(d))
   assert.ok([...t.ramps,...t.forks,...t.fords].every(f=>d<f.start-3||d>f.end+3))
   for(const other of order.slice(0,index)){
    assert.ok(t.sample(d,c.offset).pos.distanceTo(t.sample(other.distance,other.offset).pos)>10)
   }
  }
  for(let seed=0;seed<10;seed++){
   for(const car of createTraffic(t,seed))for(const c of order)assert.ok(Math.abs(gapTo(c,car,t.length))>50)
  }
  const p=race.cars[0]
  race.respawn()
  assert.equal(p.distance,p.grid.distance)
  assert.equal(p.offset,p.grid.offset)
  race.cars.length=1
  while(p.distance<=startLine(t)&&race.time<6)race.step(1/120,{gas:true})
  assert.ok(p.distance>startLine(t))
  assert.equal(p.lap,1)
  assert.equal(p.bestLap,null)
  assert.equal(p.checkpoint,0)
  assert.equal(p.gate,Math.max(0,p.grid.distance))
 }
})

test('online grid uses stock acceleration then join order on every client, including packets before zero',()=>{
 const t=createTrack(0),players=[0,1,0,2].map((car,id)=>({id,car}))
 const views=players.map(p=>{
  const race=new Race(t,cars[p.car])
  race.multiplayer(players,p.id,cars)
  assert.equal(race.cars[0].player,p.id)
  return race
 })
 const order=[...players].sort((a,b)=>cars[a.car].accel-cars[b.car].accel)
 for(const race of views)for(const c of race.cars){
  assert.equal(c.player,order[c.rank-1].id)
  const driver=views[c.player].cars[0]
  assert.deepEqual(c.grid,driver.grid)
  const packet=snapshot(driver,1)
  assert.ok(validSnapshot(packet)&&!validSnapshot({...packet,runUp:101}))
  receive(c,packet,0)
  assert.equal(c.sample.distance,driver.distance)
 }
})

test('grid resolution honors the cap and ignores a single frame stall',()=>{
 assert.equal(gridScale(1,60,[80,15]),1)
 assert.equal(gridScale(1,30,[30,33]),1)
 assert.equal(gridScale(1,0,[45,48]),.76)
 assert.equal(gridScale(2,60,[46,48]),.84)
})
