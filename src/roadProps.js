import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Bake local parts once, then stream a small number of complete objects.
function build(kind){
 const parts=[]
 function part(geo,color,x,y,z,angle=0){
  geo.rotateZ(angle);geo.translate(x,y,z)
  const rgb=new T.Color(color),n=geo.attributes.position.count
  const tint=new T.Float32BufferAttribute(new Float32Array(3*n),3)
  for(let i=0;i<n;i++)tint.setXYZ(i,rgb.r,rgb.g,rgb.b)
  geo.setAttribute('color',tint);parts.push(geo)
 }
 const box=(x,y,z,w,h,d,color,angle)=>part(new T.BoxGeometry(w,h,d),color,x,y,z,angle)
 const dark=0x25292f,white=0xfff5dc,orange=0xfa4a0e
 if(kind==='barrier'){
  for(const s of [-1,1]){
   box(s*.86,.1,0,.38,.2,.83,dark)
   box(s*.86,.48,0,.14,.68,.15,0xa2a9ae)
   part(new T.CylinderGeometry(.085,.09,.15,10),0xffb42c,s*.89,1,0)
  }
  box(0,.66,0,2.48,.48,.19,white)
  box(0,.365,0,2.37,.09,.12,orange)
  for(let i=-3;i<=3;i++)box(i*.34,.66,0,.16,.47,.2,orange,-.48)
 }else if(kind==='sign'){
  box(0,.07,0,.71,.14,.69,dark)
  box(0,.63,0,.075,1.12,.075,0xa6b2b7)
  box(0,1.07,0,.81,.81,.102,dark,Math.PI/4)
  box(0,1.07,.056,.73,.73,.04,0xffbb19,Math.PI/4)
  box(0,1.17,.09,.089,.35,.03,dark)
  box(0,.89,.09,.099,.087,.03,dark)
 }else{
  for(const z of [-1.46,1.46])box(0,.46,z,.13,.92,.14,0x6e747b)
  for(const y of [.36,.76])box(0,y,0,.17,.22,3.12,0xc9d3d6)
  box(0,.6,0,.12,.21,3.11,dark)
  for(let j=-3;j<=3;j++)box(0,.78,j*.44,.19,.17,.22,orange)
 }
 const geometry=mergeGeometries(parts)
 for(const p of parts)p.dispose()
 return geometry
}

export function roadProps(scene,t){
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.51,metalness:.12,
   emissive:0x31353a,emissiveIntensity:.32})
 const batches={}
 for(const kind of ['sign','barrier','rail']){
  const mesh=new T.InstancedMesh(build(kind),material,kind==='rail'?t.rails.length*12:t.props.length)
  mesh.frustumCulled=false;mesh.receiveShadow=mesh.castShadow=true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.name='Roadside '+kind
  // The first city sign comes into view mid-race. Prime its instanced
  // vertex colours in both the main and wet-road passes during loading.
  if(t.id===0&&mesh.count)mesh.userData.standby=true
  batches[kind]=mesh;scene.add(mesh)
 }
 const temp=new T.Object3D()
 function place(kind,d,x,hit,time,index=0){
  const mesh=batches[kind],a=t.sample(d,x)
  temp.position.copy(a.pos)
  const yaw=Math.atan2(-a.forward.x,-a.forward.z)
  temp.rotation.set(Math.asin(a.forward.y),yaw,0,'YXZ')
  if(hit){
   const age=Math.min(2.4,time-hit.time)
   const rail=kind==='rail'
   const up=rail?2.4+index%4:hit.up,spin=rail?index%2?7:-6:hit.spin
   const flight=up/5,second=Math.max(0,age-flight)
   const bounce=Math.max(0,age*(up-5*age),second*(up*.28-5*second))
   const reach=(1-Math.exp(-2.15*age))*.465
   const vx=rail?Math.sign(x)*(4+index%5):hit.lateral
   const vz=rail?Math.min(19,hit.speed)*(.21+index%4*.19):hit.forward
   temp.position.addScaledVector(a.right,vx*reach).addScaledVector(a.forward,vz*reach)
   temp.position.y+=bounce+Math.min(1,age*5)*.19
   const settle=T.MathUtils.smoothstep(age,flight,flight*1.4+.18)
   const angle=spin*reach
   temp.rotation.set(T.MathUtils.lerp(angle,Math.sign(spin)*Math.PI*.5,settle),
     yaw+angle*.78,angle*.66*(1-settle),'YXZ')
  }
  temp.updateMatrix()
  mesh.setMatrixAt(mesh.count++,temp.matrix)
 }
 return race=>{
  const current=race.cars[0].distance%t.length,time=race.time+race.coastTime
  const visible=d=>{
   const gap=(d-current+t.length)%t.length
   return gap<256||gap>t.length-124
  }
  for(const b of Object.values(batches))b.count=0
  for(const p of race.props)if(visible(p.d)&&(!p.hit||time-p.hit.time<2.4))place(p.kind,p.d,p.offset,p.hit,time)
  for(const r of race.rails)if(visible(r.start)){
   for(let i=0;i<12;i++){
    const d=r.start+i*3+1.5
    // Successive joints tear away from the point of contact.
    const localTime=r.hit?time-Math.abs(d-r.hit.d)/78:time
    if(r.hit&&localTime-r.hit.time>2.4)continue
    const hit=r.hit&&localTime>=r.hit.time?r.hit:null
    place('rail',d,r.side*(t.width*.5+.22),hit,localTime,i)
   }
  }
  for(const b of Object.values(batches)){
   b.visible=b.count>0
   if(b.visible)b.instanceMatrix.needsUpdate=true
  }
 }
}
