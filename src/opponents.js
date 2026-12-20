import {drivetrain} from './vehicleDynamics.js'

export const driverSkill=[1.15,1.20,1.25]

// Match the displayed models, their engines and actual race specs together.
// A garage upgrade can move a driver into a faster class.
export function selectRivals(cars,index,upgrades){
 const target=drivetrain(cars[index],0,1,upgrades)
 return cars.map((model,i)=>{
  const spec=drivetrain(model)
  const score=Math.abs(spec.top/target.top-1)+.12*Math.abs(spec.accel/target.accel-1)
  return {i,score}
 }).filter(x=>x.i!==index).sort((a,b)=>a.score-b.score).slice(0,5).map(x=>x.i)
}

// Compress differences at the ends of the fleet, where five comparably
// fast models may not exist. Retain the chassis, gearing and aero of each car.
export function matchRival(spec,target,level,id){
 const position=(id-3)*.004
 const balance=(v,ref,spread,bias)=>ref*Math.max(1-spread,Math.min(1+spread,
  1+bias+position+.42*(v/ref-1)))
 spec.top=balance(spec.top,target.top,.05,[-.028,-.008,.012][level])
 spec.accel=balance(spec.accel,target.accel,.08,[-.05,-.014,.012][level])
 return spec
}
