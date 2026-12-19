import {test} from 'node:test'
import assert from 'node:assert/strict'
import {senna} from '../src/senna.js'
import {Race} from '../src/race.js'
import {shiftCue} from '../src/vehicleDynamics.js'
import {flightPose} from '../src/flight.js'
import {createTrack} from '../src/tracks.js'

const dt=1/120,track=createTrack(4)
function run(preloadFrames,lift){
  const race=new Race(track,senna),car=race.cars[0]
  race.cars.length=1
  for(let i=0;i<120;i++)race.rev(dt,i>=120-preloadFrames)
  let release=0,spin=0,matched=0
  for(let i=0;i<840;i++){
    if(lift&&shiftCue(car,race.specs[0],false).startsWith('NHẢ GA'))release=17
    const old=car.gear
    race.step(dt,{gas:release--<=0})
    spin=Math.max(spin,car.wheelspin)
    if(car.matched&&car.gear>old)matched++
  }
  return {distance:car.distance,spin,matched}
}

test('a staged start avoids wheelspin and well-timed lifts improve automatic acceleration',()=>{
  const floor=run(120,false),staged=run(35,false),timed=run(35,true)
  assert.ok(floor.spin>.2&&staged.spin<.01)
  assert.ok(staged.distance>floor.distance+4)
  assert.ok(timed.matched>=3&&timed.distance>staged.distance+3)
  assert.equal(floor.matched,0)
})

test('the car holds its off-centre line on a straight and runs wide at speed',()=>{
  const race=new Race({...track,curvature:()=>0}),p=race.cars[0]
  race.cars.length=1
  p.offset=2
  p.speed=50
  for(let i=0;i<60;i++)race.step(dt,{gas:true})
  assert.equal(p.offset,2)
  race.track.curvature=()=>.006
  for(let i=0;i<80;i++)race.step(dt,{gas:true})
  assert.ok(p.offset<1.5)
})

test('airtime slows the displayed roll at the apex without changing either race clock or progress',()=>{
  const poses=[.48,.52].map(t=>flightPose({height:4,roll:0,jump:true,rotation:1,vertical:0,airTime:t,flight:1}))
  assert.ok(poses[1].roll-poses[0].roll<.16)
  for(const online of [false,true]){
    const runs=[0,1].map(render=>{
      const race=new Race(track)
      if(online)race.multiplayer([{id:1,name:'local'}],1)
      race.cars.length=1
      const p=race.cars[0],r=track.ramps[0]
      Object.assign(p,{distance:r.start-.2,offset:r.offset,speed:70})
      for(let i=0;i<320;i++){
        race.step(dt,{gas:true})
        if(render)flightPose(p)
      }
      assert.ok(p.totalAir>0&&!p.jump&&p.landingSpeed>0)
      return [race.time,p.distance,p.score,p.totalAir,p.boost]
    })
    assert.deepEqual(...runs)
  }
})
