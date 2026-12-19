import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {components} from './components.mjs'
const {Vector3}=T

export function p1Material(id){
 const finish=['Paint','Carbon','Void','Black','Titanium','White','Black','Lens','White','Lens',
  'Rubber','Rim','Rotor','Titanium','Caliper','TyreLettering','Satin','Titanium','Lining','Graphite',
  'Black','Titanium','Red','Arancio','Carbon','Black','TailLens','Satin','Red','Red','Red','Red',
  'Carbon','Graphite','Glass','Suede','Carbon','Aluminium'][id]
 return [finish,id===14?'Brake':id>=10&&id<=15?'Wheel':id===35?'Cockpit':'Body']
}
export function splitP1(name,g,add,id){
 if(id===32){add('Wing','Carbon',g);return true}
 if(![0,1,2,3,34,35,36,37].includes(id))return false
 // The doors are loose shells within larger material groups. Classify
 // whole connected parts to keep both the paint and window edges intact.
 const bins=new Map()
 const [finish,part]=p1Material(id)
 for(const {box,indices} of components(g)){
  const p=box.getCenter(new Vector3()),s=box.getSize(new Vector3())
  const x=Math.abs(p.x)
  const door=id>=36||x>.45&&(
   id===0&&s.z>1.45&&p.z<0&&p.z>-.48||
   id===1&&s.z>1.3&&p.z<0&&p.z>-.4||
   id===2&&Math.abs(p.z)<.2||
   (id===34||id===3||id===35)&&s.z>.92&&p.z<0&&p.z>-.46
  )
  const group=door?(p.x<0?'DoorL':'DoorR'):part
  if(!bins.has(group))bins.set(group,[])
  for(const i of indices)bins.get(group).push(i)
 }
 for(const [group,ids] of bins)add(group,finish,g.clone().setIndex(ids))
 return true
}

export function isolateNissan(scene){
 const floor=[]
 scene.traverse(o=>{if(o.isMesh&&o.material.name==='M16')floor.push(o)})
 floor.forEach(o=>o.removeFromParent())
}
export function gtrMaterial(id,name){
 const model=name.split('_')[0]
 if(id===0)return [name.startsWith('emmision_glas')?'Lens':model==='emmision'||model==='Plane032'?'White':'Titanium','Body']
 if(id<=15){
  const finish=['','Rubber','Rim','Rim','Aluminium','Rim','Titanium','Black','Satin','Rotor',
   'Titanium','Caliper','Caliper','Rim','Titanium','Graphite'][id]
  return [finish,id>=10&&id<=12?'Brake':'Wheel']
 }
 if(id===18)return ['Glass','Body']
 if(id===19||id===20||id===22)return [id===20?'Oxblood':'Suede','Cockpit']
 if(id===21)return [model==='Plane001'||model==='Plane019'?'Carbon':'Paint','Body']
 const finish={
  Cylinder001:'Red',Cylinder:'Titanium',Plane028:'Paint',Plane026:'Black',
  Plane025:'Suede',Circle:'Black',Plane024:'Black',Plane023:'Titanium',Plane022:'Black',
  Plane021:'Carbon',Plane020:'Paint',Plane018:'Carbon',Plane017:'Black',Plane016:'Carbon',
  Plane015:'Black',Plane007:'Carbon',Plane014:'Void',Plane013:'Void',Plane012:'Void',
  Plane011:'Titanium',Plane010:'Graphite',Plane009:'Satin',Plane008:'Lining',Plane006:'Void',
  Plane004:'Black',Plane003:'Carbon',Plane002:'Carbon',licht:'Black',licht001:'Lens',
  blinkerrahmen:'Black',blinkerrahmen001:'Amber'
 }[model]??'Black'
 return [finish,'Body']
}

// Project stripes onto the curved bonnet at import time. Split the two
// runs at the bonnet seam and retain the actual paint underneath.
function stripe(groups,add,finish,z0,z1,edges){
 const panel=new T.MeshBasicMaterial({side:T.DoubleSide})
 const meshes=groups.get('Body '+finish).map(g=>new T.Mesh(g,panel))
 const ray=new T.Raycaster(new Vector3(),new Vector3(0,-1,0))
 for(const [start,end,color] of edges){
  const band=new T.PlaneGeometry(1,1,finish==='Paint'?12:4,38),p=band.attributes.position
  for(let j=0;j<p.count;j++){
   const x=T.MathUtils.lerp(start,end,p.getX(j)+.5)
   const z=T.MathUtils.lerp(z1,z0,p.getY(j)+.5)
   ray.ray.origin.set(x,2,z)
   const hit=ray.intersectObjects(meshes,false)[0]
   if(!hit)throw Error('Missing bonnet at '+[x,z])
   p.setXYZ(j,x,hit.point.y+.0019,z)
  }
  band.computeVertexNormals()
  add('Body',color,band)
 }
}
export function gtrTrim(groups,add){
 // Rear carbon airfoil with two individual curved struts.
 const wing=new RoundedBoxGeometry(1.76,.046,.237,3,.019),p=wing.attributes.position
 for(let i=0;i<p.count;i++){
  const u=p.getX(i)/.88
  p.setY(i,p.getY(i)+.049*u*u+.1*p.getZ(i))
  p.setZ(i,p.getZ(i)-.115*u*u)
 }
 wing.computeVertexNormals()
 add('Wing','Carbon',wing.translate(0,1.298,2.077))
 for(const side of [-1,1]){
  const v=(x,y,z)=>new Vector3(side*x,y,z)
  const mount=new RoundedBoxGeometry(.04,.214,.119,2,.012).rotateX(.31)
  add('Support','Graphite',mount.translate(.456*side,1.203,2.013))
  add('Wing','Carbon',new RoundedBoxGeometry(.019,.126,.299,2,.009).rotateX(-.15).translate(.88*side,1.33,1.967))
  // Splitter extensions are optional in the garage.
  for(const y of [.293,.372]){
   const blade=new RoundedBoxGeometry(.18,.015,.286,2,.007)
   add('Flares','Carbon',blade.rotateX(-.36).rotateY(.64*side).translate(.942*side,y,-2.073))
  }
  // Dark centres and concentric LED rings sit on the stock lamp shells.
  for(const [x,y,z,r] of [[.757,.954,2.193,.047],[.616,.958,2.23,.041]]){
   add('Body','Black',new T.CylinderGeometry(r*.72,r*.72,.019,36).rotateX(Math.PI/2).translate(x*side,y,z))
   add('Body','Red',new T.TorusGeometry(r,.006,8,48).translate(x*side,y,z+.004))
  }
  const light=new T.CatmullRomCurve3([v(.645,.612,-2.14),v(.745,.606,-2.119),v(.862,.637,-2.064),v(.913,.727,-1.897)])
  add('Body','White',new T.TubeGeometry(light,24,.0065,8))
  // Separate the LED rings from the reflector cups.
  for(const [x,y,z] of [[.757,.954,2.204],[.616,.958,2.241]]){
   add('Body','Reflector',new T.SphereGeometry(.021,20,10).scale(1,1,.35).translate(x*side,y,z))
   add('Body','Graphite',new T.TorusGeometry(.021,.002,6,24).translate(x*side,y,z+.001))
  }
 }
 add('Body','Red',new RoundedBoxGeometry(.356,.017,.025,2,.008).translate(0,1.022,2.184))
 // Two narrow silver pinstripes, each following the source carbon hood.
 stripe(groups,add,'Carbon',-2.016,-1.007,[[-.184,-.154,'StripeSilver'],[.154,.184,'StripeSilver']])
}
export function p1Trim(groups,add){
 // The track model has an open rear. Recess a pair of dark radiator
 // screens behind its tail lamps and keep the central exhaust uncovered.
 for(const side of [-1,1]){
  add('Body','Void',new T.PlaneGeometry(.46,.227).rotateY(-side*.23).translate(.555*side,.478,1.863))
  const brace=new T.CatmullRomCurve3([new Vector3(side*.707,.195,.237),new Vector3(side*.534,.689,.302),new Vector3(side*.375,.991,.199)])
  add('Cockpit','Graphite',new T.TubeGeometry(brace,20,.022,10))
  for(const x of [.11,.29])add('Cockpit','Arancio',new RoundedBoxGeometry(.044,.32,.018,2,.008)
   .rotateX(.28).translate(side*(.18+x),.638,.174))
 }
 stripe(groups,add,'Paint',-2.047,-1.379,[[-.045,.045,'StripeBlack'],[-.062,-.054,'StripeBlack'],[.054,.062,'StripeBlack']])
}
