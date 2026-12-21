import {courseCount} from '../src/career.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createTrack} from '../src/tracks.js'
import {Race} from '../src/race.js'
import {steerTo} from '../tools/simulated-driver.js'

const tracks=Array.from({length:courseCount},(_,i)=>createTrack(i))
const dt=1/120
const drive={gas:true}
const player=(race)=>race.cars[0]
const stats={speed:97,accel:90,handling:84}

test('distinct closed circuits, no discontinuities or overlapping race features',()=>{
  assert.equal(new Set(tracks.map(t=>Math.round(t.length))).size,courseCount)
  for(const track of tracks) {
    const {sample,length,width,ramps,forks,checkpoints}=track
    assert.ok(track.id===0?Math.abs(length-7000)<150:length>=5000&&length<=9000)
    assert.equal(ramps.length,4)
    assert.deepEqual(forks.map(f=>f.type),['cut','charge','cut','cut','cut','charge','cut','cut'])
    for(let i=1;i<forks.length;i++)assert.ok(forks[i-1].end+90<forks[i].start)
    assert.ok(sample(0).pos.distanceTo(sample(length).pos)<1e-8)
    assert.ok(sample(-11).pos.distanceTo(sample(length-11).pos)<1e-8)
    for(let d=0;d<length;d+=3) {
      const {pos,right,forward}=sample(d)
      assert.ok(Math.abs(right.dot(forward))<1e-6)
      assert.ok(Math.abs(sample(d,width).pos.distanceTo(pos)-width)<1e-6)
      assert.ok(Math.abs(sample(d+1).pos.distanceTo(pos)-1)<.015)
      assert.ok(Math.abs(track.curvature(d))<.045)
      assert.ok(Math.abs(track.grade(d))<.12)
    }
    for(const f of forks) {
      assert.ok(f.type==='cut'?f.saving>10:f.saving<-7)
      assert.ok(f.entry>f.start&&f.exit>f.entry&&f.end>f.exit)
      assert.ok(Math.abs(Math.abs(f.offset(f.entry))-(width/2-.6))<.003)
      for(let d=f.start;d<f.end;d++){
        const proj=track.curvature(d)*f.offset(d)
        assert.ok(proj+Math.abs(track.curvature(d))*f.width/2<.56)
      }
      assert.ok(Math.abs(f.offset(f.start))+Math.abs(f.offset(f.end))<1e-8)
      assert.ok(ramps.every(r=>r.end+80<f.start||r.start>f.end))
    }
    for(const d of checkpoints) {
      assert.ok(forks.every(f=>d<f.start||d>f.end))
      assert.ok(ramps.every(r=>d<r.start||d>r.end+80))
    }
  }
})

test('Ba Son deck and Thu Thiem tunnel keep clear approaches on both laps',()=>{
  const t=tracks[0],{start,end}=t.underpass
  assert.ok(t.sample(280).pos.y>8)
  assert.ok(t.sample((start+end)/2).pos.y < -17)
  for(let d=start;d<=end;d+=4)assert.ok(Math.abs(t.curvature(d))<.0015)
  for(const f of [...t.forks,...t.ramps]){
    assert.ok(f.start>=467)
    assert.ok(f.end<start-55||f.start>end+48)
  }
})

test('two laps by default, with shallow water drag on each pass through Da Lat',()=>{
  const t=tracks[7]
  assert.equal(new Race(t).goal,t.length*2)
  assert.equal(t.fords.length,3)
  for(const {start,end} of t.fords){
    assert.ok([...t.forks,...t.ramps].every(f=>f.end+140<start||end+40<f.start))
    for(const lap of [0,1]){
      const d=lap*t.length
      assert.equal(t.waterAt(start+d-1),0)
      assert.equal(t.waterAt(end+d+1),0)
      assert.ok(Math.abs(t.waterAt(start+d+2)-.5)<1e-9)
      const coast=track=>{
        const r=new Race(track,stats),car=player(r)
        Object.assign(car,{distance:d+start+5,speed:40,gear:3})
        r.step(dt,{})
        return car
      }
      const wet=coast(t),dry=coast({...t,waterAt:()=>0})
      assert.equal(wet.water,1)
      assert.ok(wet.speed<dry.speed)
    }
  }
})

for (const t of tracks) {
  test('circuit '+t.id+' reaches the finish with bots on two laps',()=>{
    const race=new Race(t,stats,2,1)
    const p=player(race)
    let checkpoints=0, previous=p.gate
    while(!race.finished && race.time<race.goal/23) {
      race.step(dt,{gas:true,steer:steerTo(t,p,0)})
      if(p.gate!==previous) {if(p.gate>0)checkpoints++;previous=p.gate}
    }
    assert.ok(race.finished)
    assert.equal(p.lap,2)
    assert.equal(checkpoints,t.checkpoints.length*2-1)
    assert.ok(p.bestLap>0&&p.bestLap<p.finishTime)
    assert.ok(race.cars.slice(1).every(c=>c.distance>t.length*1.45))
    assert.deepEqual(race.cars.map(c=>c.rank).sort(),[1,2,3,4,5,6])
    const now=race.time
    race.step(dt,drive)
    assert.equal(now,race.time)
  })
}

test('all 64 alternate routes accept a steered entry and rejoin smoothly',()=>{
  for(const t of tracks) for (const f of t.forks) {
    const race=new Race(t),p=player(race)
    p.distance=f.start-65;p.offset=0
    p.speed=51
    p.boost=.15
    let used=false
    while(p.distance<f.end && race.time<10) {
      const x=p.offset
      const target=used?f.offset(p.distance):f.side*(t.width/2-1.7)
      const steer=steerTo(t,p,target)
      race.step(dt,{gas:used||p.speed<55,steer})
      if(p.branch) used=true
      assert.ok(Math.abs(p.offset-x)<.3)
    }
    assert.ok(used&&!p.branch&&p.score>=250)
    assert.equal(p.branchesTaken,1)
    if(f.type==='charge')assert.ok(p.boost>.68&&p.chargeTime>2)
    assert.ok(p.distance>=f.end)
  }
})

test('all launch ramps fly, barrel ramps rotate and every jump lands',()=>{
  for(const t of tracks) for(const ramp of t.ramps) {
    const race=new Race(t),p=player(race)
    p.distance=ramp.start-.1
    p.offset=ramp.offset
    p.speed=75
    let height=0,rotation=0
    while(!p.landing && race.time<3) {
      race.step(dt,drive)
      height=Math.max(height,p.height)
      rotation=Math.max(rotation,Math.abs(p.roll))
    }
    assert.ok(height>ramp.height)
    assert.equal(rotation>6,!!ramp.roll)
    assert.ok(p.landing&&p.height===0&&p.roll===0)
    assert.ok(p.score>0)
  }
})

test('axles follow the ramp and align with the road before touchdown at three approach speeds',()=>{
  for(const t of tracks)for(const ramp of t.ramps)for(const speed of [45,75,103]){
    const r=new Race(t,stats),p=player(r)
    r.cars.length=1
    p.speed=speed;p.offset=ramp.offset;p.distance=ramp.start-2
    let climb=false,air=false,lastPitch=0
    while(r.time<4&&!p.landing){
      lastPitch=p.pitch
      r.step(dt,{gas:true,nitro:speed>90})
      if(p.distance<ramp.start&&p.height>0&&p.pitch>0)climb=true
      if(p.jump){
        air=true
        assert.ok(p.height+r.specs[0].base*.5*Math.sin(p.pitch)>-.001)
      }
    }
    assert.ok(climb&&air&&p.landing)
    assert.ok(Math.abs(lastPitch)<.03)
    assert.equal(p.pitch,0)
  }
})

test('parked cars cannot farm nitro by drafting or waiting on an express lane',()=>{
  const t=tracks[0],r=new Race(t,stats),p=player(r)
  r.cars.length=1
  p.boost=.12
  for(let k=0;k<120;k++)r.step(dt,{brake:true})
  assert.equal(p.boost,.12)
  p.branch=true;p.fork=t.forks[1];p.distance=p.fork.entry+54;p.offset=p.fork.offset(p.distance)
  for(let k=0;k<120;k++)r.step(dt,{brake:true})
  assert.equal(p.boost,.12)
  assert.equal(p.chargeTime,0)
})

test('controls change player dynamics, recharge nitro and allow checkpoint recovery',()=>{
  const race=new Race(tracks[0],stats)
  race.cars.length=1
  const p=player(race)
  p.distance=0;p.offset=0
  for(let i=0;i<120*5;i++) race.step(dt,drive)
  const charge=p.boost,speed=p.speed
  for(let i=0;i<50;i++) race.step(dt,{gas:true,nitro:true})
  assert.ok(p.speed>speed&&p.boost<charge&&p.nitro)
  const spent=p.boost,beforeDrift=p.offset
  for(let i=0;i<36;i++) race.step(dt,{gas:true,drift:true,steer:1})
  assert.ok(p.drift&&p.boost>spent&&p.offset>beforeDrift+.8)
  const fast=p.speed
  for(let i=0;i<50;i++) race.step(dt,{brake:true})
  assert.ok(p.speed<fast&&p.brake)
  const gate=p.gate
  assert.ok(gate>0)
  race.respawn()
  assert.equal(p.distance,gate)
  assert.ok(p.speed===0&&p.offset===0&&p.recovery>0&&!p.jump)
})

test('damped corner loads react to throttle, steering, braking and landing',()=>{
  const race=new Race(tracks[4],stats)
  race.cars.length=1
  const p=player(race)
  let shifted=false
  const front=()=>p.wheelLoad[0]+p.wheelLoad[1]
  const rear=()=>p.wheelLoad[2]+p.wheelLoad[3]
  for(let i=0;i<450;i++){
    race.step(dt,drive)
    shifted||=p.shift>0
    assert.ok(p.suspension.every(v=>v>=-.10&&v<=.13))
    assert.ok(p.rpm>=900&&p.rpm<=8500)
  }
  assert.ok(p.loadZ>0&&rear()>front())
  assert.ok(p.gear>=2&&shifted&&p.throttle>.97)
  assert.ok(p.downforce>0&&p.drag>0)
  for(let i=0;i<25;i++)race.step(dt,{gas:true,steer:1,drift:true})
  assert.ok(p.loadX>0&&p.wheelLoad[0]>p.wheelLoad[1])
  assert.ok(p.slip>.1&&p.traction<1)
  for(let i=0;i<42;i++)race.step(dt,{brake:true})
  assert.ok(p.loadZ<0&&front()>rear()&&p.throttle<.05)
  const r=race.track.ramps[1]
  p.distance=r.start-.1;p.offset=r.offset;p.speed=70
  let contact=false,unloaded=false,compressed=false
  for(let i=0;i<250;i++){
    race.step(dt,drive)
    if(p.jump&&p.stunt&&p.wheelLoad.every(x=>x===0))unloaded=true
    if(p.landing>.8)contact=true
    if(contact&&p.suspension.some(v=>v>.04))compressed=true
  }
  assert.ok(contact&&unloaded&&compressed)
})

test('wall and rear impacts expose speed, side and a bounded impulse',()=>{
  for(const side of [-1,1]){
    const race=new Race(tracks[0],stats),p=player(race)
    p.offset=(tracks[0].width/2-1)*side;p.speed=55;p.lateral=side*9
    race.step(dt,{gas:true,steer:side})
    assert.ok(p.hit>0&&p.hit<=1&&p.impactSpeed>5)
    assert.equal(p.impactSide,side)
    assert.equal(p.collision.kind,'rail')
    assert.equal(Math.sign(p.railRub),side)
    assert.ok(p.damage>0&&p.speed<55)
  }
  const race=new Race(tracks[0],stats),p=player(race),other=race.cars[1]
  p.distance=0;p.offset=0
  other.distance=4.3;other.offset=0;other.speed=20;p.speed=39
  race.step(dt,drive)
  assert.ok(p.hit>0&&p.impactSpeed>17&&p.impactSide===0)
  assert.ok(other.speed>20&&other.speed<39&&p.speed<other.speed)
  assert.equal(p.collision.kind,'body')
  assert.equal(other.collision.kind,'rear')
})

test('EV uses a single ratio and vehicle mass changes dynamic response',()=>{
  const e=new Race(tracks[4],{...stats,type:'Electric'})
  const h=new Race(tracks[4],{...stats,type:'Track Racing'})
  assert.ok(e.specs[0].mass>h.specs[0].mass)
  for(const race of [e,h]){
    race.cars.length=1
    for(let i=0;i<450;i++)race.step(dt,drive)
  }
  assert.equal(player(e).gear,1)
  assert.ok(player(h).gear>1&&player(h).downforce>player(e).downforce)
})

test('steering and using shortcuts beats holding the throttle at normal pace',()=>{
  let wins=0,beaten=0
  for(const track of tracks){
    for(const guided of [false,true]){
      const race=new Race(track,stats,1,1),p=player(race)
      while(!race.finished&&race.time<track.length/(guided?24:14)){
        const d=p.distance
        const f=track.forks.find(f=>d>f.start-60&&d<=f.entry)
        const ramp=track.ramps.find(r=>d>=r.start-72&&d<r.start)
        const target=f?f.side*(track.width/2-1.6):ramp?ramp.offset:p.branch?p.fork.offset(d):0
        const steer=steerTo(track,p,target)
        race.step(dt,guided?{gas:true,nitro:Math.abs(track.curvature(d))<.004,steer}:drive)
      }
      assert.ok(p.finished&&Number.isFinite(p.finishTime))
      if(guided&&p.rank===1)wins++
      if(!guided&&p.rank>1)beaten++
      assert.ok(race.cars.slice(1).some(bot=>bot.branchesTaken>0))
    }
  }
  assert.ok(wins>=5&&beaten>=5)
})

test('holding W preloads the launch and automatic shifts release and re-engage the clutch',()=>{
  const race=new Race(tracks[4],stats),p=player(race)
  race.cars.length=1
  for(let i=0;i<120;i++)race.rev(dt,true)
  assert.ok(p.rpm>4000&&p.throttle>.98)
  assert.equal(p.clutch,0)
  assert.equal(race.time,0)
  assert.equal(p.distance,p.grid.distance)
  let shifts=0,cut=false,revDrop=false,maxDelta=0
  for(let i=0;i<700;i++){
    const gear=p.gear,rpm=p.rpm
    race.step(dt,drive)
    maxDelta=Math.max(maxDelta,Math.abs(rpm-p.rpm))
    if(gear!==p.gear){assert.equal(p.gear,gear+1);shifts++}
    if(p.shift>0&&p.clutch<.85)cut=true
    if(p.shift>0&&p.rpm<rpm)revDrop=true
  }
  assert.ok(shifts>=3&&cut&&revDrop&&maxDelta<500)
  for(let i=0;i<520;i++)race.step(dt,{brake:true})
  assert.equal(p.gear,1)
  assert.equal(p.speed,0)
  assert.ok(p.rpm<1000&&p.throttle<.001)
})

test('engine, grip and boost tiers are bounded, player-only and improve measurable performance',()=>{
  const base=new Race(tracks[4],stats),pro=new Race(tracks[4],stats,1,1,{engine:3,grip:4,boost:99})
  const ref=base.specs[0],tuned=pro.specs[0]
  for(const [field,ratio] of [['top',1.12],['accel',1.18],['grip',1.15],['boostForce',1.24],['boostDrain',.82]]){
    assert.ok(Math.abs(tuned[field]/ref[field]-ratio)<1e-8)
  }
  assert.deepEqual(base.specs.slice(1),pro.specs.slice(1))
  for(const r of [base,pro]){
    r.cars.length=1
    player(r).speed=34
    for(let i=0;i<100;i++)r.step(dt,{gas:true,nitro:true})
  }
  assert.ok(player(pro).speed>player(base).speed+1&&player(pro).boost>player(base).boost)
  const special=new Race(tracks[4],{...stats,index:7,type:'Track Racing'})
  assert.deepEqual(special.specs.slice(1),base.specs.slice(1))
  assert.notEqual(special.specs[0].mass,ref.mass)
})

test('a severe rail impact spins, stops and repairs at the last checkpoint without losing totals',()=>{
  const race=new Race(tracks[4],stats),p=player(race)
  race.cars.length=1
  p.distance=198;p.gate=145;p.checkpoint=1;p.speed=76
  p.offset=tracks[4].width/2-1;p.lateral=16.8
  Object.assign(p,{totalAir:1.2,totalDrift:2.5,kills:2,score:800,branchesTaken:2,chargeTime:2})
  race.step(dt,{gas:true,steer:1})
  assert.ok(p.wreck&&p.wreck.side===1&&p.wreck.severity>=.6)
  assert.equal(p.wreckCount,1)
  assert.equal(p.damage,1)
  race.respawn()
  assert.ok(p.wreck)
  race.step(.4,drive)
  assert.ok(Math.abs(p.spin)>1&&p.speed<76&&p.speed>0)
  race.step(1.4,drive)
  assert.ok(p.wreck&&p.speed===0)
  const stopped=p.distance
  race.step(.3,drive)
  assert.equal(p.distance,stopped)
  race.step(.3)
  assert.ok(!p.wreck&&p.recovery>0)
  assert.equal(p.damage,0)
  assert.equal(p.distance,145)
  assert.equal(p.spin,0)
  race.respawn()
  assert.deepEqual([p.wreckCount,p.kills,p.totalAir,p.totalDrift,p.score,p.branchesTaken,p.chargeTime],[1,2,1.2,2.5,800,2,2])
})

test('nitro takedowns and shoves into a wall credit the driver once and bots auto-recover',()=>{
  for(const shove of [false,true]){
    const race=new Race(tracks[0],stats),p=player(race),bot=race.cars[1]
    race.cars.length=2
    p.distance=60;p.speed=72;p.offset=0
    if(shove){
      p.offset=5.84;p.lateral=10.2
      bot.distance=60.5;bot.offset=7.7;bot.speed=71
    }else{
      bot.distance=64.42;bot.offset=0;bot.speed=50
    }
    race.step(dt,{gas:true,steer:shove?1:0,nitro:true})
    if(shove)assert.ok(bot.shove&&!bot.wreck)
    for(let i=0;i<50&&!bot.wreck;i++)race.step(dt,drive)
    assert.ok(bot.wreck&&bot.wreck.source===0)
    assert.equal(p.kills,1)
    assert.equal(bot.wreckCount,1)
    race.step(2.6,drive)
    assert.ok(!bot.wreck&&bot.recovery>0&&bot.damage===0)
    assert.equal(p.kills,1)
    assert.equal(bot.wreckCount,1)
  }
})

test('drift and air totals survive recovery and 3.5s finish coasting leaves all results frozen',()=>{
  const race=new Race(tracks[1],stats),p=player(race)
  p.distance=95;p.speed=60
  for(let i=0;i<31;i++)race.step(dt,{steer:1,gas:true,drift:true})
  assert.ok(p.totalDrift>.15)
  const ramp=race.track.ramps[0]
  Object.assign(p,{offset:ramp.offset,distance:ramp.start-.3,lateral:0,steer:0,speed:74})
  for(let i=0;i<210;i++)race.step(dt,drive)
  assert.ok(p.totalAir>.65)
  const totals=[p.totalAir,p.totalDrift]
  race.respawn()
  assert.deepEqual([p.totalAir,p.totalDrift],totals)
  p.distance=race.goal-.1;p.speed=96;p.offset=ramp.offset
  race.step(dt,drive)
  assert.ok(race.finished)
  const results=()=>race.cars.map(c=>[c.rank,c.finishDistance,c.finished,c.finishTime,c.bestLap,c.score,c.kills,c.wreckCount,c.totalAir,c.totalDrift,c.branchesTaken,c.chargeTime])
  const now=race.time,locked=results(),before=race.cars.map(c=>c.distance)
  for(let i=0;i<240;i++){
    race.coast(1/60)
    assert.ok(!p.jump&&!p.ramp)
  }
  assert.equal(race.coastTime,3.5)
  assert.deepEqual(results(),locked)
  assert.equal(race.time,now)
  assert.ok(race.cars.every((c,i)=>c.distance>before[i]))
  const end=p.distance
  race.step(1,drive);race.coast(1);race.respawn()
  assert.equal(p.distance,end)
})
