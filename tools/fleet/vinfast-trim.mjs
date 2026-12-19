import * as T from 'three'
import {components} from './components.mjs'

// Keep source normals and UV seams. Only group connected islands to choose
// their material and the moving assembly they belong to.
function separate(g,add,select){
 const batches=new Map()
 for(const {box,indices} of components(g)){
  const key=select(box.getCenter(new T.Vector3()),box.getSize(new T.Vector3()))
  if(!batches.has(key))batches.set(key,[])
  const batch=batches.get(key)
  for(const i of indices)batch.push(i)
 }
 for(const [key,indices] of batches)add(...key.split(' '),g.clone().setIndex(indices))
 return true
}

export function luxMaterial(id){
 if(id>=26&&id<=66||id===74){
  const display={50:'Needle',51:'DashLogo',53:'Dial',54:'Lens',60:'Buttons'}[id]
  if(display)return [display,'Cockpit']
  const finish=[32,36,55].includes(id)?'Oxblood':[30,33,35,39,57,59,66].includes(id)?'Titanium':
   [28,40,44,51,54].includes(id)?'Black':[31,47,74].includes(id)?'Suede':'Satin'
  return [finish,'Cockpit']
 }
 const finish=['Aluminium','Paint','Lens','Aluminium','Aluminium','Titanium',
  'Caliper','Rim','Rubber','Titanium','Titanium','Rotor','Satin','Carbon','Black','Graphite',
  'Black','Black','Red','Reflector','Aluminium','Satin','Void','Titanium','Lining','Black'][id]??
  ['Black','Aluminium','Aluminium','Aluminium','Black','Glass','Glass'][id-67]
 return [finish,id===6?'Brake':id>=7&&id<=11?'Wheel':'Body']
}
export function splitLux(name,g,add,id){
 // Inner and outer glazing coincide in most of the windows.
 if(id===73)return true
 if(id===2)return separate(g,add,c=>c.z>0?'Body TailLens':'Body Lens')
 if(id===4)return separate(g,add,(c,s)=>{
  if(c.z>0)return 'Body Titanium'
  if(c.y>.65||s.y>.05)return 'Body White'
  return 'Body Aluminium'
 })
}

export function vfMaterial(id){
 return [['Rubber','Paint','Glass','Satin','Titanium','Black','Red','Black','Amber','White','Aluminium','Lens'][id],'Body']
}
export function splitVF(name,g,add,id){
 // The VF 3 source batches all four wheels, including the brake hardware,
 // into a single material. Measure each island in vehicle coordinates.
 if(id===0)return separate(g,add,(c,s)=>{
  const corner=(c.z<0?'0':'1')+(c.x<0?'L':'R')
  if(s.y>.59)return 'Wheel'+corner+' Rubber'
  if(s.y>.44)return 'Wheel'+corner+' Rim'
  if(s.y>.32)return 'Wheel'+corner+' Rotor'
  if(Math.abs(c.z-(c.z<0?-1.038:1.014))>.074)return 'Brake'+corner+' Caliper'
  return 'Wheel'+corner+' Titanium'
 })
 if(id===1)return separate(g,add,(c,s)=>{
  // V badges and the two chrome wings across the front and tail.
  if(Math.abs(c.z)>1.48&&s.y<.13)return 'Body Aluminium'
  return c.y>1.4?'Body Black':'Body Paint'
 })
 if(id===2)return separate(g,add,c=>c.y<1?'Body Black':'Body Glass')
}

export function vfTrim(groups,add){
 const material=new T.MeshBasicMaterial({side:T.DoubleSide})
 const panels=['Paint','Glass','Satin','Black'].flatMap(k=>groups.get('Body '+k).map(g=>new T.Mesh(g,material)))
 const ray=new T.Raycaster()
 const tail=new T.Mesh(groups.get('Body Red')[0],material)
 function tube(points,r,finish){
  if(points.length<2)return
  const curve=new T.CatmullRomCurve3(points)
  add('Detail',finish,new T.TubeGeometry(curve,points.length*2,r,8))
 }
 // Trace the doors against the imported surface so that the shut lines,
 // waist trim and handles follow the curvature on each side independently.
 for(const side of [-1,1]){
  function sample(y,z,lift=.001){
   ray.set(new T.Vector3(2*side,y,z),new T.Vector3(-side,0,0))
   const p=ray.intersectObjects(panels)[0]?.point
   if(!p||Math.abs(p.x)<.5)return null
   p.x+=side*lift
   return p
  }
  function trace(path,r,finish){
   const points=[]
   for(let i=1;i<path.length;i++){
    const [y,z]=path[i-1],[h,d]=path[i]
    const n=Math.ceil(Math.hypot(h-y,d-z)/.033)
    for(let j=0;j<n;j++){
     const p=sample(y+(h-y)*j/n,z+(d-z)*j/n)
     if(p)points.push(p)
    }
   }
   tube(points,r,finish)
  }
  trace([[1.019,-.568],[.43,-.558],[.39,-.51],[.39,.554],[.427,.596],[1.019,.60]],.004,'Lining')
  trace([[1.019,-.57],[1.025,.62],[1.037,1.11]],.009,'Black')
  trace([[1.022,.602],[1.419,.62]],.026,'Black')
  trace([[1.027,.631],[1.422,.647]],.006,'Titanium')
  for(const [w,h,d,lift,finish] of [[.013,.035,.102,.003,'Black'],[.024,.018,.091,.012,'Aluminium']]){
   const p=sample(.936,.45,lift)
   if(p)add('Detail',finish,new T.SphereGeometry(1,28,12).scale(w,h,d).translate(...p))
  }
  // A slim LED ring inside each original projector and a ribbed tail lens.
  const x=side>0?.534:-.516
  add('Detail','White',new T.TorusGeometry(.042,.004,8,42).translate(x,.796,-1.448))
  for(let i=-2;i<=2;i++){
   const y=.901+i*.024
   const points=[]
   for(let j=0;j<=14;j++){
    ray.set(new T.Vector3((side>0?.537:-.549)+.007*(j-7),y,2),new T.Vector3(0,0,-1))
    const hit=ray.intersectObject(tail)[0]
    if(hit)points.push(hit.point)
   }
   tube(points,.002,'Reflector')
  }
 }
}
