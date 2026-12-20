import * as T from 'three'

// A point along the same curved axis used by all three combustion layers.
// The first derivative at the outlet always points straight out of the pipe.
export function exhaustPoint(jet,out,distance,lift=0){
  const turn=jet.userData.bend*distance
  const reach=distance/(1+.5*turn*turn)
  return jet.localToWorld(out.set(reach*turn,lift,reach))
}

// One dynamic mesh shared between the exhaust tips on a car. Ring vertices
// carry the tint and opacity independently of the pulsing jet length.
export function exhaustJets(body,ports,color,low){
  if(!ports.length)return {outlets:[],update(){}}
  const sides=low?7:12,steps=low?12:32
  // At a 45 mm outlet: incandescent cells, tinted jet, entrained fuel.
  const layers=[[.031,.58,.84],[.043,.79,.44],[.054,1.035,.46]]
  const count=layers.length*sides*(steps+1)
  const position=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const normal=new T.BufferAttribute(new Float32Array(count*3),3)
  const rgba=new T.BufferAttribute(new Float32Array(count*4),4)
  const geometry=new T.BufferGeometry()
  const tint=new T.Color(color),tip=new T.Color(0xffedce),tone=new T.Color()
  const white=new T.Color(0xf5fbff),amber=new T.Color(0xff771c)
  const indices=[],rings=[],directions=[]
  for(let j=0;j<sides;j++){
    const a=j*2*Math.PI/sides
    directions.push({a,x:Math.cos(a),y:Math.sin(a)})
  }
  let index=0
  for(const [layer,[radius,length,alpha]] of layers.entries()){
    for(let row=0;row<=steps;row++){
      const t=row/steps
      if(layer===0)tone.copy(tint).lerp(white,.28+.66*Math.min(1,t*6))
      else if(layer===1)tone.copy(tint).lerp(white,.36*t)
      else tone.copy(amber).lerp(tip,t**4)
      const z=length*t
      rings.push({layer,t,z,r:radius*(.78+.32*Math.min(1,z*7))*(1-.88*t**2),
        red:tone.r,green:tone.g,blue:tone.b,opacity:alpha*(1-t**2)**1.28})
      for(let j=0;j<sides;j++,index++){
        const next=j===sides-1?index-j:index+1
        if(row<steps)indices.push(index,next,next+sides,index,next+sides,index+sides)
        normal.setXYZ(index,directions[j].x,directions[j].y,0)
      }
    }
  }
  geometry.setIndex(indices)
  geometry.setAttribute('position',position)
  geometry.setAttribute('normal',normal)
  geometry.setAttribute('color',rgba)
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,0,1.1),1.25)
  const material=new T.MeshBasicMaterial({vertexColors:true,transparent:true,
    side:T.DoubleSide,forceSinglePass:true,depthWrite:false,blending:T.AdditiveBlending})
  const outlets=ports.map(port=>{
    const jet=new T.Mesh(geometry,material)
    jet.position.fromArray(port)
    jet.visible=false
    jet.userData={tint,power:0,pressure:0,burst:0,flash:0,bend:0,bore:port[3]??.045,standby:true}
    body.add(jet)
    return jet
  })
  let phase=0,power=0,previous,turnRate=0,bend=0,firing=false,launch=0
  const pulseAt=angle=>Math.max(0,Math.cos(angle))**6
  rgba.setUsage(T.DynamicDrawUsage)
  function update(dt,{nitro,throttle=1,rpm=900,clutch=1,wreck,speed=0,flash=0,jump,
    azimuth,steer=0,slipAngle=0,yaw=0,drift=false}){
    const load=T.MathUtils.clamp(throttle,0,1)
    const target=nitro?(.16+.84*load)*(.26+.74*clutch)*(jump?.36:1):0
    power=T.MathUtils.damp(power,target,nitro?32:24,dt)
    if(wreck||!speed){power=0;flash=0}
    if(power<.02)power=0
    const flow=Math.max(power,.66*flash)
    const boosting=!!nitro&&flow>.02
    if(boosting&&!firing){
      phase=0
      launch=1
    }else{
      phase+=dt*(17+rpm*.0027)
      launch=boosting?launch*Math.exp(-15*dt):0
    }
    firing=boosting
    const burst=flow>.02?Math.min(1,Math.max(launch,flash,power*pulseAt(phase))):0
    const pressure=flow>.02?Math.min(1,.82*flow+.18*burst):0
    // A right turn decreases the world Y rotation. Hot gas emitted a moment
    // ago trails towards the previous heading, even on a banked road or
    // under countersteer. Unwrap the angle before differentiating.
    if(!speed||wreck||dt>.25){
      bend=turnRate=0
    }else if(dt>0){
      const delta=previous===undefined||azimuth===undefined?0:previous-azimuth
      const rate=Math.atan2(Math.sin(delta),Math.cos(delta))/dt
      turnRate=T.MathUtils.damp(turnRate,T.MathUtils.clamp(rate,-2,2),18,dt)
      const slip=drift?yaw:slipAngle
      const sweep=(jump?0:.42*steer)+.34*turnRate+slip
      const wind=T.MathUtils.smoothstep(speed,3,43)
      bend=T.MathUtils.damp(bend,.73*wind*Math.tanh(sweep/.73),14,dt)
    }
    previous=azimuth
    const curvature=bend*(.34+.66*flow)
    for(let i=0;i<outlets.length;i++){
      const jet=outlets[i]
      jet.visible=flow>.02
      jet.userData.power=flow
      jet.userData.pressure=pressure
      jet.userData.burst=burst
      jet.userData.flash=flash
      jet.userData.bend=curvature
      if(!jet.visible)jet.userData.vapor=0
    }
    if(flow<=.02)return
    material.opacity=Math.min(1,.86*flow+.14*burst)
    // Expansion fans form a chain of bright compressed throats. Space
    // the cells by gas load and advect the ignition pulses through them.
    const frequency=2*Math.PI/(.15+.044*flow)
    let vertex=0
    for(let row=0;row<rings.length;row++){
      const {layer,t,z,r,red,green,blue,opacity}=rings[row]
      const wave=phase-7.2*z,pulse=pulseAt(wave)*power
      const throat=.5-.5*Math.cos(frequency*z-.32*Math.sin(wave)*Math.min(1,8*z))
      const compression=throat*throat*pressure
      const energy=layer===0?1.07+2.2*compression+1.26*pulse:
        layer===1?1.05+.72*pulse+.52*compression:1.62+1.12*pulse
      const radius=r*(1-(layer===0?.66:layer===1?.26:.08)*compression+.16*pulse)
      const eddy=wave*2.1+layer*2-7*z
      const drift=.018*z*z*Math.sin(eddy*.6),rise=z*z*(.029+.018*Math.cos(eddy*.76))
      const flame=(.24+.52*t)+.39*Math.sin(eddy)+.83*pulse+1.34*flash
      const turbulence=t*(layer===2?.34:layer===1?.18:.08)
      const alpha=opacity*(layer===0?.49+.51*compression+.27*pulse:layer===2?.32+.68*Math.min(1,z*2):1)
      for(let j=0;j<sides;j++,vertex++){
        const {a,x,y}=directions[j]
        const flutter=Math.sin(3*a+eddy)+.56*Math.sin(5*a-eddy*1.33)
        const combustion=layer===2?Math.max(0,flame+.49*flutter):1
        const size=radius*(1+turbulence*flutter)
        rgba.setXYZW(vertex,red*energy,green*energy,blue*energy,alpha*combustion)
        // All three layers bend along the same path as the vapor.
        const travel=z*(1+.18*turbulence*flutter),turn=curvature*travel
        const reach=travel/(1+.5*turn*turn)
        position.setXYZ(vertex,x*size+drift+reach*turn,y*size+rise,reach)
      }
    }
    rgba.needsUpdate=position.needsUpdate=true
    for(let i=0;i<outlets.length;i++){
      const jet=outlets[i],diameter=jet.userData.bore/.045
      jet.scale.setScalar(diameter*(.61+.39*flow))
      jet.scale.z=Math.sqrt(diameter)*(.15+.85*flow)*(.96+.2*burst+.05*Math.sin(phase*1.6+i*3))
    }
  }
  return {outlets,update}
}
