import {upgradeFactors} from './career.js'
import {tr} from './i18n.js'
// SI units. The course-following assist rotates the frame of reference. The
// tyre model still governs velocity relative to that frame and outward slip.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const saturate=x=>clamp(x,0,1)
const damp=(a,b,k,dt)=>a+(b-a)*(-Math.expm1(-k*dt))
const G=9.81
export const landingDecay=3.6
const specs={
  // curb mass, static front fraction, centre height, drag area, downforce area
  Hypercar:[1430,.44,.44,.66,1.16],
  'Street Sports':[1320,.53,.5,.65,.54],
  Muscle:[1740,.56,.54,.84,.39],
  Supercar:[1490,.46,.47,.69,.89],
  'Track Racing':[1240,.47,.43,.79,1.82],
  Concept:[1510,.45,.46,.57,1.25],
  Electric:[1915,.48,.41,.55,.78]
}
export function drivetrain(stats={},id=0,difficulty=1,upgrades={}){
  const type=stats.type??'Hypercar'
  const [mass,front,cg,cd,cl]=stats.dynamics??specs[type]??specs.Hypercar
  const tune=upgradeFactors(id?null:upgrades)
  const top=(53+.327*(stats.speed??90))*tune.speed
  const accel=(4.6+.112*(stats.accel??90))*tune.accel
  const grip=id?.968+.013*id:(.637+.0044*(stats.handling??90))*tune.handling
  const base=(stats.axles?stats.axles[1]-stats.axles[0]:1.2)*(stats.length??4.6)*.5
  return {mass,front,cg,base,contactLength:stats.compact?stats.length:4.4,contactWidth:stats.compact?stats.width:1.95,
    bodyLength:stats.length??4.6,bodyWidth:stats.width??1.98,
    gears:stats.gears??defaultGears,track:stats.tracks?(stats.tracks[0]+stats.tracks[1])/2:(stats.width??1.98)*.84,cd,cl,top,accel,grip,
    boostForce:15.2*tune.force,boostDrain:.30*tune.drain,
    electric:type==='Electric', spring:(type==='Track Racing'?21.8:18.4)*Math.sqrt(1430/mass)}
}
export function instruments(){
  return {flash:0,popDelay:0,popCount:0,throttle:0,rpm:900,gear:1,shift:0,slip:0,traction:1,impactSpeed:0,impactSide:0,
    suspension:[0,0,0,0],springSpeed:[0,0,0,0],wheelLoad:[0,0,0,0],loadX:0,loadZ:0,
    tireAngle:0,stunt:false,heave:0,drag:0,downforce:0,slide:0,slipAngle:0,steerAngle:0,
    frontSlip:0,rearSlip:0,branchesTaken:0,chargeTime:0,
    passing:0,passTimer:0,passSide:0,brakePressure:0,
    launch:null,wheelspin:0,pedal:0,matched:false,shiftDuration:.158,landingSpeed:0,
    clutch:0,shiftDirection:0,shiftFrom:1,launchGrade:0,launchPitch:0}
}

// Road speed at 8100 rpm, as a fraction of the unboosted top speed.
const defaultGears=[0,.196,.311,.443,.58,.734,.91,1.245]
export const launchWindow=[.52,.79]
export const shiftStart=.79
const ease=x=>x*x*(3-2*x)
export function rev(c,s,dt,gas){
  c.pedal=saturate(Number(gas||0))
  c.throttle=damp(c.throttle,c.pedal,gas?6:8,dt)
  c.clutch=0
  c.rpm=damp(c.rpm,s.electric?0:900+c.throttle*3430,gas?8:6,dt)
}
// Use the same windows for instrument prompts and clutch engagement.
function launchBand(c,s){
  const ratio=s.electric?c.throttle:(c.rpm-900)/3430
  return ratio<launchWindow[0]?-1:ratio>launchWindow[1]?1:0
}
function canLift(c,s){
  return !s.electric&&!c.shift&&!c.brake&&!c.jump&&c.gear<s.gears.length-1&&
    c.throttle>.7&&c.speed>=s.top*s.gears[c.gear]*shiftStart
}
export function shiftCue(c,s,countdown,touch=false,gasKeys='W / ↑'){
  if(countdown){
    const zone=launchBand(c,s)
    return zone<0?tr('NHẤP GA')+(touch?'':'  •  '+gasKeys):zone>0?tr('NHẢ BỚT GA'):tr('GIỮ NHỊP  •  SẴN SÀNG')
  }
  if(c.jump||c.wreck||c.brake)return ''
  if(c.wheelspin>.18)return tr('TRƯỢT BÁNH  •  GIẢM GA')
  if(c.matched&&c.shift)return tr('VÀO GA')
  return canLift(c,s)?tr('NHẢ GA  •  SỐ')+' '+(c.gear+1):''
}
function shift(c,s,dt,pedal){
  const manual=c.id===0
  const lift=manual&&canLift(c,s)&&c.pedal>.65&&pedal<.35
  c.pedal=pedal
  if(manual&&c.launch===null){
    c.launch=launchBand(c,s)
  }
  const speed=c.speed,gears=s.gears
  c.shift=Math.max(0,c.shift-dt/c.shiftDuration)
  if(!s.electric&&!c.jump&&c.shift===0){
    const old=c.gear
    // Load-dependent shift points with downshift hysteresis. Only one
    // ratio can engage per shift, even under hard downhill braking.
    const point=.69+.27*c.throttle+(c.nitro?.035:0)
    const down=.52+.25*c.throttle+.13*c.brakePressure
    if(!c.brake&&c.gear<gears.length-1&&(lift||speed>gears[c.gear]*s.top*point))c.gear++
    else if(c.gear>1&&speed<gears[c.gear-1]*s.top*down)c.gear--
    if(c.gear!==old){
      c.shiftFrom=old
      c.shiftDirection=Math.sign(c.gear-old)
      c.matched=lift&&c.shiftDirection>0
      c.shiftDuration=c.shiftDirection<0?.134:c.matched?.154:manual&&c.throttle>.9?.174:.158
      c.shift=1
    }
  }
  const progress=1-c.shift,cut=Math.sin(progress*Math.PI)**2
  const engage=ease(saturate((progress-.1)/.68))
  const range=gears[c.gear]+(gears[c.shiftFrom]-gears[c.gear])*(1-engage)
  const rpm=8100*speed/(s.top*(s.electric?1.23:range))
  const launch=c.gear===1?1-ease(saturate((speed-2)/6)):0
  const idle=900+c.throttle*launch*3150
  const blip=c.shiftDirection<0?710*cut:0
  const target=s.electric?rpm:c.jump?900+c.throttle*7500:Math.max(idle,rpm+blip)
  c.rpm=clamp(damp(c.rpm,target,c.jump?4:23,dt),s.electric?0:900,8500)
  const grab=s.electric?1:.55+.45*ease(saturate((speed+.0017*(c.rpm-900))/6))
  c.clutch=grab*(1-(c.matched?.21:manual&&c.shiftDirection>0?.79:.63)*cut)
  if(manual){
    // Resolve excess torque as tyre slip until the wheels catch up.
    const low=1-ease(saturate(speed/10))
    const excess=saturate((c.throttle-.75)*4)
    const spin=c.launch===0?0:excess*low*(c.launch===1?.41:.32)
    c.wheelspin=damp(c.wheelspin,c.jump?0:spin,spin>c.wheelspin?14:9,dt)
    c.clutch*=1-c.wheelspin
    if(speed>10||c.brake||!pedal&&c.throttle<.1)c.launch=-1
  }
}

// Independent damped corner springs. The left wheels bear more weight on a
// right turn and braking loads the front. A crest unloads all four corners.
export function suspension(c,s,track,d,dt){
  const v=c.speed
  const crest=clamp((track.grade(d+4)-track.grade(d-4))*v*v/8,-7,9)
  // A triangular landing pulse returns the lost normal momentum over the
  // suspension settling interval. Integrating 2/T * (1-t/T) gives unity.
  const impact=2*landingDecay*(c.landing||0)*(c.landingSpeed||0)
  const weight=c.jump?0:s.mass*(G+crest+impact)+c.downforce
  const foreAft=s.mass*c.loadZ*G*s.cg/s.base
  const lateral=s.mass*c.loadX*G*s.cg/s.track
  // Split the available normal force before clamping at wheel lift. Simply
  // clipping each negative wheel independently creates weight on a crest.
  const frontLoad=clamp(weight*s.front-foreAft,0,weight)
  const leftShift=clamp(lateral,-weight*.5,weight*.5)
  const frontShift=clamp(leftShift*s.front,
    Math.max(-frontLoad*.5,leftShift-(weight-frontLoad)*.5),
    Math.min(frontLoad*.5,leftShift+(weight-frontLoad)*.5))
  const omega=s.spring
  for(let i=0;i<4;i++){
    const front=i<2,side=i%2?1:-1
    const axle=front?s.front:1-s.front
    const staticLoad=s.mass*G*axle*.5
    const load=front?frontLoad*.5-side*frontShift:(weight-frontLoad)*.5-side*(leftShift-frontShift)
    c.wheelLoad[i]=Math.max(0,load)
    const excess=c.wheelLoad[i]/staticLoad-1
    // Progressive bump stops and stronger rebound damping after compression.
    const compression=.052*excess/(1+.24*Math.max(0,excess-1))
    const road=d+(front?1:-1)*s.base*.5
    const corrugation=.0029*Math.sin(road*.98+side)+.0016*Math.cos(road*1.82+side*.4)
    const target=c.jump?-.092:clamp(compression+corrugation,-.093,.13)
    const spring=c.suspension[i],velocity=c.springSpeed[i]
    const damping=velocity>0?1.22:1.64
    const next=velocity+dt*((target-spring)*omega*omega-damping*omega*velocity)
    const travel=spring+next*dt
    c.suspension[i]=clamp(travel,-.1,.13)
    c.springSpeed[i]=travel===c.suspension[i]?next:0
  }
  c.heave=(c.suspension[0]+c.suspension[1]+c.suspension[2]+c.suspension[3])*.25
}

export function integrate(c,s,track,cmd,d,bend,dt){
  const v=c.speed,turn=clamp(cmd.steer||0,-1,1)
  const manual=c.id===0
  const left=c.jump?0:(track.waterAt?.(d,c.offset-s.track*.5)??0)
  const right=c.jump?0:(track.waterAt?.(d,c.offset+s.track*.5)??0)
  const water=c.water=(left+right)*.5
  const roadGrip=track.grip*s.grip*(manual?.86:1)*(1-water*.32)
  c.steer=damp(c.steer,turn,(turn?10.8:8.9)*Math.sqrt(s.grip),dt)
  c.brake=!!cmd.brake
  const pedal=c.brake?0:saturate(Number(cmd.gas||0))
  // During a matched handoff the transmission carries torque across the
  // clutch overlap. A longer lift still closes the throttle normally.
  const handoff=!c.brake&&!c.jump&&c.matched&&c.shift>0
  const target=handoff?Math.max(pedal,c.throttle):pedal
  c.throttle=damp(c.throttle,target,target>c.throttle?(handoff?32:10):16,dt)
  c.brakePressure=damp(c.brakePressure,c.brake?1:0,20,dt)
  c.drift=!!cmd.drift&&v>16&&!c.jump&&(Math.abs(c.steer)>.12||Math.abs(bend)>.003)
  c.driftTime=c.drift?c.driftTime+dt:0
  c.slide=damp(c.slide,c.drift?1:0,c.drift?6.7:5.4,dt)
  const boosted=c.nitro, shifting=c.shift>0
  c.nitro=!!cmd.nitro&&!(c.contact&&c.hit>.12)&&c.boost>(c.nitro?0:.085)&&!c.brake&&v>3
  const charging=c.fork?.type==='charge'&&v>3
  const gain=(c.drift?.19:c.jump?.12:c.draft?.1:.008*saturate(v/12))+(charging?.215:0)
  c.boost=clamp(c.boost+dt*(gain-(c.nitro?s.boostDrain:0)),0,1)
  if(charging)c.chargeTime+=dt
  shift(c,s,dt,pedal)

  // Discrete combustion events live on the physics clock. A render frame can
  // span several ticks, so audio observes a counter and light uses a decay.
  c.popDelay=Math.max(0,c.popDelay-dt)
  c.flash*=Math.exp(-dt*25)
  if(!s.electric&&!c.jump&&!c.recovery&&v>5){
    const cut=boosted&&(!c.nitro||!shifting&&c.shift>0)
    const load=c.throttle*saturate(c.rpm/6500)
    const onset=!boosted&&c.nitro
    if((cut&&c.rpm>3100)||(onset&&c.throttle>.18)||(c.nitro&&load>.57&&c.popDelay===0)){
      c.popCount++
      c.flash=cut?.94:onset?.77:.28+.27*load
      c.popDelay=.19+.18*(1-load)+.13*(1+Math.sin(c.popCount*17.2+c.id))
    }
  }

  // Aerodynamic drag and downforce use the same dynamic pressure. Engine
  // output tapers at speed, with shift cuts and a short traction-limited launch.
  const pressure=.5*1.225*v*v
  c.drag=pressure*s.cd*(c.draft?.56:1)
  c.downforce=c.jump?0:pressure*s.cl
  const gripLoad=(G+c.downforce/s.mass)*roadGrip
  const torque=s.electric?1:1.05-.16*((c.rpm-5650)/4600)**2
  const drive=s.mass*s.accel*c.throttle*torque*(1-.52*clamp((v/s.top)**2,0,1))*c.clutch
  const brake=s.mass*c.brakePressure*25
  const resistance=c.drag+s.mass*(.16+3.3*(1-c.throttle)+track.grade(d)*G+water*Math.min(12,.004*v*v))
  const traction=gripLoad*1.58*s.mass
  const thrust=clamp(drive-brake,-traction*1.63,traction)
  const boostForce=c.nitro?s.mass*s.boostForce*(.38+.62*c.throttle)*(.58+.42*c.clutch):0
  const longitudinal=(c.jump?boostForce-c.drag:thrust+boostForce-resistance)/s.mass
  const cap=s.top+(c.nitro?23:0)
  const a=longitudinal-Math.max(0,v-cap)*3.5-c.slide*4.65
  c.speed=clamp(v+a*dt,0,cap+Math.max(0,v-cap-dt*7.5))
  c.loadZ=damp(c.loadZ,clamp((c.speed-v)/(dt*G),-2.4,1.65),12,dt)

  const center=c.fork?.offset(d)??0
  // Players keep their line across the full width of a fork. Only bots
  // receive a correction toward their chosen lane.
  const assist=manual||turn?0:clamp((center-c.offset)*(c.branch?1.7:.48),-2.95,2.95)*Math.min(1,v/7)
  const commanded=c.steer*Math.min(v*.47,13.5*s.grip)*(1+(manual?0:.14)*c.slide)*(c.branch?.52:1)
  const steerAngle=Math.atan2(commanded+assist,Math.max(v,9))
  const bodyAngle=Math.atan2(c.lateral,Math.max(v,9))
  c.steerAngle=steerAngle
  // Combined-slip friction ellipse. The assist carries a portion of the
  // centripetal demand, leaving the driver control over corner exit lines.
  const fraction=clamp(thrust/(traction*(manual?1.38:1.75)),-.91,.85)
  const available=gripLoad*Math.sqrt(1-fraction*fraction)
  const demand=v*v*bend
  const over=Math.max(0,Math.abs(demand)-(manual?c.branch?.50:.22:2.1)*available)
  const saturation=manual?saturate(over/(available*3.2)):0
  const slideDirection=Math.sign(c.steer||bend)
  const oversteer=c.slide*slideDirection*.35
  c.frontSlip=steerAngle-bodyAngle
  c.rearSlip=oversteer-bodyAngle*(manual?.38:.24)+Math.sign(bend)*Math.min(.28,over*(manual?.0042:.0028))
  c.slipAngle=damp(c.slipAngle,c.rearSlip,8,dt)
  const scrub=clamp(c.wheelspin*1.38+Math.abs(c.slipAngle)*2.56+Math.abs(c.frontSlip)*.64+Math.max(0,drive/traction-1),0,1)
  c.slip=damp(c.slip,c.jump?0:scrub,10,dt)
  c.traction=c.jump?0:clamp(1-c.slip*.48-Math.abs(fraction)*.16,.25,1)
  // Cornering load continues to push the car out even when steering is
  // released. Weaker tyres take longer to arrest that motion. A drift
  // also costs lateral grip, so holding the handbrake cannot auto-turn.
  const push=manual?.325/Math.max(.55,roadGrip**1.45):.116
  // Low grip also slows the lateral response. A fixed slip limit would
  // make a saturated wet tyre run tighter than a dry one at the same speed.
  const slipLimit=manual?10.75+16*clamp(.795-roadGrip,0,.2):11.5
  const driftOut=Math.sign(bend)*Math.min(slipLimit,over*push)*(1-c.slide*(manual?.035:.66))*(c.branch?(manual?.27:.24):1)
  const desired=commanded+assist-driftOut
  const steerForce=Math.max(8,available*3.6)*(1-.2*c.slide)
  // Releasing the wheel lets existing sideslip run out more slowly.
  const responseRate=manual?(turn?9.1:2.02)*(1-.14*saturation):8.7
  // Let moderate slip persist but keep sustained scrub below the tyre's
  // lateral slip limit. Runaway slip can otherwise cause a respawn loop.
  const damping=manual&&!turn&&!c.jump ? .66+.34*saturate((Math.abs(c.lateral)-6)/6) : 1
  const response=(desired-c.lateral*damping)*(c.jump?1.2:responseRate*roadGrip*(1-.43*c.slide))
  const lateralForce=clamp(response,-steerForce,steerForce)
  // Unequal drag on the tyres pulls toward the submerged side.
  c.lateral+=(lateralForce+(right-left)*Math.min(6,.002*v*v))*dt
  if(v<.01)c.lateral=0
  c.loadX=damp(c.loadX,c.jump?0:clamp((demand*.31+lateralForce*.4)/G,-1.45,1.45),8,dt)
  c.tireAngle=damp(c.tireAngle,clamp(Math.atan(s.base*bend)+steerAngle*.65-oversteer*.43,-.56,.56),15,dt)
  return Math.sqrt(Math.max(0,c.speed*c.speed-c.lateral*c.lateral))
}
