import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Race} from '../src/race.js'
import {createTrack} from '../src/tracks.js'
import {raceSignal} from '../src/raceSignals.js'
import {setLanguage} from '../src/i18n.js'

const track=createTrack(4)
test('nearest threat wins across the lap seam, clears immediately and never masks a wreck',()=>{
 const r=new Race({...track,ramps:[],forks:[]}),p=r.cars[0]
 r.time=11
 Object.assign(p,{speed:50,offset:1,distance:track.length-10,drift:true,driftTime:2.3,nitro:true})
 r.traffic=[{distance:90,lane:1,speed:20},{distance:30,lane:1,speed:20},{distance:1,lane:-3,speed:20}]
 const cue=()=>raceSignal(r,'race',2)
 assert.equal(cue().kind,'hazard')
 assert.equal(cue().value,'40 m')
 assert.equal(cue().urgent,true)
 p.contact=r.traffic[1]
 assert.equal(cue().value,'100 m')
 assert.equal(cue().urgent,false)
 p.wreck={duration:2,age:1.5}
 assert.equal(cue().kind,'wreck')
 p.wreck=null
 r.traffic=[]
 assert.equal(cue().kind,'kill')
 assert.deepEqual(raceSignal(r,'race'),{kind:'drift',title:'DRIFT',value:'2,3 s',boost:true})
 try{
  setLanguage('en')
  assert.equal(raceSignal(r,'race').value,'2.3 s')
 }finally{setLanguage('vi')}
 p.drift=false;p.boost=.72
 assert.equal(raceSignal(r,'race').value,'72%')
 p.finished=true
 assert.equal(cue(),null)
})
test('a shortcut direction, its charge level and the launch cue have distinct signals',()=>{
 const r=new Race({...track,ramps:[],forks:[{type:'charge',start:60,entry:75,side:-1}]}),p=r.cars[0]
 r.traffic=[]
 assert.equal(raceSignal(r,'count').kind,'shift')
 p.distance=0
 assert.equal(raceSignal(r,'race').side,-1)
 Object.assign(p,{fork:r.track.forks[0],branch:true,speed:26,boost:.7})
 const cue=raceSignal(r,'race')
 assert.equal(cue.kind,'charge')
 assert.equal(cue.fill,.7)
})
test('unassisted line on shortcuts, residual slide and outward load with neutral steering',()=>{
 function drive(bend,lateral,branch=false){
  const r=new Race({...track,curvature:()=>bend}),p=r.cars[0]
  r.cars.length=1
  r.traffic=[]
  Object.assign(p,{offset:branch?2:0,speed:50,lateral,branch})
  if(branch)p.fork={offset:()=>0,width:12}
  for(let i=0;i<84;i++)r.step(1/120,{gas:true})
  return p.offset
 }
 assert.equal(drive(0,0,true),2)
 assert.ok(drive(0,6)>2.25)
 assert.ok(drive(.006,0)<-1.25)
 assert.ok(drive(-.006,0)>1.25)
})
