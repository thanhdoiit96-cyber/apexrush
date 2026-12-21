import {vinfast} from './vinfast.js'
import {railLimit} from './roadImpact.js'
import {wrap} from './tracks.js'
import {gridSlot} from './startGrid.js'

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
 // Keep the whole grid clear, including its tail across the lap seam.
 fleet[0].start=Math.max(fleet[0].start,gridSlot(track,0).distance+205)
 fleet.at(-1).start=Math.min(fleet.at(-1).start,track.length+gridSlot(track,5).distance-55)
 moveTraffic(track,fleet,0)
 return fleet
}

// Curb masses in trafficView model order (GT-R, VF 3, VF 9).
const trafficSpecs=[null,vinfast[0],vinfast[2]]
const masses=[1320,vinfast[0].dynamics[0],vinfast[2].dynamics[0]]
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

// Rejoin the seeded stream only after the scheduled position leaves view.
function deflect(track,car,time,viewer){
 const h=car.contact,age=Math.max(0,time-h.time)
 if(age>=3){
  if(viewer){
   const gap=gapTo(viewer,car,track.length)
   if(gap>=-48&&gap<=310){car.hidden=true;car.wreck=null;return}
  }
  car.hidden=false;car.contact=car.wreck=null
  car.spin=car.roll=car.height=0
  return
 }
 if(car.wreck)car.wreck.age=age
 const u=Math.min(1,age/1.65),decay=(1-u)**2
 const travel=1.65*(1-(1-u)**3)/3
 car.distance=wrap(h.distance+h.speed*travel,track.length)
 car.travel=h.travel-h.speed*travel
 car.speed=-h.speed*decay
 car.spin=h.spin*travel
 car.roll=h.slide*.052*Math.sin(u*11)*decay
 const model=trafficSpecs[car.model]
 const limit=railLimit(track,car,car.distance,model?.length??4.71,model?.width??2.21)
 car.offset=Math.max(-limit,Math.min(limit,h.offset+h.slide*travel))
 car.height=Math.abs(car.roll)*.84
}

export function moveTraffic(track,fleet,time,viewer){
 for(const car of fleet){
  // Bound the speed variation so that adjacent cars never catch each other.
  const a=car.phase+time*.19
  car.speed=21+5.7*Math.cos(a)
  car.travel=21*time+30*(Math.sin(a)-Math.sin(car.phase))
  car.distance=wrap(car.start-car.travel,track.length)
  car.offset=trafficLane(track,car,car.distance)
  if(car.contact)deflect(track,car,time,viewer)
 }
}

export function gapTo(car,other,length){
 const gap=other.distance-car.distance
 return gap-Math.round(gap/length)*length
}

// Predict the oncoming lane at the meeting point, including ramp detours.
export function approaching(track,driver,other,seconds){
 if(other.contact)return null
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
  if(other.contact||other===c.contact)continue
  const gap=gapTo(c,other,t.length)
  const driver=race.specs[c.id],vehicle=trafficSpecs[other.model]
  // Retain the existing contact envelope for full-size traffic. Short
  // bodies use their actual dimensions on either side of the collision.
  const length=(driver.contactLength+(vehicle?.compact?vehicle.length:4.7))*.5
  if(Math.abs(gap)>length)continue
  const dx=c.offset-other.offset
  const width=(driver.contactWidth+(vehicle?.compact?vehicle.width:1.99))*.5
  if(Math.abs(dx)>=width)continue
  const side=Math.sign(dx)||-Math.sign(other.offset)||1
  const closing=c.speed+other.speed
  // Project relative velocity onto a rounded nose. Only its normal
  // component transfers momentum, so a sideswipe preserves forward speed.
  const tangent=dx/width,normal=Math.sqrt(1-tangent*tangent)
  const approach=Math.max(0,closing*normal-c.lateral*tangent)
  const mass=driver.mass,target=masses[other.model]??1600
  const impulse=1.09*approach/(1/mass+1/target)
  const loss=impulse*normal/mass,kick=Math.min(13,impulse/mass*(.16+Math.abs(tangent)))
  const severity=Math.min(1,loss/44),fatal=closing>=73&&loss>=33&&Math.abs(dx)<.96
  c.contact=other
  c.nitro=false
  c.speed=Math.max(0,c.speed-loss)
  if(fatal){
   race.wreckCar(c,-side,severity,null,approach)
  }else{
   race.impact(c,severity,-side,approach,false,'traffic')
   c.lateral=side*kick+.3*c.lateral
   c.yaw+=side*kick*.023
  }
  other.contact={time:race.time+race.trafficOffset,distance:other.distance,offset:other.offset,
   travel:other.travel??0,speed:impulse*normal/target-other.speed,slide:-side*kick*mass/target,
   spin:side*(fatal?9:4)*severity}
  other.yaw=Math.PI
  other.height=other.spin=other.roll=0
  if(fatal){
   other.wreckCount=(other.wreckCount??0)+1
   other.wreck={age:0,severity,side}
  }
  return
 }
}
