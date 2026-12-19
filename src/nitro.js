import * as T from 'three'

// One dynamic mesh shared between the exhaust tips on a car. Ring vertices
// carry the tint and opacity independently of the pulsing jet length.
export function exhaustJets(body,ports,color,low){
  if(!ports.length)return {outlets:[],update(){}}
  const sides=low?7:12,steps=low?12:32
  const layers=[[.054,.78,.62],[.099,1.56,.46],[.149,1.73,.145]]
  const count=layers.length*sides*(steps+1)
  const position=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  const normal=new T.BufferAttribute(new Float32Array(count*3),3)
  const rgba=new T.BufferAttribute(new Float32Array(count*4),4)
  const geometry=new T.BufferGeometry()
  const tint=new T.Color(color),tip=new T.Color(0xdceeff),tone=new T.Color()
  const indices=[],rings=[]
  let index=0
  for(const [layer,[radius,length,alpha]] of layers.entries()){
    for(let row=0;row<=steps;row++){
      const t=row/steps
      tone.copy(tint).lerp(tip,layer===0?.01+.18*t:.78*t*t*t)
      const opacity=alpha*(1-t**2)**1.28
      for(let j=0;j<sides;j++,index++){
        const a=j*2*Math.PI/sides
        const next=j===sides-1?index-j:index+1
        if(row<steps)indices.push(index,next,next+sides,index,next+sides,index+sides)
        normal.setXYZ(index,Math.cos(a),Math.sin(a),0)
        rgba.setXYZW(index,tone.r,tone.g,tone.b,opacity)
        rings.push({t,a,x:Math.cos(a),y:Math.sin(a),z:length*t,
          r:radius*(.74+.43*Math.sin(4*t))*(1-.82*t),phase:layer*2-22*t})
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
    jet.userData={tint,power:0}
    body.add(jet)
    return jet
  })
  let phase=0,power=0
  function update(dt,{nitro,throttle=1,rpm=900,clutch=1,wreck,speed}){
    const target=nitro?(.31+.69*throttle)*(.35+.65*clutch):0
    power=T.MathUtils.damp(power,target,nitro?31:18,dt)
    if(wreck||speed===0||power<.02)power=0
    for(const jet of outlets){
      jet.visible=power>0
      jet.userData.power=power
    }
    if(!power)return
    phase+=dt*(24+rpm*.005)
    const pulse=.91+.12*Math.sin(phase)+.065*Math.sin(phase*1.61)
    material.opacity=power*pulse
    for(let i=0;i<count;i++){
      const {t,a,x,y,z,r,phase:lag}=rings[i],wave=phase+lag
      const flutter=Math.sin(3*a+wave)+.57*Math.sin(5*a-wave*1.3)
      const size=r*(1+t*.33*flutter+.1*Math.sin(wave))
      position.setXYZ(i,x*size+.038*t*t*Math.sin(wave*.6),
        y*size+t*t*(.079+.027*Math.cos(wave*.76)),z*(1+t*.057*flutter))
    }
    position.needsUpdate=true
    for(let i=0;i<outlets.length;i++){
      const jet=outlets[i]
      jet.rotation.z=.25*Math.sin(phase+i*2)
      jet.scale.setScalar(.58+.42*power)
      jet.scale.z=power*(pulse+.085*Math.sin(phase*.8+i*3))
    }
  }
  return {outlets,update}
}
