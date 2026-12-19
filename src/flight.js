// Local presentation only. Keep the longitudinal position, remote poses and
// race clock on the physics timeline. Ease back before contact on steep roads.
export function flightPose(car){
  const {height,roll,airTime,flight}=car
  if(!car.jump||!flight)return {height,roll,slow:0}
  const t=Math.min(1,airTime/flight),phase=t*2*Math.PI
  const clearance=Math.min(1,Math.max(0,height/1.6))
  const fade=clearance*clearance*(3-2*clearance)
  const slow=fade*Math.sin(Math.PI*t)**2
  const u=t+.68*fade*Math.sin(phase)/(2*Math.PI)
  const delta=(u-t)*flight
  return {
    height:height+delta*(car.vertical-9.9*delta),
    roll:car.rotation*2*Math.PI*u*u*(3-2*u),
    slow
  }
}
