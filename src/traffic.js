import {wrap} from './tracks.js'

// An online match uses the same sequence on every client. No car is spawned
// relative to the camera, so looking back or recovering cannot reroll a lane.
export function createTraffic(track,key){
 let seed=track.id+1
 for(const c of String(key))seed=Math.imul(seed^c.charCodeAt(0),16777619)
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const count=Math.round(track.length/245),stride=track.length/count
 const fleet=Array.from({length:count},(_,i)=>({
  start:(i+.59+(random()-.5)*.26)*stride,
  lane:(random()<.5?-1:1)*track.width*(.186+.134*random()),
  phase:random()*Math.PI*2,model:Math.floor(random()*3),paint:Math.floor(random()*8)
 }))
 moveTraffic(track,fleet,0)
 return fleet
}

const ease=t=>t*t*(3-2*t)
export function trafficLane(track,car,d){
 // Cross to the clear half well ahead of the raised end of a launch ramp.
 for(const ramp of track.ramps){
  if(car.lane*ramp.offset<0)continue
  const gap=Math.max(ramp.start-d,d-ramp.end,0)
  if(gap<94)return car.lane*(2*ease(Math.max(0,gap-14)/80)-1)
 }
 return car.lane
}

export function moveTraffic(track,fleet,time){
 for(const car of fleet){
  // Bound the speed variation so that adjacent cars never catch each other.
  const a=car.phase+time*.19
  car.speed=21+5.7*Math.cos(a)
  car.travel=21*time+30*(Math.sin(a)-Math.sin(car.phase))
  car.distance=wrap(car.start-car.travel,track.length)
  car.offset=trafficLane(track,car,car.distance)
 }
}

export function gapTo(car,other,length){
 const gap=other.distance-car.distance
 return gap-Math.round(gap/length)*length
}

// Predict the oncoming lane at the meeting point, including ramp detours.
export function approaching(track,driver,other,seconds){
 const gap=gapTo(driver,other,track.length)
 const eta=gap/(driver.speed+other.speed)
 if(eta<0||eta>seconds)return null
 return trafficLane(track,other,wrap(other.distance-other.speed*eta,track.length))
}

export function meetTraffic(race,c){
 const t=race.track
 if(c.contact&&Math.abs(gapTo(c,c.contact,t.length))>6)c.contact=null
 if(c.finished||c.wreck||c.recovery>0||c.height>1.25||c.branch)return
 for(const other of race.traffic){
  const gap=gapTo(c,other,t.length)
  if(Math.abs(gap)>4.55)continue
  const dx=c.offset-other.offset
  if(Math.abs(dx)>=1.97)continue
  // Separate toward the open lane, even if the driver is against a rail.
  let side=Math.sign(dx)||-Math.sign(other.offset)||1
  if(Math.abs(other.offset+side*1.98)>t.width*.5-1.03)side*=-1
  const closing=c.speed+other.speed
  if(c.contact!==other){
   const severity=Math.min(1,closing/85)*(1-.32*Math.abs(dx))
   race.impact(c,severity,-side,closing)
   c.contact=other
   c.nitro=false
  }
  c.offset=other.offset+side*1.98
  c.lateral=side*Math.max(3.2,side*c.lateral)
  return
 }
}
