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
  // Dimensions at a 45 mm outlet. Short transparent combustion envelope,
  // dense luminous gas close to the pipe and ragged secondary flames.
  const layers=[[.035,.35,.88],[.051,.75,.54],[.063,.92,.24]]
  const count=layers.length*sides*(steps+1)
  const position=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const normal=new T.BufferAttribute(new Float32Array(count*3),3)
  const rgba=new T.BufferAttribute(new Float32Array(count*4),4)
  const geometry=new T.BufferGeometry()
  const tint=new T.Color(color),tip=new T.Color(0xffedce),tone=new T.Color()
  const white=new T.Color(0xd3eeff),amber=new T.Color(0xff6515)
  const indices=[],rings=[]
  let index=0
  for(const [layer,[radius,length,alpha]] of layers.entries()){
    for(let row=0;row<=steps;row++){
      const t=row/steps
      if(layer===0)tone.copy(tint).lerp(white,.22+.61*t).multiplyScalar(1.6)
      else if(layer===1)tone.copy(tint).lerp(white,.41*t).multiplyScalar(1.05)
      else tone.copy(amber).lerp(tip,t*t)
      const opacity=alpha*(1-t**2)**1.28
      for(let j=0;j<sides;j++,index++){
        const a=j*2*Math.PI/sides
        const next=j===sides-1?index-j:index+1
        if(row<steps)indices.push(index,next,next+sides,index,next+sides,index+sides)
        normal.setXYZ(index,Math.cos(a),Math.sin(a),0)
        rgba.setXYZW(index,tone.r,tone.g,tone.b,opacity)
        rings.push({t,a,layer,opacity,x:Math.cos(a),y:Math.sin(a),z:length*t,
          r:radius*(.67+.54*Math.sin(4*t))*(1-.78*t),phase:layer*2-17*t})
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
    jet.userData={tint,power:0,flash:0,bend:0,bore:port[3]??.045,standby:true}
    body.add(jet)
    return jet
  })
  let phase=0,power=0,previous,turnRate=0,bend=0
  rgba.setUsage(T.DynamicDrawUsage)
  function update(dt,{nitro,throttle=1,rpm=900,clutch=1,wreck,speed=0,flash=0,jump,
    azimuth,steer=0,slipAngle=0,yaw=0,drift=false}){
    const load=T.MathUtils.clamp(throttle,0,1)
    const target=nitro?(.16+.84*load)*(.26+.74*clutch)*(jump?.36:1):0
    power=T.MathUtils.damp(power,target,nitro?32:24,dt)
    if(wreck||!speed){power=0;flash=0}
    if(power<.02)power=0
    const flow=Math.max(power,.66*flash)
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
    for(const jet of outlets){
      jet.visible=flow>.02
      jet.userData.power=flow
      jet.userData.flash=flash
      jet.userData.bend=curvature
    }
    if(flow<=.02)return
    phase+=dt*(21+rpm*.0043)
    const pulse=.87+.12*Math.sin(phase)+.066*Math.sin(phase*1.61)
    material.opacity=flow*(.68+.12*pulse)+flash*.18
    // Pressure bands and pockets of burning gas advect away from the nozzle.
    for(let i=0;i<count;i++){
      const {t,a,x,y,z,r,phase:lag,layer,opacity}=rings[i],wave=phase+lag
      const flutter=Math.sin(3*a+wave)+.56*Math.sin(5*a-wave*1.33)
      const band=Math.cos(30*z-1.4*Math.sin(phase*.5))
      const combustion=layer===2?Math.max(0,.31+.39*flutter+.3*Math.sin(wave))+flash*1.8:1
      const size=r*(1+t*.31*flutter+.09*band+.12*flash)
      rgba.setW(i,opacity*combustion*(1-.2*band))
      // Bend by gas travel, not row number. The hot core and outer flame
      // coincide where they overlap, with more lag near the tip.
      const travel=z*(1+t*.083*flutter),turn=curvature*travel
      const reach=travel/(1+.5*turn*turn)
      position.setXYZ(i,x*size+.018*t*t*Math.sin(wave*.6)+reach*turn,
        y*size+t*t*(.023+.014*Math.cos(wave*.76)),reach)
    }
    rgba.needsUpdate=position.needsUpdate=true
    for(let i=0;i<outlets.length;i++){
      const jet=outlets[i],diameter=jet.userData.bore/.045
      jet.scale.setScalar(diameter*(.61+.39*flow))
      jet.scale.z=Math.sqrt(diameter)*(.15+.85*flow)*(pulse+.068*Math.sin(phase*.8+i*3)+.22*flash)
    }
  }
  return {outlets,update}
}
