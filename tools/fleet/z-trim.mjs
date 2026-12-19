import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// The two light arcs and both badges share one emissive source material.
// Only the arcs are wired to the game headlights. Group the other parts by
// their original triangle positions to preserve the panel boundaries.
export function splitZMaterial(id,g,add){
 if(id===0)return true // single flat image card above the rear lamps
 if(![6,7,8,10].includes(id))return false
 const p=g.attributes.position,idx=g.index.array,groups=new Map()
 const tri=new T.Triangle(),mid=new T.Vector3()
 for(let j=0;j<idx.length;j+=3){
  tri.setFromAttributeAndIndices(p,idx[j],idx[j+1],idx[j+2])
  tri.getMidpoint(mid)
  const x=Math.abs(mid.x),{y,z}=mid
  let finish
  if(id===10)finish=x>.45?'White':'Aluminium'
  if(id===6)finish=z< -1.93&&x<.545&&y<.65?'Void':'Lining'
  if(id===8){
   // Brushed steel lip, dark inside wall of the tailpipe.
   const inside=Math.hypot(x-.485,y-.323)<.046
   finish=z>1.76&&y<.4&&inside?'Lining':'Aluminium'
  }
  if(id===7){
   const splitter=y<.268&&(z< -1.68||x>.91)
   const diffuser=y<.36&&z>1.79
   finish=splitter||diffuser?'Carbon':'Black'
  }
  if(!groups.has(finish))groups.set(finish,[])
  groups.get(finish).push(idx[j],idx[j+1],idx[j+2])
 }
 for(const [finish,indices] of groups)add('Body',finish,g.clone().setIndex(indices))
 return true
}

export function zTrim(groups,add){
 for(const side of [-1,1]){
  const body=(finish,g)=>add('Body',finish,g)
  // The handles follow the tumblehome and taper towards the belt line.
  for(const [finish,w,d,h,offset] of [['Black',.016,.046,.143,0],['Titanium',.013,.032,.125,.008]]){
   const g=new RoundedBoxGeometry(w,h,d,3,.006),p=g.attributes.position
   for(let j=0;j<p.count;j++){
    const y=p.getY(j)
    p.setXYZ(j,p.getX(j)+side*(.921+offset-.495*y-3.4*y*y),y+.84,p.getZ(j)+.645+.23*y)
   }
   g.computeVertexNormals()
   body(finish,g)
  }
  // Low marker lenses and a pinstripe on the lower sill.
  const sill=new T.CatmullRomCurve3([[-.79,.955],[-.56,.947],[-.13,.95],[.42,.958],[.79,.963],[.86,.964]]
   .map(([z,x])=>new T.Vector3(side*x,.207,z)))
  body('Graphite',new T.TubeGeometry(sill,30,.005,6))
  body('Reflector',new RoundedBoxGeometry(.126,.016,.012,2,.005).rotateY(.19*side).translate(side*.697,.415,2.118))

  // The source has brake discs but no stationary calipers. Keep pad and
  // bridge hardware on the hub and the fasteners on the rotating rim.
  for(const i of [0,1]){
   const corner=i+(side<0?'L':'R')
   const wheel=groups.get('Wheel'+corner+' Rubber')[0]
   const c=new T.Box3().setFromBufferAttribute(wheel.attributes.position).getCenter(new T.Vector3())
   const at=i?-1:1
   const pad=new RoundedBoxGeometry(.076,.176,.076,3,.017)
   const p=pad.attributes.position
   for(let j=0;j<p.count;j++){
    const d=(p.getY(j)/.088)**2
    p.setZ(j,p.getZ(j)*(1-.19*d)-at*d*.021)
   }
   pad.computeVertexNormals()
   add('Brake'+corner,'Caliper',pad.translate(c.x+side*.056,c.y,c.z+at*.176))
   for(const sign of [-1,1]){
    const bridge=new RoundedBoxGeometry(.01,.019,.052,1,.004)
    add('Brake'+corner,'Titanium',bridge.translate(c.x+side*.095,c.y+sign*.046,c.z+at*.17))
   }
   for(let j=0;j<5;j++){
    const a=2*Math.PI*j/5
    const lug=new T.CylinderGeometry(.009,.009,.016,6).rotateZ(Math.PI/2)
    add('Wheel'+corner,'Titanium',lug.translate(c.x+side*.133,c.y+.039*Math.sin(a),c.z+.039*Math.cos(a)))
   }
  }
 }
}
