import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Several separate body panels, exhausts and lamps share one material in
// the source. Weld positions for classification only, keeping split normals.
export function splitValkyrie(g,add){
 const p=g.attributes.position,idx=g.index.array,owner=new Map()
 const parents=Int32Array.from({length:p.count},(_,i)=>i)
 function root(i){
  while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i]}
  return i
 }
 for(let i=0;i<p.count;i++){
  const key=[p.getX(i),p.getY(i),p.getZ(i)].map(n=>Math.round(n*1e5)).join()
  if(owner.has(key))parents[i]=owner.get(key)
  else owner.set(key,i)
 }
 for(let j=0;j<idx.length;j+=3){
  const a=root(idx[j])
  parents[root(idx[j+1])]=a
  parents[root(idx[j+2])]=a
 }
 const groups=new Map(),v=new T.Vector3()
 for(let j=0;j<idx.length;j+=3){
  const a=root(idx[j])
  if(!groups.has(a))groups.set(a,{box:new T.Box3,indices:[]})
  const group=groups.get(a)
  for(let t=j;t<j+3;t++){
   group.indices.push(idx[t])
   group.box.expandByPoint(v.fromBufferAttribute(p,idx[t]))
  }
 }
 const bins=new Map()
 for(const {box,indices} of groups.values()){
  const c=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3())
  const x=Math.abs(c.x)
  let mat='Graphite'
  if(indices.length>=1500*3&&(s.z>.95||s.x>.83))mat='Paint'
  if(c.z>1.59&&x<.02&&s.y>.25)mat='Titanium'
  if(c.y>.56&&c.y<.68&&x>.45&&c.z<-.4)mat='Black'
  if(c.y<.32)mat='Carbon'
  if(x>.62&&c.z>1.97&&c.y>.6&&c.y<.7)mat='Red'
  if(!bins.has(mat))bins.set(mat,[])
  for(const i of indices)bins.get(mat).push(i)
 }
 for(const [mat,list] of bins)add('Body',mat,g.clone().setIndex(list))
}

export function valkyrieTrim(groups,add){
 // Curved side glazing fits into the original open window surrounds.
 for(const side of [-1,1]){
  const stations=[
   [-.622,.487,.738,.469,.804],[-.56,.512,.72,.436,.876],
   [-.48,.528,.719,.428,.91],[-.4,.537,.72,.425,.937],
   [-.32,.544,.722,.422,.955],[-.24,.549,.725,.419,.96],
   [-.16,.55,.73,.418,.96],[-.08,.55,.735,.418,.96],
   [0,.55,.739,.418,.955],[.08,.546,.743,.416,.948],
   [.16,.537,.748,.416,.935],[.235,.523,.753,.417,.91]
  ]
  const p=[],faces=[],rows=8
  for(const [z,x0,y0,x1,y1] of stations){
   const start=p.length/3
   for(let j=0;j<=rows;j++){
    const t=j/rows,k=start+j
    p.push(side*(x0+(x1-x0)*t+.018*Math.sin(t*Math.PI)),y0+(y1-y0)*t,z)
    if(start&&j)faces.push(k-rows-2,k-rows-1,k,k-rows-2,k,k-1)
   }
  }
  const pane=new T.BufferGeometry()
  pane.setAttribute('position',new T.Float32BufferAttribute(p,3))
  pane.setIndex(faces)
  add('Body','Glass',pane)
  const bore=new T.CircleGeometry(.052,32).scale(1,.81,1)
  add('Body','Lining',bore.translate(side*.068,.683,1.882))
 }
 for(const i of [0,1])for(const side of [-1,1]){
  const corner=i+(side<0?'L':'R')
  const wheel=groups.get('Wheel'+corner+' Rubber')[0]
  const c=new T.Box3().setFromBufferAttribute(wheel.attributes.position).getCenter(new T.Vector3())
  const rotor=new T.CylinderGeometry(.198,.198,.027,64).rotateZ(Math.PI/2)
  add('Wheel'+corner,'Rotor',rotor.translate(c.x+side*.066,c.y,c.z))
  const pad=new RoundedBoxGeometry(.062,.17,.073,2,.016)
  add('Brake'+corner,'Caliper',pad.translate(c.x+side*.07,c.y,c.z+(i?-1:1)*.17))
 }
}
