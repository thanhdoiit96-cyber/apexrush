import * as T from 'three/webgpu'
import {parts} from './driver.js'
import {racingCuffs} from './driverTrim.js'

const {clamp,damp}=T.MathUtils
const v=(...p)=>new T.Vector3(...p)

// One eye rig for the imported EV interiors and the competition cabin.
// Acceleration values come from the same sprung-body model as the suspension.
export function driverOptics(pilot,spec,id,inTunnel=()=>0){
 const night=id===0||id===2
 const cabin=!!spec.suv
 const point=v(),up=v(),look=v()
 let yaw=0,side=0,pitch=0,travel=0,roll=0,last=-1
 const pane=windscreen(pilot,spec,id)
 const sleeves=racingCuffs(pilot)
 return (camera,c,active,time,shake,dt=.016)=>{
  if(pane.visible!==active)sleeves(active)
  pane.visible=active
  if(!active){last=-1;return}
  const tunnel=inTunnel(c.distance)||0
  const step=clamp(dt,0,.08)
  const snap=last<0||time<last||time-last>.5
  const blend=(x,y,k)=>snap?y:damp(x,y,k,step)
  const lateral=clamp(c.loadX||0,-1.45,1.45)
  const longitudinal=clamp(c.loadZ||0,-1.7,1.3)
  // The road rotates with the sprung chassis. Turn into an apex, but look
  // through a slide toward travel rather than following the tail.
  const slip=(c.yaw||0)-Math.atan2(c.lateral||0,Math.max(9,c.speed))
  yaw=blend(yaw,clamp(c.steer*.094-slip*.36,-.19,.19),7.5)
  side=blend(side,-.023*lateral,6)
  roll=blend(roll,-.024*lateral,6)
  pitch=blend(pitch,longitudinal*.014-(c.landing||0)*.036,10)
  travel=blend(travel,longitudinal*.018,8)
  pilot.updateWorldMatrix(true,false)
  const world=pilot.matrixWorld
  point.set((cabin?.034:0)+side,(cabin?.009:-.018)+shake*.17-(c.landing||0)*.013,
   (cabin?-.06:.065)+travel)
  camera.position.copy(point.applyMatrix4(world))
  camera.up.copy(up.set(roll,1,0).transformDirection(world))
  const portrait=clamp((1-camera.aspect)*1.5,0,1)
  look.set((cabin?.065:0)+yaw,(cabin?-.204:-.16)-portrait*.035+pitch,-1)
  camera.lookAt(look.transformDirection(world).add(camera.position))
  pane.update(step,tunnel,c.speed,snap)
  last=time
  return night?.73:.98-.32*tunnel
 }
}

// A small premultiplied-looking highlight and dark meniscus for each bead.
// The windshield faces the driver and uses the same coordinates as the blades.
function beadTexture(){
 const n=32,data=new Uint8Array(n*n*4)
 for(let i=0;i<n*n;i++){
  const x=(i%n+.5)/16-1,y=((i>>5)+.5)/16-1
  const r=Math.hypot(x,y)
  const glint=Math.exp(-29*((x+.23)**2+(y-.48)**2))
  const rim=Math.exp(-80*(r-.76)**2)
  const bright=clamp(.4-y*.61+glint,0,1)
  const alpha=clamp(.08+glint+rim*(.73-Math.abs(x)*.35),0,1)*clamp((1-r)*6,0,1)
  data.set([30+bright*213,39+bright*213,51+bright*204,255*alpha],i*4)
 }
 const t=new T.DataTexture(data,n,n)
 t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter
 t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true
 return t
}

const bladeLength=.686
function windscreen(pilot,spec,id){
 const wet=id===0||id===7||id===2
 const pane=new T.Group()
 pane.name='Windshield'
 pane.visible=false
 pane.rotation.x=.78
 pane.position.set(-pilot.position.x,spec.suv?-.211:-.218,spec.suv?-1.155:-.972)
 pilot.add(pane)
 const hardware=parts()
 hardware.bar(0x111924,v(.015,0,.008),v(.354,.018,.016),.008,.005)
 hardware.bar(0x353c43,v(.18,.007,.013),v(.37,.01,.013),.003)
 hardware.bar(0x141820,v(.123,0,0),v(bladeLength,0,0),.007,.005)
 hardware.bar(0x323841,v(.18,.002,.004),v(.56,.002,.004),.003,.002)
 hardware.oval(0x192127,.36,.001,.006,.034,.009,.011)
 const blade=hardware.mesh(pane,'Windshield wiper',new T.MeshStandardMaterial({vertexColors:true,roughness:.61}))
 const second=blade.clone()
 pane.add(second)
 const pitch=Math.min(.73,spec.width*.335)
 blade.position.set(-pitch,.006,0)
 second.position.set(0,0,0)
 if(!wet){pane.update=()=>{};return pane}
 let seed=314
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const count=id===0?1650:id===7?960:510
 const beads=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({
  transparent:true,depthWrite:false,toneMapped:false,map:beadTexture(),opacity:id===0?.67:.58
 }),count)
 beads.name='Water beads'
 beads.frustumCulled=false
 beads.instanceMatrix.setUsage(T.DynamicDrawUsage)
 pane.add(beads)
 const matrix=new T.Matrix4()
 const drops=Array.from({length:count},()=>({
  x:(rand()-.5)*pitch*2.03,y:.012+rand()*.674,r:.0027+rand()**3*.0086,age:rand()*1.2
 }))
 let phase=0,angle=0,delay=0
 const period=id===0?1.52:id===7?3.2:6
 pane.update=(dt,tunnel,speed,snap)=>{
  const rain=1-tunnel
  const previous=angle
  // Finish a current sweep under cover, then park until the portal.
  if(rain>.48||phase>0)phase+=dt*(1+Math.min(1,speed/80)*.28)
  if(phase>=period||rain<=.48&&phase>=1.13)phase=0
  angle=phase<1.13?1.56*Math.sin(phase*Math.PI/1.13)**2:0
  blade.rotation.z=second.rotation.z=angle
  delay+=dt
  if(!snap&&!angle&&!previous&&delay<.04)return
  let used=0
  for(const d of drops){
   const x=d.x<0?d.x+pitch:d.x
   const theta=Math.atan2(d.y,x),r=Math.hypot(x,d.y)
   if(r>.12&&r<bladeLength&&theta>=Math.min(previous,angle)&&theta<=Math.max(previous,angle)){
    d.age=-rand()*.78
    continue
   }
   d.age+=delay*(rain>.4?1:0)
   if(d.age<=0)continue
   // Airflow pulls large drops up a raked screen. Water runs down at rest.
   if(d.age>1.4){
    d.y+=delay*(speed*.00061-.012)*d.r/.008
    if(d.y>.685||d.y<.008){d.y=speed>20?.014:.68;d.age=-rand()}
   }
   const size=d.r*Math.min(1,d.age*5)
   matrix.makeScale(size,size*(1+d.r*29),1).setPosition(d.x,d.y,-.01)
   beads.setMatrixAt(used++,matrix)
  }
  beads.count=used
  beads.instanceMatrix.needsUpdate=true
  delay=0
 }
 return pane
}
