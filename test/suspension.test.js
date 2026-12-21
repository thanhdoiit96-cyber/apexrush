import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {drivetrain,instruments,suspension,landingDecay} from '../src/vehicleDynamics.js'
import {suspension as rig} from '../src/vehicleRig.js'

const dt=1/120
const load=c=>c.wheelLoad.reduce((a,b)=>a+b)
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`)

test('braking and turning over a crest never create extra normal force',()=>{
 const s=drivetrain(),track={grade:d=>-d*.001}
 const c={...instruments(),speed:80,downforce:1100}
 const expected=s.mass*(9.81-6.4)+1100
 for(const x of [-1.45,0,1.45])for(const z of [-2.4,0,1.65]){
  c.loadX=x;c.loadZ=z
  suspension(c,s,track,0,dt)
  close(load(c),expected)
  assert.ok(c.wheelLoad.every(v=>v>=0))
  if(x>0)close(c.wheelLoad[1]+c.wheelLoad[3],0)
  if(z<0)close(c.wheelLoad[2]+c.wheelLoad[3],0)
 }
 c.jump=true
 suspension(c,s,track,0,dt)
 close(load(c),0)
})

test('landing impulse follows vertical speed and dampers settle without drift',()=>{
 const s=drivetrain(),track={grade:()=>0}
 function drop(landingSpeed){
  const c={...instruments(),speed:0,landingSpeed,jump:true}
  for(let i=0;i<100;i++)suspension(c,s,track,0,dt)
  c.jump=false
  let peak=0,impulse=0
  for(let i=0;i<240;i++){
   c.landing=Math.max(0,1-i*landingDecay*dt)
   suspension(c,s,track,0,dt)
   impulse+=(load(c)-s.mass*9.81)*dt
   peak=Math.max(peak,c.heave)
  }
  assert.ok(Math.abs(impulse/s.mass-landingSpeed)<landingSpeed*.04)
  assert.ok(c.springSpeed.every(v=>Math.abs(v)<1e-6))
  return peak
 }
 assert.ok(drop(11)>drop(2))
})

test('steering knuckles and wheel speeds agree on one turn centre for both directions',()=>{
 const base=2.76,radius=.34
 const wheels=[true,false].flatMap(frontWheel=>[-1,1].map(side=>{
  const hub=new Group(),spin=new Group(),z=(frontWheel?-.5:.5)*base
  hub.position.set(side*(frontWheel?.82:.76),radius,z)
  return {hub,spin,z,side,frontWheel}
 }))
 const steer=rig(new Group(),new Group(),wheels,radius,true)
 for(const angle of [0,.47,-.47]){
  for(const w of wheels)w.spin.rotation.x=0
  steer(dt,{speed:12,tireAngle:angle})
  for(const {hub,spin,frontWheel} of wheels){
   const x=hub.position.x,turn=Math.tan(angle)/base
   const distanceRatio=-spin.rotation.x*radius/(12*dt)
   close(distanceRatio*Math.cos(hub.rotation.y),1-x*turn)
   close(-distanceRatio*Math.sin(hub.rotation.y),frontWheel?base*turn:0)
   close(hub.position.y,radius)
  }
 }
})
