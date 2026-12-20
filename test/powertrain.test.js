import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {cars} from '../src/cars.js'
import {engineSound} from '../src/engineSound.js'
import {cylinders,podium} from '../src/audio-design.js'
import {readFile} from 'node:fs/promises'
import {exhaustJets,exhaustPoint} from '../src/nitro.js'
import {Race} from '../src/race.js'
import {createTrack} from '../src/tracks.js'

const dt=1/120,track=createTrack(4)
function solo(stats){
 const race=new Race(track,stats)
 race.cars.length=1
 return race
}

test('all combustion cars progress through the ratios, EVs have a single reduction',()=>{
 for(const stats of cars){
  const r=solo(stats),p=r.cars[0],electric=stats.type==='Electric'
  const gears=new Set([1])
  let firstShift
  for(let i=0;i<1080;i++){
   r.step(dt,{gas:true})
   gears.add(p.gear)
   if(p.gear===2)firstShift??=p.speed*3.6
   assert.ok(p.rpm>=0&&p.rpm<=8500)
  }
  assert.deepEqual([...gears],electric?[1]:['zproto','gtr20'].includes(stats.key)?[1,2,3,4,5,6]:['m4g82','revuelto','c8','supra','challenger','luxa'].includes(stats.key)?[1,2,3,4,5,6,7,8]:[1,2,3,4,5,6,7],stats.name)
  if(!electric)assert.ok(firstShift>45&&firstShift<65)
 }
})

test('all garage engines have a matching voice and both recording loops ship locally',async()=>{
 const counts={i4:4,i6:6,flat6:6,v6:6,muscle:8,v8:8,v10:10,v12:12,ev:0}
 const voices=cars.map(engineSound)
 assert.deepEqual(new Set(voices.map(s=>s.family)),new Set(Object.keys(counts)))
 for(const [i,s] of voices.entries()){
  assert.equal(cylinders[s.wave],counts[s.family],cars[i].name)
  assert.equal(s.electric,cars[i].type==='Electric')
  assert.equal(!!s.sample,!s.electric)
 }
 assert.equal(voices[2].blower,true)
 assert.equal(voices[16].family,'flat6')
 assert.equal(voices[23].family,'i6')
 for(const sample of new Set(voices.map(s=>s.sample).filter(Boolean))){
  const wav=await readFile(new URL('../public/audio/'+sample+'.wav',import.meta.url))
  assert.equal(wav.toString('ascii',0,4),'RIFF')
  assert.equal(wav.readUInt32LE(24),24000)
  assert.equal(wav.readUInt32LE(40),wav.length-44)
  assert.ok(wav.length>28000)
 }
})

test('partial throttle shifts earlier and the clutch cuts drive during engagement',()=>{
 const first=gas=>{
  const r=solo(cars[0]),p=r.cars[0]
  for(let i=0;i<600&&p.gear===1;i++)r.step(dt,{gas})
  assert.equal(p.gear,2)
  const v=p.speed,rpm=p.rpm
  r.step(.08,{gas})
  assert.ok(p.clutch<.5)
  r.step(.1,{gas})
  assert.ok(p.clutch>.99&&p.rpm<rpm)
  return v
 }
 assert.ok(first(.48)<first(1))
})

test('combustion boost flashes on engagement and decays without retriggering on EVs',()=>{
 for(const type of ['Hypercar','Electric']){
  const race=solo({type}),p=race.cars[0]
  Object.assign(p,{speed:46,clutch:1,rpm:5500,throttle:1,gear:type==='Electric'?1:4})
  race.step(dt,{gas:true,nitro:true})
  assert.equal(p.nitro,true)
  assert.equal(p.popCount,type==='Electric'?0:1)
  assert.equal(p.flash>0,type!=='Electric')
  const first=p.flash
  race.step(dt,{gas:true,nitro:true})
  assert.ok(type==='Electric'?p.flash===0:p.flash<first)
  race.step(.97,{gas:true,nitro:true})
  assert.ok(type==='Electric'?p.popCount===0:p.popCount>=2)
  race.step(.5,{gas:false})
  assert.ok(p.flash<.002)
  race.respawn()
  assert.equal(p.popCount,0)
 }
})

test('jet radius and reach follow the exhaust bore and stay within the tail envelope',()=>{
 const jets=exhaustJets(new T.Group(),[[0,0,0,.026],[.42,0,0,.055]],'#00cfff',false)
 const [small,large]=jets.outlets
 for(let i=0;i<60;i++){
  jets.update(1/60,{nitro:true,throttle:1,rpm:6550,speed:50,flash:i%21===0?.9:0})
  assert.ok(small.scale.x<large.scale.x&&small.scale.z<large.scale.z)
  const geo=large.geometry
  geo.computeBoundingBox()
  assert.ok(geo.boundingBox.max.z*large.scale.z<1.55)
  assert.ok(geo.boundingBox.max.x*large.scale.x<.115)
 }
})

test('finish arrangements resolve without clipping and match the coast window',()=>{
 const clips=[1,2,4].map(place=>podium(24000,place))
 for(const [left,right] of clips){
  assert.equal(left.length,79200)
  assert.equal(right.length,left.length)
  for(const channel of [left,right]){
   assert.ok(channel.every(x=>Number.isFinite(x)&&Math.abs(x)<1))
   assert.equal(Math.abs(channel.at(-1)),0)
   assert.ok(channel.some(x=>Math.abs(x)>.42))
  }
  assert.notDeepEqual(left,right)
 }
 assert.notDeepEqual(clips[0][0],clips[1][0])
 assert.notDeepEqual(clips[1][0],clips[2][0])
})

test('exhaust pulses with engine load, tapers to transparency and shuts off on wreck',()=>{
 const {outlets,update}=exhaustJets(new T.Group(),[[0,0,0]],'#00cfff',false)
 const [jet]=outlets,cmd={nitro:true,throttle:1,rpm:6800,speed:40}
 update(.2,cmd)
 const full=jet.scale.z
 update(.02,cmd)
 assert.notEqual(jet.scale.z,full)
 update(.2,{...cmd,throttle:0})
 assert.ok(jet.scale.z<full*.6)
 const color=jet.geometry.getAttribute('color')
 assert.ok(color.getW(0)>0&&color.getW(color.count-1)===0)
 assert.ok(color.getX(color.count-1)>color.getX(0))
 update(dt,{...cmd,wreck:{}})
 assert.equal(jet.visible,false)
})

test('boost ignition and pressure waves drive the same jet on both outlets',()=>{
 const body=new T.Group()
 const electric=exhaustJets(body,[],'#00cfff',false)
 const cmd={nitro:true,speed:50,rpm:6000}
 electric.update(dt,cmd)
 assert.equal(body.children.length,0)
 for(const low of [true,false]){
  const {outlets:[jet,other],update}=exhaustJets(body,[[0,0,0],[1,0,0]],'#00cfff',low)
  assert.equal(jet.geometry,other.geometry)
  assert.equal(jet.material,other.material)
  const gas=jet.userData
  assert.equal(gas.burst,0)
  update(dt,cmd)
  assert.equal(gas.burst,1)
  let crests=0,armed=false
  for(let i=0;i<120;i++){
   update(dt,cmd)
   assert.ok(gas.pressure>0&&gas.pressure<=1&&gas.burst>=0&&gas.burst<=1)
   assert.equal(gas.pressure,other.userData.pressure)
   assert.equal(gas.burst,other.userData.burst)
   if(gas.burst<.05)armed=true
   if(armed&&gas.burst>.9){crests++;armed=false}
  }
  assert.ok(crests>=4)
  update(.2,{...cmd,clutch:0})
  assert.ok(gas.pressure<.35)
  for(const cutoff of [{speed:0},{wreck:{}}]){
   update(dt,{...cmd,flash:1,...cutoff})
   assert.equal(gas.pressure,0)
   assert.equal(gas.burst,0)
   update(dt,cmd)
   assert.equal(gas.burst,1)
  }
 }
})

test('incandescent pulses travel from the nozzle towards the tip',()=>{
 const {outlets:[jet],update}=exhaustJets(new T.Group(),[[0,0,0]],'#00cfff',false)
 const color=jet.geometry.getAttribute('color')
 const near=[],far=[],cmd={nitro:true,speed:50,rpm:6000}
 // Capture a steady-state cycle starting at a pressure crest.
 const frame=1/240
 let crests=0
 for(let i=0;i<240;i++){
  const last=jet.userData.burst
  update(frame,cmd)
  if(i<120)continue
  if(last<.9&&jet.userData.burst>=.9)crests++
  if(!crests)continue
  if(crests===2)break
  near.push(color.getY(8*12))
  far.push(color.getY(24*12))
 }
 const peak=signal=>signal.indexOf(Math.max(...signal))
 assert.ok(peak(near)>0&&peak(near)<peak(far))
 for(const signal of [near,far])assert.ok(Math.max(...signal)-Math.min(...signal)>.5)
})

test('nitro curves symmetrically behind a fixed outlet and follows the vapor path',()=>{
 for(const low of [false,true]){
  const run=steer=>{
   const jets=exhaustJets(new T.Group(),[[.41,.2,2]],'#00cfff',low)
   for(let i=0;i<20;i++)jets.update(1/60,{speed:52,nitro:true,steer,azimuth:-steer*i/120})
   return jets.outlets[0]
  }
  const straight=run(0),left=run(-1),right=run(1)
  const positions=jet=>jet.geometry.getAttribute('position')
  const sides=low?7:12,steps=low?12:32
  for(let layer=0;layer<3;layer++){
   const root=layer*sides*(steps+1)
   const shift=row=>positions(right).getX(root+row*sides)-positions(straight).getX(root+row*sides)
   assert.equal(shift(0),0)
   assert.ok(shift(steps*.75)>3*shift(steps*.25))
   const i=root+steps*.75*sides
   assert.ok(Math.abs(positions(left).getX(i)-positions(straight).getX(i)+shift(steps*.75))<1e-6)
   const travel=positions(straight).getZ(i)
   const center=exhaustPoint(right,new T.Vector3(),travel)
   assert.ok(Math.abs(center.x-right.position.x-shift(steps*.75)*right.scale.x)<1e-6)
   assert.ok(Math.abs(center.z-right.position.z-positions(right).getZ(i)*right.scale.z)<1e-6)
  }
 }
})

test('nitro follows yaw through the angle seam, responds to drift and settles after steering',()=>{
 const {outlets:[jet],update}=exhaustJets(new T.Group(),[[0,0,0]],'#00cfff',false)
 const frame=(state={})=>update(1/60,{nitro:true,speed:55,...state})
 frame({azimuth:-Math.PI+.001})
 frame({azimuth:Math.PI-.001})
 assert.ok(jet.userData.bend>0&&jet.userData.bend<.01)
 for(let i=0;i<24;i++)frame({steer:1})
 const normal=jet.userData.bend
 for(let i=0;i<24;i++)frame({steer:1,drift:true,yaw:.4})
 assert.ok(jet.userData.bend>normal+.1)
 frame({steer:-1})
 assert.ok(jet.userData.bend>0)
 for(let i=0;i<32;i++)frame()
 assert.ok(Math.abs(jet.userData.bend)<.001)
 frame({steer:-1})
 assert.ok(jet.userData.bend<0)
 frame({wreck:{}})
 assert.equal(jet.userData.bend,0)
})
