import * as T from 'three'

// Keep the jet and its light/particle emitters on the local exhaust axis.
export function exhaustPoint(jet,out,distance){
  return jet.localToWorld(out.set(0,0,distance))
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
  const tint=new T.Color(color),tip=new T.Color(0x408aff),tone=new T.Color()
  const core=new T.Color(0xff6212),ice=new T.Color(0x85e6ff)
  const indices=[],rings=[],directions=[]
  for(let j=0;j<sides;j++){
    const a=j*2*Math.PI/sides
    directions.push({a,x:Math.cos(a),y:Math.sin(a)})
  }
  let index=0
  for(const [layer,[radius,length,alpha]] of layers.entries()){
    for(let row=0;row<=steps;row++){
      const t=row/steps
      // A dense hot root, the selected flame colour in the middle,
      // then a translucent blue fringe shared by every paint preset.
      if(layer===0)tone.copy(core).lerp(ice,T.MathUtils.smoothstep(t,.18,.63))
      else if(layer===1)tone.copy(tint).lerp(tip,T.MathUtils.smoothstep(t,.1,.88))
      else tone.copy(ice).lerp(tip,T.MathUtils.smoothstep(t,0,.74))
      const z=length*t
      const envelope=layer===0?1:.04+.96*T.MathUtils.smoothstep(z,.105,.34)
      rings.push({layer,t,z,r:radius*(.78+.32*Math.min(1,z*7))*(1-.88*t**2),
        red:tone.r,green:tone.g,blue:tone.b,opacity:alpha*envelope*(1-t**2)**1.28})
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
    jet.userData={tint,power:0,pressure:0,burst:0,flash:0,bore:port[3]??.045,standby:true}
    body.add(jet)
    return jet
  })
  let phase=0,power=0,firing=false,launch=0
  const pulseAt=angle=>Math.max(0,Math.cos(angle))**6
  rgba.setUsage(T.DynamicDrawUsage)
  function update(dt,{nitro,throttle=1,rpm=900,clutch=1,wreck,speed=0,flash=0,jump}){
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
    for(let i=0;i<outlets.length;i++){
      const jet=outlets[i]
      jet.visible=flow>.02
      jet.userData.power=flow
      jet.userData.pressure=pressure
      jet.userData.burst=burst
      jet.userData.flash=flash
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
      const energy=layer===0?1.04+1.8*compression+1.26*pulse:
        layer===1?.91+.56*pulse+.36*compression:1.16+.82*pulse
      const radius=r*(1-(layer===0?.66:layer===1?.26:.08)*compression+.16*pulse)
      const eddy=wave*2.1+layer*2-7*z
      const flame=(.69-.36*t)+.39*Math.sin(eddy)+.83*pulse+1.34*flash
      const turbulence=t*(layer===2?.34:layer===1?.18:.08)
      const alpha=opacity*(layer===0?.74+.26*compression+.16*pulse:layer===2?.72:1)
      for(let j=0;j<sides;j++,vertex++){
        const {a,x,y}=directions[j]
        const flutter=Math.sin(3*a+eddy)+.56*Math.sin(5*a-eddy*1.33)
        const combustion=layer===2?Math.max(0,flame+.49*flutter):1
        const size=radius*(1+turbulence*flutter)
        rgba.setXYZW(vertex,red*energy,green*energy,blue*energy,alpha*combustion)
        const travel=z*(1+.18*turbulence*flutter)
        position.setXYZ(vertex,x*size,y*size,travel)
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
