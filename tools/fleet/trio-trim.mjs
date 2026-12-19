import * as T from 'three'
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// In the Maya export spoke inserts share a material with the front grille.
// Use the original mesh IDs, before any merging or simplification.
export function challengerMaterial(id,name){
 const [finish,part='Body']={
  Object_2:['Caliper','Brake'],Object_3:['Rotor','Wheel'],Object_4:['Rim','Wheel'],
  Object_5:['Paint'],Object_6:['Glass'],Object_7:['Graphite'],Object_8:['Rubber','Wheel'],
  Object_9:['Black'],Object_10:['Titanium'],Object_11:['Rim','Wheel'],Object_12:['Satin'],
  Object_13:['Red'],Object_14:['White'],Object_15:['Carbon'],Object_16:['Carbon']
 }[name]
 return [finish,part]
}

export function roadsterMaterial(id,name){
 const finish=['Rim','Aluminium','Black','Rotor','Rubber','Rubber','Paint','Void',
  'Glass','Suede','Ivory','Titanium','Carbon','Amber','Amber','Amber','Aluminium',
  'Lens','White','White','Glass','Aluminium','TailLens','Red','Red','Caliper'][id]
 if(id===22&&name.startsWith('roadster069'))return ['Red','Body']
 const wheel=name.startsWith('TRDEF-Wheel')||[3,4,5].includes(id)
 return [finish,id===25?'Brake':wheel?'Wheel':id===9||id===10?'Cockpit':'Body']
}

export function gemeraMaterial(id,name){
 if(name==='Object_36')return ['Caliper','Brake']
 if(name==='Object_54')return ['Black','Wheel']
 if(name==='Object_55')return ['Titanium','Wheel']
 if(name==='Object_97')return ['Shield','Wheel']
 const finish=['Paint','Black','Black','Oxblood','Titanium','Carbon','Glass','Carbon','Titanium',
  'Black','Aluminium','Oxblood','Wordmark','Titanium','Rotor','Graphite','Wordmark','Rubber',
  'Black','Void','Aluminium','Black','White','Lens','Red','Shield','Ghost'][id]
 const cabin=['Object_77','Object_78','Object_88','Object_90','Object_91'].includes(name)
 return [finish,id===16?'Brake':[14,15,17].includes(id)?'Wheel':cabin?'Cockpit':'Body']
}

function partition(g,add,material){
 const parts=new Map(),p=g.attributes.position,ids=g.index.array
 const mid=new T.Vector3(),tri=new T.Triangle()
 for(let i=0;i<ids.length;i+=3){
  tri.setFromAttributeAndIndices(p,ids[i],ids[i+1],ids[i+2]).getMidpoint(mid)
  const key=material(mid)
  if(!parts.has(key))parts.set(key,[])
  parts.get(key).push(ids[i],ids[i+1],ids[i+2])
 }
 for(const [key,list] of parts){
  const [part,finish]=key.split(' ')
  add(part,finish,g.clone().setIndex(list))
 }
}

export function splitGemera(name,g,add){
 if(name==='Object_39'||name==='Object_82'){
  // Revolve the source tyre cross-section at a finer angular resolution.
  // The original has only twenty segments around its circumference.
  const front=name==='Object_39',p=g.attributes.position
  for(const side of [-1,1]){
   const box=new T.Box3(),point=new T.Vector3()
   for(let i=0;i<p.count;i++)if(p.getX(i)*side>0)box.expandByPoint(point.fromBufferAttribute(p,i))
   const centre=box.getCenter(new T.Vector3()),profile=[]
   for(let i=0;i<p.count;i++){
    point.fromBufferAttribute(p,i)
    if(point.x*side<=0)continue
    const r=Math.hypot(point.z-centre.z,point.y-centre.y)
    if(!profile.some(a=>Math.abs(a.x-r)<.0001&&Math.abs(a.y-point.x)<.0001))profile.push(new T.Vector2(r,point.x))
   }
   profile.sort((a,b)=>Math.atan2(a.y-centre.x,a.x-centre.y*.8)-Math.atan2(b.y-centre.x,b.x-centre.y*.8))
   const tyre=new T.LatheGeometry(profile,80).rotateZ(-Math.PI/2).translate(0,centre.y,centre.z)
   add('Wheel'+(front?'0':'1')+(side<0?'L':'R'),'Rubber',tyre)
  }
  return true
 }
 if(name!=='Object_49')return false
 // Four carbon wheels share the splitter and sill mesh. Test against the
 // measured cylindrical envelope of each rim, excluding the wheel arches.
 partition(g,add,({x,y,z})=>{
  const r=z<0?Math.hypot(y-.338,z+1.484):Math.hypot(y-.349,z-1.551)
  if(Math.abs(x)>.8&&r<.29)return 'Wheel'+(z<0?'0':'1')+(x<0?'L':'R')+' Rim'
  return 'Body Carbon'
 })
 return true
}

export function splitChallenger(name,g,add){
 if(['Object_2','Object_3','Object_4','Object_8','Object_11'].includes(name)){
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)
   p.setX(i,x+Math.sign(x)*.039)
  }
 }
 if(name==='Object_5'){
  add('Body','Paint',toCreasedNormals(g.scale(100,100,100),.69).scale(.01,.01,.01))
 }else if(name==='Object_13')partition(g,add,p=>p.z<1?'Body Titanium':'Body Red')
 else if(name==='Object_14')partition(g,add,p=>p.z< -2&&p.y>.55?'Body Lens':'Body Graphite')
 else if(name==='Object_16')partition(g,add,({x,y,z})=>z>2&&y<.34&&Math.abs(x)>.425?'Body Titanium':'Body Carbon')
 else return false
 return true
}

export function challengerTrim(add){
 const v=(...args)=>new T.Vector3(...args)
 for(const side of [-1,1]){
  // Replace the small flat mirror placeholders with a stalk, shell and glass.
  const stem=new T.CatmullRomCurve3([v(.758*side,.965,-.724),v(.858*side,.971,-.69),v(.94*side,1.026,-.664)])
  add('Body','Black',new T.TubeGeometry(stem,10,.021,10))
  const cap=(finish,w,h,d,z)=>{
   const g=new RoundedBoxGeometry(w,h,d,4,.044),p=g.attributes.position
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i)
    p.setY(i,y*(1-.28*(x/.104)**2)+.072*x*side)
   }
   g.computeVertexNormals()
   add('Body',finish,g.rotateY(.21*side).translate(.972*side,1.038,z))
  }
  cap('Paint',.207,.111,.135,-.674)
  cap('Black',.204,.103,.052,-.625)
  cap('Aluminium',.181,.082,.018,-.602)

  // Recess the grille and surround each pair of projector lamps with a halo.
  for(const [x,z] of [[.614,-2.321],[.789,-2.305]]){
   add('Body','Titanium',new T.CylinderGeometry(.063,.055,.026,40).rotateX(Math.PI/2).translate(x*side,.669,z+.025))
   add('Body','Black',new T.CircleGeometry(.057,40).translate(x*side,.669,z+.01))
   add('Body','White',new T.SphereGeometry(.03,24,12).scale(1,1,.45).translate(x*side,.669,z+.008))
   add('Body','Black',new T.TorusGeometry(.071,.009,8,48).translate(x*side,.669,z))
   add('Body','White',new T.TorusGeometry(.067,.004,8,48).translate(x*side,.669,z-.008))
  }
  add('Body','Lining',new T.PlaneGeometry(.221,.047).translate(side*.582,.256,2.405))
 }
 // Bent radiator inserts sit just behind the existing individual slats.
 for(const [w,h,y,depth,slope] of [[1.107,.158,.664,2.341,.099],[1.632,.161,.27,2.354,.076]]){
  const panel=new T.PlaneGeometry(w,h,32,1),p=panel.attributes.position
  for(let i=0;i<p.count;i++)p.setZ(i,-depth+Math.abs(p.getX(i))*slope)
  panel.computeVertexNormals()
  add('Body','Void',panel.translate(0,y,0))
 }
}
