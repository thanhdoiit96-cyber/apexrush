import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cars} from '../src/cars.js'
import {prices,career,carLocked,offer,purchase,parts,upgradeFactors,starter} from '../src/career.js'
import {profile,validProgress} from '../src/profile.js'
import {drivetrain,instruments,integrate} from '../src/vehicleDynamics.js'

test('existing save slots keep their model keys when cars are appended',()=>{
 const keys=['senna','zproto','challenger','supra','valkyrie','gemera','roadster','sto',
  'sian','p1gtr','c8','gtr20','luxa','vf3','modelx','vf9','gt3','revuelto','endurance',
  'hypercar','rally','wedge','streamliner','m4g82']
 assert.deepEqual(cars.slice(0,keys.length).map(car=>car.key),keys)
})
test('two starter cars and each unlock charged once',()=>{
 assert.equal(prices.length,cars.length)
 for(const i of cars.keys()){
  const bank=career()
  const free=i===1||i===2
  if(!free)assert.ok(prices[i]>=18000&&prices[i]<=300000)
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
test('stock ratings leave space for all upgrades and each purchase matches the race',()=>{
 assert.equal(profile().car,starter)
 assert.equal(cars[starter].key,'zproto')
 assert.equal(Math.max(...prices),300000)
 for(const [i,car] of cars.entries()){
  const bank=career({balance:1000000})
  if(carLocked(bank,i))purchase(bank,i,'unlock')
  const base=drivetrain(car)
  for(let level=1;level<=3;level++){
   for(const [key,part] of Object.entries(parts)){
    const before=structuredClone(bank)
    assert.ok(purchase(bank,i,key))
    // The fifth and ninth levels unlock Tool and Motor bronze respectively.
    const bonus=level===2&&key==='grip'||level===3&&key==='boost'?1200:0
    assert.equal(bank.awardCredits-before.awardCredits,bonus)
    assert.equal(before.balance-bank.balance+bonus,part.prices[level-1])
    assert.ok(validProgress(before,bank))
   }
   const mods=bank.upgrades[i],factor=upgradeFactors(mods),race=drivetrain(car,0,1,mods)
   for(const [stat,field] of [['speed','top'],['accel','accel'],['handling','grip']]){
    assert.ok(car[stat]*factor[stat]<=100,car.name+' '+stat)
    assert.ok(Math.abs(race[field]/base[field]-factor[stat])<1e-8)
   }
  }
  for(const key of Object.keys(parts))assert.equal(purchase(bank,i,key),false)
 }
})
test('a guest can import the old garage once and new items always cost the current price',()=>{
 const owned=prices.map((_,i)=>i<3||i>=16||i===3)
 const old=career({owned,balance:2000,races:2,upgrades:{3:{engine:1}}})
 assert.deepEqual(old.owned,owned)
 assert.deepEqual(career(old),old)
 assert.ok(validProgress(career(),old,true))
 assert.ok(!validProgress(career(),old))
 const mixed=career(old)
 assert.ok(purchase(mixed,3,'grip'))
 assert.ok(validProgress(career(),mixed,true))
 assert.ok(validProgress(old,mixed))
 const invalid=career(old)
 invalid.owned[9]=true
 assert.equal(validProgress(old,invalid),false)
 assert.equal(validProgress(career(),invalid,true),false)
})
test('older Vesper LM purchases, credits, lap times and upgrades survive',()=>{
 const p=profile({career:{balance:475,races:10,lm:true,upgrades:{7:{grip:2}}},best:{2:44.5,tour2:215.8,sprint2:104.8,tour0:186.5,saigon7:94.2}})
 assert.equal(p.career.balance,475)
 assert.equal(p.career.upgrades[7].grip,2)
 assert.equal(carLocked(p.career,7),false)
 assert.equal(p.best[2],44.5)
 assert.equal(p.best.tour2,215.8)
 assert.equal(p.best.sprint2,104.8)
 assert.equal(p.best.tour0,186.5)
 assert.equal(p.best.saigon7,94.2)
 assert.equal(carLocked(p.career,8),true)
 const upgraded=career({balance:0,races:2,upgrades:{4:{engine:1}}})
 assert.equal(validProgress(career(),upgraded,true),true)
 assert.equal(validProgress(career(),upgraded),false)
})
test('SUVs use their own wheelbases, electric drivetrain and increasing weight',()=>{
 const specs=cars.slice(13,16).map(c=>drivetrain(c))
 assert.ok(specs.every(s=>s.electric))
 assert.deepEqual(specs.map(s=>Math.round(s.base*1000)),[2051,2951,3226])
 assert.ok(specs[0].mass<specs[1].mass&&specs[1].mass<specs[2].mass)
 assert.ok(specs[0].grip>specs[1].grip&&specs[1].grip>specs[2].grip)
})
test('lifting the throttle and better tyres reduce corner washout on slippery surfaces',()=>{
 const run=(grip,level=0,gas=true,speed=65)=>{
  const c={...instruments(),id:0,offset:0,lateral:0,steer:0,speed,boost:0}
  const spec=drivetrain(cars[1],0,1,{grip:level}),road={grip,grade:()=>0}
  for(let i=0;i<120;i++){
   integrate(c,spec,road,{gas},0,.006,1/120)
   c.offset+=c.lateral/120
  }
  return -c.offset
 }
 const dry=run(1)
 assert.ok(dry>4&&dry<6)
 assert.ok(run(.76)>dry)
 assert.ok(run(1,3)<dry&&run(1,0,false)<dry)
 assert.ok(run(1,0,true,38)<dry*.4)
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
