import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars.js'
import {prices,career,carLocked,offer,purchase} from '../src/career.js'
import {profile,validProgress} from '../src/profile.js'
import {drivetrain,instruments,integrate} from '../src/vehicleDynamics.js'

test('all cars remain selectable, starters and new imports free, charge once per unlock',()=>{
 assert.equal(cars.length,24)
 assert.equal(prices.length,cars.length)
 for(const i of cars.keys()){
  const bank=career()
  const free=i<3||i>=16
  assert.equal(carLocked(bank,i),!free)
  if(free){assert.equal(offer(bank,i,'unlock'),null);continue}
  bank.balance=prices[i]-1
  assert.equal(purchase(bank,i,'unlock'),false)
  assert.equal(offer(bank,i,'engine'),null)
  bank.balance++
  const before=structuredClone(bank)
  assert.equal(purchase(bank,i,'unlock'),true)
  assert.equal(bank.balance,0)
  assert.equal(validProgress(before,bank),true)
  assert.equal(purchase(bank,i,'unlock'),false)
  assert.equal(carLocked(career(JSON.parse(JSON.stringify(bank))),i),false)
 }
})
test('older Vesper LM purchases, credits, lap times and upgrades survive',()=>{
 const p=profile({career:{balance:475,races:10,lm:true,upgrades:{7:{grip:2}}},best:{2:44.5}})
 assert.equal(p.career.balance,475)
 assert.equal(p.career.upgrades[7].grip,2)
 assert.equal(carLocked(p.career,7),false)
 assert.equal(p.best[2],44.5)
 assert.equal(carLocked(p.career,8),true)
 const upgraded=career({balance:0,races:2,upgrades:{4:{engine:1}}})
 assert.equal(validProgress(career(),upgraded,true),true)
 assert.equal(validProgress(career(),upgraded),false)
})
test('SUVs use their own wheelbases, electric drivetrain and increasing weight',()=>{
 const specs=cars.filter(c=>c.suv).map(c=>drivetrain(c))
 assert.ok(specs.every(s=>s.electric))
 assert.deepEqual(specs.map(s=>Math.round(s.base*1000)),[2840,2950,3150])
 assert.ok(specs[0].mass<specs[1].mass&&specs[1].mass<specs[2].mass)
 assert.ok(specs[0].grip>specs[1].grip&&specs[1].grip>specs[2].grip)
})
test('releasing the wheel preserves more lateral offset for a player than for AI',()=>{
 const straight={grip:1,grade:()=>0}
 function drift(id,bend){
  const c={...instruments(),id,offset:3,steer:0,lateral:0,speed:64,boost:0}
  for(let i=0;i<120;i++){
   integrate(c,drivetrain(),straight,{},0,bend,1/120)
   c.offset+=c.lateral/120
  }
  return c.offset
 }
 assert.ok(drift(0,0)>2.5&&drift(1,0)<2.1)
 assert.ok(drift(0,.008)<drift(0,0)-.5)
})
