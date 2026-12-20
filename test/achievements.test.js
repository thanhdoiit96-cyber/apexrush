import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,Box3,Raycaster,Vector3,DoubleSide} from 'three'
import {readFile} from 'node:fs/promises'
import {prepareCar} from '../src/fleet.js'
import {cars} from '../src/cars.js'
import {Race} from '../src/race.js'
import {createTrack} from '../src/tracks.js'
import {career,purchase,settle} from '../src/career.js'
import {profile} from '../src/profile.js'
import {setLanguage} from '../src/i18n.js'
import {achievements,newAwards,medalCount,medalTotal} from '../src/achievements.js'
import {raceDriver,openWindscreen} from '../src/driver.js'

test('120 distinct ranks, tougher first awards, no duplicate notifications and bilingual conditions',()=>{
 const bank=career({balance:1e6}),start=achievements(bank)
 assert.equal(start.length,24)
 assert.equal(medalTotal(start),120)
 assert.equal(medalCount(start),0)
 const player={finished:true,rank:1,finishTime:50,kills:1,totalDrift:4,totalAir:2}
 const race={finished:true,laps:1,cars:[player],track:{id:0}}
 settle(bank,race)
 assert.deepEqual(newAwards(start,achievements(bank)),[])
 settle(bank,race)
 assert.equal(bank.records.laps,1)
 for(const car of [3,4,5])purchase(bank,car,'unlock')
 for(let i=0;i<3;i++)for(const key of ['grip','boost','engine'])purchase(bank,1,key)
 const earned=achievements(bank)
 assert.deepEqual(newAwards(start,earned).map(a=>a.id),['tool','garage','motor'])
 assert.deepEqual(achievements(profile({career:bank}).career),earned)
 bank.stamps.fill(15)
 bank.races=25
 assert.ok(medalCount(achievements(bank))<60)
 try{
  setLanguage('en')
  assert.ok(achievements(bank).every((a,i)=>a.title!==start[i].title&&a.tiers.every((t,j)=>
   t.description!==start[i].tiers[j].description&&t.metal!==start[i].tiers[j].metal)))
 }finally{setLanguage('vi')}
})
test('previously earned bronze awards survive the migration without inventing old driving data',()=>{
 const old=career({races:1,stamps:[15],upgrades:[{},{engine:1}]})
 assert.deepEqual(achievements(old).filter(a=>a.earned).map(a=>a.id),['flag','tool','star'])
 assert.equal(old.records.wins,0)
 assert.deepEqual(career(old),old)
 const fresh=career()
 purchase(Object.assign(fresh,{balance:3000}),1,'engine')
 assert.equal(medalCount(achievements(career(fresh))),0)
})
function result(overrides={},player={},attempt={}){
 return {finished:true,laps:2,difficulty:1,track:{id:0},
  cars:[{finished:true,rank:1,damage:0,finishTime:180,totalAir:3,totalDrift:5,kills:3,...player}],
  attempt:{car:1,stock:true,rolls:2,cuts:3,draft:4.6,drift:3.6,...attempt},...overrides}
}
test('qualifying finishes count once, including records, streaks and individual cars',()=>{
 const bank=career(),r=bank.records
 for(const race of [result({difficulty:0}),result({laps:1})])settle(bank,race)
 assert.equal(settle(bank,result({online:true})),null)
 assert.equal(r.wins,0)
 assert.equal(r.cuts,0)
 const hard=result({difficulty:2,laps:3})
 settle(bank,hard);settle(bank,hard)
 assert.equal(r.tracks[0],7)
 assert.equal(r.hard,1)
 assert.equal(r.driftMs,3600)
 const unlocked=newAwards(achievements(career()),achievements(bank))
 assert.deepEqual(unlocked.filter(a=>a.id==='slide').map(t=>t.rank),[1,2])
 settle(bank,result({}, {damage:.1},{boosted:true,stock:false}))
 settle(bank,result({}, {},{car:2,resets:1}))
 assert.deepEqual([r.wins,r.stock,r.noBoost,r.clean,r.bestStreak,r.streak],[3,2,2,1,3,3])
 assert.equal(r.cars.filter(Boolean).length,2)
 settle(bank,result({}, {rank:4}))
 assert.deepEqual([r.streak,r.bestStreak,r.rolls,r.draftMs,r.kills,r.cuts],[0,3,8,18400,12,12])
 assert.deepEqual(profile({career:bank}).career,bank)
})
test('nitro and respawn history survive recovery through an actual race finish',()=>{
 const race=new Race(createTrack(0),{...cars[1],index:1},2,1,{engine:1})
 const p=race.cars[0],bank=career()
 Object.assign(p,{speed:45,boost:1})
 race.step(1/120,{gas:true,nitro:true})
 assert.equal(race.attempt.boosted,true)
 race.respawn()
 assert.equal(race.attempt.resets,1)
 Object.assign(p,{distance:race.goal-.01,speed:42,lap:2})
 race.step(1/120,{gas:true})
 assert.equal(settle(bank,race).rank,1)
 const r=bank.records
 assert.equal(r.cars[1],true)
 assert.deepEqual([r.laps,r.wins,r.stock,r.clean,r.noBoost],[2,1,0,0,0])
})
test('all diamond conditions have a reachable career state and require previous ranks',()=>{
 const bank=career({owned:Array(24).fill(true),upgrades:Array(24).fill({engine:3,boost:3,grip:3})})
 for(let i=0;i<600;i++)settle(bank,result({laps:3,difficulty:2,track:{id:i%11}},{},{car:i%24,drift:8.3}))
 assert.equal(medalCount(achievements(bank)),120)
 bank.stamps.fill(0)
 assert.equal(achievements(bank).find(a=>a.id==='crown').level,0)
})

test('track goals are counted once per circuit, parts on different cars do not stack',()=>{
 const bank=career({stamps:[15,2,2,4],upgrades:[{},{engine:3,grip:3},{boost:3}]})
 const value=id=>achievements(bank).find(a=>a.id===id).value
 assert.equal(value('motor'),6)
 assert.equal(value('drift'),3)
 assert.equal(value('crown'),7)
 assert.equal(value('track'),4)
})

test('the two shallow racing canopies allow a clear view of the driver on the grid',async()=>{
 for(const car of cars.filter(c=>['endurance','wedge'].includes(c.key))){
  const model=await prepareCar(car,false,async url=>new Uint8Array(await readFile('public'+url)).buffer)
  const body=model.clone()
  body.name='Sprung chassis'
  body.traverse(m=>{
   if(!m.isMesh)return
   m.geometry=m.geometry.clone()
   m.material=m.material.clone()
   m.material.side=DoubleSide
   m.name={Paint:'Coachwork',Glass:'Tinted canopy',Lining:'Duct lining'}[m.userData.finish]??m.name
  })
  if(car.key==='wedge')openWindscreen(body)
  raceDriver(body,car)
  body.updateMatrixWorld()
  const head=body.getObjectByName('Race driver')
  for(const u of [0,.5,1]){
   const eye=new Vector3(-.61-.41*u,car.roof-.06,-2.23-.52*u)
   const ray=new Raycaster(eye,head.position.clone().sub(eye).normalize())
   const solid=ray.intersectObject(body,true).find(h=>h.object.userData.finish!=='Glass')
   assert.ok(solid.object===head.getObjectByName('Race helmet')||solid.object.parent.name==='Race helmet',car.key+' '+solid.object.name)
  }
 }
})
test('drivers follow all player chassis, fit below the roof and keep the cockpit clear',()=>{
 for(const car of cars){
  const root=new Group(),body=new Group()
  body.name='Sprung chassis'
  root.add(body)
  if(car.suv){
   const cabin=new Group(),wheel=new Group()
   cabin.name='Passenger cell'
   if(car.key==='vf9')cabin.position.y=.127
   body.add(cabin)
   wheel.name='Steering wheel'
   wheel.position.set(-.405,.949,-.443)
   wheel.rotation.z=.58
   cabin.add(wheel)
  }
  const pose=raceDriver(root,car)
  const helmet=root.getObjectByName('Race helmet')
  assert.ok(new Box3().setFromObject(helmet).max.y<car.roof,car.key)
  pose({tireAngle:.1,steer:.4},true)
  assert.equal(helmet.visible,false)
  assert.equal(root.getObjectByName('Driver grip').rotation.z,car.suv?.58:-.75)
  pose({tireAngle:-.13,steer:-1})
  assert.ok(helmet.visible&&helmet.rotation.y>0)
  root.updateMatrixWorld()
  root.traverse(o=>assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
 }
})
