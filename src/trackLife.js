import {roadProps} from './roadProps.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Lightweight roadside markers react to both AI and player contact.
// Their trajectories are visual-only, so a second hit can't alter the race.
export function trackLife(scene,t){
 const props=roadProps(scene,t)
 const sites=[],temp=new T.Object3D()
 const parts=[]
 function band(geo,y,color){
  geo.translate(0,y,0)
  const a=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
  const c=new T.Color(color)
  for(let i=0;i<a.count;i++)a.setXYZ(i,c.r,c.g,c.b)
  geo.setAttribute('color',a);parts.push(geo)
 }
 band(new T.CylinderGeometry(.255,.29,.065,8),.033,0x161c23)
 band(new T.CylinderGeometry(.19,.225,.072,12),.095,0xfb5315)
 for(let i=0;i<5;i++)band(new T.CylinderGeometry(.155-(i+1)*.023,.155-i*.023,.123,14),.187+i*.123,i%2?0xf2f7f5:0xff5409)
 const geo=mergeGeometries(parts)
 for(const g of parts)g.dispose()
 for(const [i,d] of t.checkpoints.entries()){
  if(!i||i%2||t.rails.some(r=>d>=r.start-35&&d<r.end+20))continue
  const side=t.curvature(d+14)>0?-1:1
  for(let k=0;k<4;k++){
   const distance=d+5.4*k,offset=side*(t.width*.5-.52-.12*(k%2))
   sites.push({distance,offset,side,...t.sample(distance,offset),age:-1})
  }
 }
 const cones=new T.InstancedMesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.52}),sites.length)
 cones.castShadow=true;cones.frustumCulled=false;scene.add(cones)
 let previous=0
 const flock=[]
 if([3,6,7,8,9,10].includes(t.id)){
  const group=new T.Group(),mat=new T.MeshStandardMaterial({color:t.id===7?0x342b28:0xf2e9d8,side:T.DoubleSide})
  const wing=new T.BufferGeometry()
  wing.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.48,.13,-.04,.92,-.08,.13,.55,.09,.11,0,0,.19],3))
  wing.setIndex([0,1,4,1,3,4,1,2,3]);wing.computeVertexNormals()
  for(let i=0;i<9;i++){
   const body=new T.Group()
   for(const s of [-1,1]){
    const w=new T.Mesh(wing,mat);w.scale.x=s;body.add(w)
   }
   group.add(body);flock.push(body)
  }
  scene.add(group)
 }
 return (dt,race)=>{
  props(race)
  const p=race.cars[0],d=p.distance%t.length
  let n=0
  for(const a of sites){
   if(race.time<previous)a.age=-1
   const delta=(a.distance-d+t.length)%t.length
   if(delta>210&&delta<t.length-80)continue
   if(a.age===-1){
    for(const c of race.cars){
     const ahead=a.distance-c.distance%t.length
     if(c.height<.45&&c.speed>3&&ahead<2.3&&ahead>-Math.max(2,c.speed*dt)&&Math.abs(a.offset-c.offset)<1.17){
      a.age=0;a.velocity=Math.min(16,c.speed*.24);break
     }
    }
   }
   const age=Math.max(0,a.age)
   if(a.age>=0)a.age+=dt
   const travel=Math.min(.95,age)*a.velocity||0
   temp.position.copy(a.pos).addScaledVector(a.forward,travel).addScaledVector(a.right,-a.side*Math.min(1.8,age*1.6))
   temp.position.y+=.02+Math.max(0,age*(5.2-age*6.4))+(age>.4?.15:0)
   temp.rotation.set(Math.min(1,age)*Math.PI*3.55,age>0?a.side*Math.min(age,1)*1.23:0,0)
   temp.updateMatrix();cones.setMatrixAt(n++,temp.matrix)
  }
  previous=race.time;cones.count=n;cones.instanceMatrix.needsUpdate=true
  for(let i=0;i<flock.length;i++){
   const bird=flock[i],clock=race.time
   const angle=clock*.15+i*.1,anchor=t.sample(140+clock*13+i*3)
   bird.position.copy(anchor.pos).addScaledVector(anchor.right,Math.sin(angle)*29+i)
   bird.position.y+=9+Math.sin(i*11+clock*.84)*1.7+i*.32
   bird.rotation.y=Math.atan2(-anchor.forward.x,-anchor.forward.z)-Math.cos(angle)*.24
   for(const wing of bird.children)wing.rotation.z=wing.scale.x*(.13+.38*Math.sin(clock*6+i*1.8))
  }
 }
}
