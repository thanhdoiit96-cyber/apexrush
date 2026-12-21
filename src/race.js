import {matchRival,driverSkill} from './opponents.js'
import {placeGrid} from './startGrid.js'
import {strikeProps,tumble,railLimit} from './roadImpact.js'
import { wrap } from './tracks.js'
import {approaching,gapTo,moveTraffic,meetTraffic} from './traffic.js'
import {drivetrain,instruments,integrate,suspension,rev,landingDecay} from './vehicleDynamics.js'

const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x))
const damp = (x,y,k,dt) => x+(y-x)*(1-Math.exp(-k*dt))
const lanes = [0,.44,-.48,.16,-.23,.56]
const names = ['YOU','SORA','MILA','IDRIS','RAE','LEO']
const twoPi = 2*Math.PI

// Longitudinal displacement is measured on the centre line. Integrate the
// shorter inside radius of each cut, accounting for entry/exit lateral travel.
function cutFactor(fork,d,bend) {
  const x = fork.offset(d)
  return 1 / Math.hypot(1-x*bend,(fork.offset(d+1)-fork.offset(d-1))*.5)
}

function newCar(i) {
  return {
    ...instruments(),id:i, name:names[i],
    speed:0, water:0, steer:0, railRub:0, collision:null, brake:false, nitro:false, drift:false, damage:0, landing:0,
    height:0, roll:0, yaw:0, pitch:0, boost:.68, finishTime:null, finished:false,
    lap:1, checkpoint:0, hit:0, jump:false, branch:false, airTime:0, driftTime:0,
    lateral:0, vertical:0, rotation:0, flight:0, recovery:0, gate:0, ramp:null,
    fork:null, combo:0, draft:false, bestLap:null, lapStart:0, score:0,
    wreck:null, wreckCount:0, kills:0, spin:0, wreckRoll:0, shove:null,contact:null,
    totalDrift:0, totalAir:0, finishDistance:null
  }
}

export class Race {
  constructor(track,carStats = {},laps = 2,difficulty = 1,upgrades = {},rivals = []) {
    this.track = track
    this.laps = Math.max(1,Math.floor(laps))
    this.time = 0
    this.traffic=[]
    this.props=track.props.map(site=>({...site,hit:null}))
    this.rails=track.rails.map(site=>({...site,hit:null}))
    this.trafficOffset=0
    this.difficulty = Math.round(clamp(difficulty,0,2))
    // Solo challenges span respawns. Keep the attempt on the race rather
    // than on the car, which gets rebuilt on every recovery.
    this.attempt={car:carStats.index,stock:!upgrades.engine&&!upgrades.grip&&!upgrades.boost,
      resets:0,boosted:false,rolls:0,cuts:0,draft:0,drift:0}
    this.cars = Array.from({length:6},(_,i)=>({...newCar(i),slot:i}))
    const types=['Hypercar','Street Sports','Muscle','Supercar','Track Racing','Concept','Electric']
    const index=carStats.index??Math.max(0,types.indexOf(carStats.type))
    const stock=drivetrain(carStats)
    const player=drivetrain(carStats,0,this.difficulty,upgrades)
    this.specs=this.cars.map(({id})=>{
      if(!id)return player
      const model=rivals[id-1]
      const stats=model??{type:types[(index+id)%types.length],speed:carStats.speed,accel:carStats.accel}
      return matchRival(drivetrain(stats,id,this.difficulty),model?player:stock,this.difficulty,id)
    })
    placeGrid(track,this.cars,this.specs)
    this.top=this.specs[0].top
    this.accel=this.specs[0].accel
    this.control=this.specs[0].grip
    this.goal = this.laps * track.length
    this.finished = false
    this.coastTime = 0
  }

  // All clients use stock specs and break ties by room order.
  multiplayer(players,me,models=[]){
    this.online=true
    this.cars=players.map((p,slot)=>({...p,slot})).sort((a,b)=>+(b.id===me)-+(a.id===me))
      .map((p,i)=>({...newCar(i),player:p.id,slot:p.slot,name:p.name}))
    this.specs=this.cars.map(c=>drivetrain(models[players[c.slot].car]))
    placeGrid(this.track,this.cars,this.specs)
  }

  rev(dt,heldGas){
    if(this.time!==0||this.finished||!(dt>0)||!Number.isFinite(dt))return
    for(const c of this.cars)if(!this.online||!c.id)rev(c,this.specs[c.id],dt,c.id!==0||heldGas)
  }

  recover(car){
    if(!car.id)this.attempt.resets++
    // Reset the panel behind the crash when returning to a checkpoint.
    // Otherwise the next run can drop through the same hole at walking pace.
    const panel=car.wreck?.exit?.panel
    if(panel)panel.hit=null
    const {name,gate,lap,lapStart,checkpoint,bestLap,score,branchesTaken,chargeTime,
      totalDrift,totalAir,kills,wreckCount,rank} = car
    Object.assign(car,newCar(car.id),{
      name,distance:gate,offset:gate===car.grid.distance?car.grid.offset:0,gate,lap,lapStart,checkpoint,bestLap,score,branchesTaken,chargeTime,
      totalDrift,totalAir,kills,wreckCount,rank,
      recovery:1.75,boost:Math.min(.4,car.boost),damage:car.wreck?0:car.damage
    })
  }

  respawn() {
    const car=this.cars[0]
    if(this.finished||car.finished||car.wreck)return
    this.recover(car)
    this.rank()
  }

  wreckCar(c,side,severity,source=null,impactSpeed=c.speed){
    if(c.wreck||c.recovery>0||c.finished||this.finished)return
    severity=clamp(severity,.60,1)
    c.wreck={age:0,duration:2.4,side:Math.sign(side)||1,severity,source,
      speed:c.speed,initialHeight:c.height,stop:1.05+severity*.53}
    c.wreckCount++
    if(source!==null&&source!==c.id&&this.cars[source])this.cars[source].kills++
    c.impactSide=side;c.impactSpeed=impactSpeed;c.hit=1;c.damage=1
    c.flash=0
    c.jump=c.stunt=c.nitro=c.drift=c.draft=false
    c.throttle=c.clutch=c.shift=c.lateral=c.airTime=c.driftTime=0
    c.brake=true;c.shove=null;c.ramp=null
  }

  spinOut(c,dt,coasting=false){
    const w=c.wreck
    w.age=Math.min(w.duration,w.age+dt)
    const u=Math.min(1,w.age/w.stop),decay=(1-u)**2
    const old=c.speed
    c.speed=w.speed*decay
    const d=wrap(c.distance,this.track.length)
    const advance=Math.min((old+c.speed)*.5*dt,Math.max(0,this.track.length-d-.001))
    c.distance+=advance
    c.spin=w.side*twoPi*(.72+w.severity*.67)*(1-(1-u)**3)
    c.yaw*=Math.exp(-8*dt)
    c.wreckRoll=w.side*.39*Math.sin(u*Math.PI*3)*decay
    if(w.exit){
      const landing=tumble(w.exit,dt)
      if(landing){
        c.landingSpeed=landing
        c.landing=1
      }else c.landing=Math.max(0,c.landing-landingDecay*dt)
      c.offset=w.side*(w.exit.origin+w.exit.travel)
    }else this.followLane(c,d,d+advance,dt,-w.side*6*decay)
    c.height=w.initialHeight*Math.max(0,1-u*3)+Math.abs(c.wreckRoll)*.9
    if(w.exit){
      c.wreckRoll=w.exit.roll
      c.height=w.exit.height+Math.abs(Math.sin(c.wreckRoll))*.52
    }
    c.roll*=Math.exp(-9*dt);c.pitch*=Math.exp(-9*dt)
    c.steer=damp(c.steer,0,9,dt);c.hit=Math.max(0,c.hit-1.8*dt)
    c.rpm=damp(c.rpm,0,5,dt);c.slip=decay
    if(!coasting&&w.age>=w.duration-1e-8)this.recover(c)
  }

  railLimit(c,d,main=false){
    const spec=this.specs[c.id]
    // Above the rail or at a missing panel only the tyre's outside
    // edge matters. Body overhang alone isn't a departure.
    if(!c.fork&&!c.recovery&&Math.abs(c.offset)>this.track.width*.5-3&&
      this.rails.some(r=>r.side*c.offset>0&&d>=r.start&&d<r.end&&(r.hit||c.jump&&c.height>1.08))){
      return this.track.width*.5-spec.bodyWidth*.5
    }
    return railLimit(this.track,c,d,spec.bodyLength,spec.bodyWidth,main?null:c.fork)
  }

  contain(c,d){
    if(c.wreck?.exit)return
    const center=c.fork?.offset(d)??0
    const limit=this.railLimit(c,d)
    c.offset=center+clamp(c.offset-center,-limit,limit)
  }

  // During an unpowered slide keep lateral position relative to any fork
  // already chosen, so a spinning car cannot pass through a median.
  followLane(c,from,to,dt,sideSpeed=0){
    const f=c.fork,oldCenter=f?.offset(from)??0
    const local=c.offset-oldCenter
    c.offset=(f?.offset(to)??0)+local+sideSpeed*dt
    if(f&&to>=f.exit){c.branch=false;c.fork=null}
    this.contain(c,to)
  }

  // Rivals anticipate bends, draft and commit to a passing lane. They have
  // the same forces, collisions and route admission rules as the player.
  driveAI(c,d,bend,fork,dt) {
    const {track:t,difficulty:level}=this,id=c.id
    const skill=driverSkill[level]
    const max=t.width/2-1.55
    const player=this.cars[0],gap=c.distance-player.distance
    // Ease off gradually when out of drafting range. No position or
    // velocity corrections, no waiting at the line for a stopped driver.
    const leading=clamp((gap-10)/105,0,1)
    const chasing=clamp((-gap-12)/100,0,1)
    const pace=[.938,.967,.987][level]+id*.006-
      [.13,.109,.055][level]*leading+.082*chasing
    const ahead=clamp(1.18*c.speed,20,110)
    const next=t.curvature(d+ahead*.55),far=t.curvature(d+ahead)
    const peak=Math.max(Math.abs(bend),Math.abs(next),Math.abs(far))
    const limit=Math.sqrt([42,57,78][level]*skill*t.grip/Math.max(.001,peak))
    let goal=Math.min(this.specs[id].top*pace,Math.max(42,limit*pace+15))
    const apex=clamp(next*32,-.59,.59)
    let x=max*(lanes[id]*.54+apex+.11*Math.sin(.011*d+id))
    let leader,nearest=Infinity
    for(const other of this.cars){
      if(other===c||other.finished||other.wreck||c.branch!==other.branch||other.recovery>0)continue
      const gap=other.distance-c.distance
      if(gap<=0||gap>40||gap>=nearest)continue
      if(Math.abs(other.offset-c.offset)<2.32||Math.abs(other.offset-x)<1.98){
        nearest=gap;leader=other
      }
    }
    c.passTimer=Math.max(0,c.passTimer-dt)
    if(leader&&!c.branch){
      const closing=c.speed-leader.speed
      if(nearest<13+Math.max(0,closing)*1.32*skill){
        if(c.passTimer===0){
          const clearance=side=>{
            const lane=leader.offset+side*2.86
            if(Math.abs(lane)>max)return -100
            let score=max-Math.abs(lane)
            for(const other of this.cars)if(other!==c&&other!==leader&&Math.abs(other.distance-c.distance)<15&&Math.abs(other.offset-lane)<2.3)score-=18
            return score
          }
          c.passSide=clearance(1)>clearance(-1)?1:-1
          c.passTimer=(.56+.06*id)/skill
          c.passing=clamp(leader.offset+c.passSide*2.86,-max,max)
        }
        if(nearest<7&&Math.abs(c.offset-leader.offset)<1.75)goal=Math.min(goal,leader.speed-2)
      }else if(closing>0&&level>0)x=leader.offset
    }
    if(c.passTimer>0)x=c.passing
    const lane=c.fork?.offset(d)??0
    const alternative=fork??t.forks.find(f=>f.start>d&&f.start-d<70)
    if(c.branch)x=.15*Math.sin(d*.07+id)
    else if(alternative&&d<alternative.entry){
      const charge=alternative.type==='charge'
      const prefer=charge?(c.boost<.42||id===3):(id+t.forks.indexOf(alternative)+c.lap)%3===0
      if(prefer)x=alternative.side*max
    }else{
      const ramp=t.ramps.find(r=>r.start-d<73&&r.end>=d)
      if(ramp&&(id+c.lap)%2===0)x=ramp.offset
    }
    let urgent=Infinity
    if(!c.branch)for(const other of this.traffic){
      const lane=approaching(t,c,other,1.25*skill)
      if(lane===null)continue
      const gap=gapTo(c,other,t.length)
      if(gap<urgent&&(Math.abs(x-lane)<2.6||Math.abs(c.offset-lane)<2.3)){
        urgent=gap
        x=lane-(Math.sign(lane)||1)*3.6
        if(gap<21&&Math.abs(c.offset-lane)<2.15)goal=Math.min(goal,38)
      }
    }
    // Hold a lane through the overlap instead of cutting immediately
    // back to the apex as soon as the front bumper clears the player.
    if(level<2&&!c.branch&&!player.branch&&!player.wreck&&!player.recovery&&Math.abs(gap)<6&&urgent>28){
      const side=Math.sign(c.offset-player.offset)||Math.sign(lanes[id])
      x=side*Math.max(x*side,player.offset*side+2.6)
    }
    const error=clamp(x,-max,max)+lane-c.offset
    const steer=clamp(error*.25*skill-c.lateral*.032*Math.sqrt(skill)+bend*c.speed*(c.branch?.09:.31),-1,1)
    const attack=leader&&nearest<32*skill&&nearest>9&&c.speed>leader.speed-4
    return {steer,gas:c.speed<goal,brake:c.speed>goal+4,
      drift:peak>.0125&&c.speed>47&&Math.abs(bend)>.006,
      nitro:c.boost>.13&&peak<.0046&&c.speed>47&&!c.branch&&
        (level===2?(attack||Math.sin(d*.022+id)>.51):
          gap<17&&c.speed<goal+1&&(attack||Math.sin(d*.022+id)>(level===0?.93:.81)/skill-chasing*.55))}
  }

  impact(c,amount,side=0,speed=amount*20,applyDrag=true,kind='body') {
    if(c.recovery>0||c.hit>=.28)return
    c.collision={kind,side,speed,time:this.time}
    c.hit=clamp(amount,.36,1)
    c.impactSide=side
    c.impactSpeed=Math.max(0,speed)
    c.damage=clamp(c.damage+.075*c.hit,0,1)
    if(applyDrag)c.speed*=1-.32*c.hit
  }

  stepCar(c,dt,input) {
    if(c.wreck){this.spinOut(c,dt);return}
    const t=this.track, d=wrap(c.distance,t.length)
    const bend=t.curvature(d)
    const fork=t.forks.find(f=>f.start<=d && d<f.end)
    const human=c.id===0
    const cmd=human?input:this.driveAI(c,d,bend,fork,dt)
    c.hit=Math.max(0,c.hit-dt*1.9)
    c.railRub=damp(c.railRub,0,14,dt)
    if(c.collision&&this.time-c.collision.time>.2)c.collision=null
    c.landing=Math.max(0,c.landing-dt*landingDecay)
    c.recovery=Math.max(0,c.recovery-dt)
    if(!c.hit)c.impactSpeed=0
    if(c.shove&&this.time>c.shove.until)c.shove=null
    c.draft=!this.online&&!c.jump&&c.speed>12&&this.cars.some(o=>!o.wreck&&!o.finished&&!o.jump&&o.speed>12&&o.branch===c.branch&&o!==c&&o.distance-c.distance>4&&o.distance-c.distance<24&&Math.abs(o.offset-c.offset)<1.65)
    const center=c.fork?.offset(d)??0
    const spec=this.specs[c.id]
    const velocity=integrate(c,spec,t,cmd,d,bend,dt)
    if(human&&!this.online){
      if(c.nitro)this.attempt.boosted=true
      if(c.draft)this.attempt.draft+=dt
      this.attempt.drift=Math.max(this.attempt.drift,c.driftTime)
    }
    const factor=c.fork?cutFactor(c.fork,d,bend):1
    const advance=velocity*factor*dt
    c.distance+=advance
    if(c.gate<0&&c.distance>=0)c.gate=0
    c.offset+=c.lateral*dt
    const next=d+advance
    if (fork) {
      const shift=fork.offset(next)
      const split=t.width/2-.6
      if (!c.branch && Math.abs(fork.offset(d))<=split && Math.abs(shift)>split && c.offset*fork.side>split-2.48) {
        c.fork=fork
        c.branch=true
        c.branchesTaken++
        c.lateral*=.4
      }
      if (c.branch) {
        if(center!==0) c.offset+=shift-center
        if (next>=(fork.start+fork.end)/2 && Math.abs(shift)<t.width*.37 && (Math.abs(c.offset)<=this.railLimit(c,next,true) || next>=fork.end)) {
          c.branch=false
          c.fork=null
          if(human&&fork.type==='cut')this.attempt.cuts++
          c.score+=fork.type==='charge'?375:250
        }
      }
    }
    strikeProps(this,c,spec,d,next)
    const target=(c.fork?.offset(next)??0)
    const half=this.railLimit(c,next)
    if (Math.abs(c.offset-target)>half) {
      const side=Math.sign(c.offset-target)
      const normal=side*c.lateral
      const pushed=c.shove?.side===side&&c.shove.force>5
      // A glancing scrape remains controllable. A hard lateral hit at race
      // speed, or impact following another car's shove, starts a spin.
      const committed=c.steer*side>.7
      const rail=!c.branch&&!c.recovery&&this.rails.find(r=>r.side===side&&next>=r.start&&next<r.end)
      const vault=c.jump&&c.height>1.08&&normal>1
      const energy=.5*spec.mass*normal**2
      c.offset=target+side*half
      if(rail&&normal>0&&(rail.hit||vault||energy>117000&&c.speed>32)){
        const breaking=!vault&&!rail.hit
        if(breaking){
          rail.hit={time:this.time,d:next,speed:normal}
          this.impact(c,1,side,normal,false,'rail')
        }
        const vy=vault?c.vertical:Math.min(7.2,normal*.37)
        const vx=breaking?Math.sqrt(2*(energy-100000)/spec.mass):normal
        this.wreckCar(c,side,Math.max(.72,normal/18),pushed?c.shove.source:null,normal)
        c.wreck.exit={panel:rail,origin:Math.abs(c.offset),travel:0,vx:clamp(vx,4,13),vy,height:c.height,roll:c.roll,
          omega:-side*Math.min(10.5,3+normal*.47)}
        c.roll=0
        c.wreck.speed*=breaking?.51:.69
        c.speed=c.wreck.speed
        return
      }
      if(!c.jump&&!c.recovery&&(committed&&normal>=12.7&&c.speed>=53||committed&&normal>=9.8&&c.speed>=87||
        normal>=15.5&&c.speed>=33||pushed&&c.speed>=33&&normal>1)){
        this.wreckCar(c,side,(normal+c.speed*.12)/27,pushed?c.shove.source:null,normal)
        return
      }
      if(!c.jump)c.railRub=side*clamp(.36+normal*.11+c.steer*side*.38,0,1)
      if(normal>1.5)this.impact(c,.30+normal*.055,side,normal,true,'rail')
      if(normal>0){
        c.lateral=-side*normal*.38
        c.speed=Math.max(0,c.speed-dt*(c.speed*.58))
      }
    }
    const forkAngle=c.fork?Math.atan2(c.fork.offset(next+1)-c.fork.offset(next-1),2*(1-target*bend)):0
    const heading=Math.atan2(c.lateral,Math.max(9,c.speed))+forkAngle
    c.yaw=damp(c.yaw,heading+c.slipAngle*.88,10,dt)
    this.jump(c,dt,d,next)
    if(this.traffic.length&&c.distance<this.goal)meetTraffic(this,c)
    if(c.wreck)return
    suspension(c,spec,t,next,dt)
    this.contain(c,next)
    if (c.drift){c.score+=c.speed*dt*2;c.totalDrift+=dt}
    // The run-up wraps through the end of the spline, but is not a lap.
    if (c.distance<0)return
    if (c.distance>=this.goal) {
      c.finishTime=this.time-(c.distance-this.goal)/Math.max(velocity,1)
      c.finished=true
      c.bestLap=Math.min(c.bestLap??Infinity,c.finishTime-c.lapStart)
      if(human) this.finished=true
    } else if(c.distance>=c.lap*t.length) {
      c.lap++
      c.checkpoint=0
      c.gate=t.length*(c.lap-1)
      c.bestLap=Math.min(c.bestLap??Infinity,this.time-c.lapStart)
      c.lapStart=this.time
    } else if(c.distance>=(c.lap-1)*t.length+t.checkpoints[c.checkpoint+1]) {
      c.checkpoint++
      c.gate=t.length*(c.lap-1)+t.checkpoints[c.checkpoint]
    }
  }

  jump(c,dt,d,next,coasting=false) {
    const gravity=19.8
    if (!c.jump) {
      const halfBase=this.specs[c.id].base*.5
      // A car skimming the edge with only one wheel on the ramp should
      // not get a full launch, particularly next to a breakable landing rail.
      const halfTrack=this.specs[c.id].track*.5
      if (!c.ramp&&(!coasting||!c.finished)) c.ramp=this.track.ramps.find(r=>
        next+halfBase>=r.start && d<=r.start && Math.abs(c.offset-r.offset)+halfTrack<=r.width/2)
      const r=c.ramp
      if (r) {
        const incline=r.height/(r.end-r.start)
        // The nose rises when the front axle meets the ramp. Only both axles
        // on the ramp give the chassis its full departure angle.
        const front=Math.max(0,next+halfBase-r.start)*incline
        const rear=Math.max(0,next-halfBase-r.start)*incline
        c.height=Math.min(r.height,(front+rear)*.5)
        c.pitch=Math.atan2(front-rear,2*halfBase)
        if (next>=r.end) {
          c.jump=true
          c.vertical=clamp(c.speed*incline,1,11.5)
          c.launchGrade=this.track.grade(r.end)
          c.launchPitch=c.pitch
          c.rotation=c.speed>31?r.roll:0
          c.stunt=!!c.rotation
          c.flight=(c.vertical+Math.sqrt(c.vertical**2+2*gravity*r.height))/gravity
          c.ramp=null
        }
      } else {
        c.height=0
        c.pitch=damp(c.pitch,0,12,dt)
        c.roll=0
      }
      return
    }
    c.airTime+=dt
    if(!coasting)c.totalAir+=dt
    const relativeGrade=c.launchGrade-this.track.grade(next)
    c.height+=dt*(c.vertical+relativeGrade*c.speed-gravity*.5*dt)
    c.vertical-=gravity*dt
    const u=Math.min(1,c.airTime/c.flight)
    c.roll=c.rotation*twoPi*u*u*(3-2*u)
    // Blend back onto the local road tangent before the front axle contacts
    // the road. The dampers carry the remaining dive and rebound on landing.
    const clearance=clamp(c.height/.98,0,1)
    c.pitch=((c.launchPitch??.14)*(1-u)-.155*u+relativeGrade)*clearance**2*(3-2*clearance)
    if(c.height<=0) {
      c.jump=false
      c.stunt=false
      c.landingSpeed=Math.max(0,-c.vertical-relativeGrade*c.speed)
      c.height=c.roll=c.pitch=c.vertical=0
      c.landing=1
      if(!coasting){
        c.boost=Math.min(1,c.boost+(c.rotation?.25:.09))
        if(!c.id&&c.rotation)this.attempt.rolls++
        c.score+=Math.round(100*c.airTime)+(c.rotation?500:0)
      }
      c.airTime=0
    }
  }

  rank() {
    const order=[...this.cars].sort((a,b)=>Number(!!a.retired)-Number(!!b.retired) ||
      (a.finished&&b.finished ? a.finishTime-b.finishTime : b.distance-a.distance) ||
      (this.online?a.slot-b.slot:0))
    order.forEach((c,i)=>c.rank=i+1)
  }

  // The finish camera gets motion without a second race clock. No AI,
  // race ranking, scoring or checkpoint updates occur during this sequence.
  coast(dt){
    if(!this.finished||!(dt>0)||!Number.isFinite(dt))return
    let left=Math.min(dt,3.5-this.coastTime)
    while(left>1e-9){
      const step=Math.min(left,1/120)
      this.coastTime=Math.min(3.5,this.coastTime+step);left-=step
      for(const c of this.cars){
        if(c.wreck){this.spinOut(c,step,true);continue}
        const d=wrap(c.distance,this.track.length),advance=c.speed*step
        c.speed=Math.max(0,c.speed-step*(3.5+c.speed*.15))
        c.distance+=advance
        c.yaw=damp(c.yaw,0,5,step)
        this.followLane(c,d,d+advance,step)
        if(c.finished)c.offset=damp(c.offset,0,2.8,step)
        c.flash=0
        c.nitro=c.drift=c.draft=false
        c.steer=damp(c.steer,0,5,step)
        c.throttle=damp(c.throttle,0,7,step);c.rpm=damp(c.rpm,900,.85,step)
        c.hit=Math.max(0,c.hit-step*1.9);c.landing=Math.max(0,c.landing-step*landingDecay)
        c.loadX=damp(c.loadX,0,6,step);c.loadZ=damp(c.loadZ,-.23,6,step)
        this.jump(c,step,d,d+advance,true)
        suspension(c,this.specs[c.id],this.track,d+advance,step)
      }
    }
    if(this.coastTime>3.5-1e-8)this.coastTime=3.5
    moveTraffic(this.track,this.traffic,this.time+this.trafficOffset+this.coastTime,this.cars[0])
  }

  step(dt,input={}) {
    if(this.finished || !(dt>0) || !Number.isFinite(dt)) return
    if(dt>1/100){
      const n=Math.ceil(dt*120)
      for(let i=0;i<n;i++)this.step(dt/n,input)
      return
    }
    this.time+=dt
    moveTraffic(this.track,this.traffic,this.time+this.trafficOffset,this.cars[0])
    if(this.online){
      // Non-contact race. Remote cars are driven exclusively by network snapshots.
      this.stepCar(this.cars[0],dt,input)
      this.rank()
      return
    }
    const t=this.track
    for(const c of this.cars) {
      if(c.finished) {
        // Slow down beyond the finish gantry, out of the remaining grid's way.
        c.distance+=c.speed*dt
        c.speed=Math.max(0,c.speed-10*dt)
        c.nitro=false
      } else this.stepCar(c,dt,input)
    }
    for(let i=0;i<this.cars.length;i++) {
      const a=this.cars[i]
      if(a.finished || a.wreck || a.recovery>0) continue
      for(let j=i+1;j<this.cars.length;j++) {
        const b=this.cars[j]
        if(a.wreck)break
        if(b.finished || b.wreck || b.recovery>0 || Math.abs(a.height-b.height)>1.2) continue
        const ahead=wrap(a.distance-b.distance+t.length*.5,t.length)-t.length*.5
        const dx=a.offset-b.offset
        const sa=this.specs[a.id],sb=this.specs[b.id]
        const length=(sa.contactLength+sb.contactLength)*.5,width=(sa.contactWidth+sb.contactWidth)*.5
        if(Math.abs(ahead)>length || Math.abs(dx)>width) continue
        const side=dx>0?1:-1
        const back=ahead>0?b:a, front=back===b?a:b
        if (Math.abs(ahead)>length-1.25 && Math.abs(dx)<width-.5) {
          const impact=back.speed-front.speed
          if (impact>0) {
            const ma=this.specs[back.id].mass,mb=this.specs[front.id].mass
            const transfer=impact*ma/(ma+mb)*.67
            if(back.speed>44&&(impact>=28||back.nitro&&impact>14)){
              const side=Math.sign(back.offset-front.offset)||(front.id%2?1:-1)
              front.speed+=transfer
              this.wreckCar(front,side,impact/42,back.id,impact)
              if(impact>45&&!back.nitro)this.wreckCar(back,-side,impact/58,null,impact)
              else this.impact(back,.39,0,impact)
              continue
            }
            if(impact>5){
              this.impact(back,impact*.025,0,impact)
              // The struck driver hears the rear panel without a second impulse.
              front.collision={kind:'rear',side:0,speed:transfer,time:this.time}
            }
            front.speed=Math.min(102,front.speed+transfer)
            back.speed=Math.max(0,front.speed-.6)
          }
          back.distance=Math.max(back.gate,back.distance-(length-Math.abs(ahead)))
        } else {
          const push=(width-Math.abs(dx))*.51
          const relative=(b.lateral-a.lateral)*side
          // Attribute a side strike to the driver moving into the other
          // car. Boost alone cannot turn a parallel rub into a takedown.
          const attacker=-a.lateral*side*sa.mass>b.lateral*side*sb.mass?a:b
          const victim=attacker===a?b:a
          const shoveSide=attacker===a?-side:side
          const massRatio=attacker===a?sa.mass/sb.mass:sb.mass/sa.mass
          const impulse=relative*clamp(Math.sqrt(massRatio),.86,1.16)+(attacker.nitro&&relative>4?2.6:0)
          if(impulse>5&&attacker.speed>29){
            victim.shove={side:shoveSide,source:attacker.id,until:this.time+.74,force:impulse}
            const edge=this.railLimit(victim,wrap(victim.distance,t.length))
            const clearance=edge-shoveSide*(victim.offset-(victim.fork?.offset(wrap(victim.distance,t.length))??0))
            // Leave room for the wall impact to play out near a barrier.
            const threshold=!victim.id&&this.difficulty<2?16:13.7-clamp((attacker.speed-48)*.14,0,4)-victim.damage*1.6
            if(attacker.speed>44&&relative>6&&impulse>=threshold&&(clearance>1.25||impulse>17)){
              this.wreckCar(victim,-shoveSide,impulse/17,attacker.id,relative)
              attacker.lateral=-shoveSide*Math.min(4,impulse*.19)
              this.impact(attacker,.38,shoveSide,relative)
              continue
            }
          }
          if(relative>4){
            this.impact(a,relative*.044,-side,relative)
            this.impact(b,relative*.044,side,relative)
          }
          const share=this.specs[a.id].mass/(this.specs[a.id].mass+this.specs[b.id].mass)
          a.offset+=push*side*2*(1-share)
          b.offset-=push*side*2*share
          this.contain(a,wrap(a.distance,t.length))
          this.contain(b,wrap(b.distance,t.length))
          a.lateral=side*2.4
          b.lateral=-side*2.4
          if(impulse>5&&attacker.speed>29)victim.lateral=shoveSide*Math.min(16,impulse*.86+2)
        }
      }
    }
    this.rank()
    if(this.finished)for(const car of this.cars)car.finishDistance=car.distance
  }
}
