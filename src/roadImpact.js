// Props are part of the race, never of the shared spline. Race.step uses
// a swept longitudinal test even if a frame spans the entire contact.
export function strikeProps(race,car,spec,d,next){
 if(car.branch||car.recovery||car.speed<=0)return
 const half=spec.contactLength*.5
 for(const prop of race.props){
  if(prop.d<d-half||prop.d>next+half||prop.hit||car.height>prop.height)continue
  const delta=prop.offset-car.offset
  const reach=prop.half+spec.contactWidth*.5
  if(Math.abs(delta)>reach)continue
  const overlap=Math.min(1,(reach-Math.abs(delta))/.85)
  const side=Math.sign(delta||prop.offset)
  const closing=car.speed*overlap
  const impulse=1.12*closing/(1/prop.mass+1/spec.mass)
  const launch=impulse/prop.mass
  const kick=impulse/spec.mass
  prop.hit={time:race.time,forward:Math.min(29,launch*.51),up:Math.min(7,launch*.124),
    lateral:side*Math.min(11,launch*(.11+.17*Math.abs(delta))),spin:side*Math.min(17,launch*.33)}
  car.speed=Math.max(0,car.speed-kick)
  car.lateral-=side*kick*Math.min(.63,.16+.42*Math.abs(delta))
  car.yaw-=side*kick*.009
  if(kick>.24)race.impact(car,kick*.092,side,kick*3,false,prop.kind)
 }
}

// Solve vertical flight under gravity and damp rebound on each landing.
export function tumble(w,dt){
 const g=14.5
 let landing=0
 if(!w.resting){
  w.height+=w.vy*dt-g*dt*dt*.5
  w.vy-=g*dt
  if(w.height<=0&&w.vy<0){
   landing=-w.vy
   w.height=0
   w.vy*=-.31
   w.omega*=.54
   w.vx*=.65
   if(w.vy<.85)w.resting=true
  }
 }
 w.travel+=w.vx*dt
 w.vx*=Math.exp(-(w.resting?6:1.9)*dt)
 w.roll+=w.omega*dt
 w.omega*=Math.exp(-(w.resting?8:.63)*dt)
 if(w.resting)w.roll+=(Math.round(w.roll/Math.PI)*Math.PI-w.roll)*(1-Math.exp(-dt*8))
 return landing
}
