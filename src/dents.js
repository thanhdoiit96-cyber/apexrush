import * as T from 'three'
import {DecalGeometry} from 'three/addons/geometries/DecalGeometry.js'

const {sin,cos,PI}=Math
// DecalGeometry expands every triangle to temporary vertices before clipping.
// Pass a conservative subset in body space, retaining faces spanning the box
// even when none of their vertices are inside it.
function scrapeTarget(coat,point,rotation,size){
  const g=coat,{position,normal}=g.attributes
  const half=size.clone().multiplyScalar(.5)
  const box=new T.Box3(half.clone().negate(),half).applyMatrix4(new T.Matrix4().makeRotationFromEuler(rotation)).translate(point)
  const codes=new Uint8Array(position.count)
  for(let i=0;i<codes.length;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    codes[i]=(x<box.min.x?1:x>box.max.x?2:0)|(y<box.min.y?4:y>box.max.y?8:0)|(z<box.min.z?16:z>box.max.z?32:0)
  }
  const subset=[],index=g.index?.array,count=index?.length??position.count
  for(let i=0;i<count;i+=3){
    const a=index?index[i]:i,b=index?index[i+1]:i+1,c=index?index[i+2]:i+2
    if(!(codes[a]&codes[b]&codes[c]))subset.push(a,b,c)
  }
  const local=new T.BufferGeometry().setAttribute('position',position).setIndex(subset)
  if(normal)local.setAttribute('normal',normal)
  return new T.Mesh(local,null)
}


// Work in chassis coordinates so trim, paint and previous scrapes deform
// together. The worker and synchronous fallback run this same operation.
export function dent(parts,coat,count,{side,power,length,width,contactY}){
  const changed=[]
  const z=side?sin(count*7.1-1.4)*.58:-length*.5
  const x=side?width*.435*side:sin(count*2.91+.72)*width*.295
  const y=contactY+.113*sin(count*2.79)
  const p=new T.Vector3(x,y,z)
  const r=.29+power*.33
  for(const [j,g] of parts.entries()){
    const a=g.attributes.position
    let touched=false
    for(let i=0;i<a.count;i++){
      const xx=a.getX(i),yy=a.getY(i),zz=a.getZ(i)
      const d=((xx-x)**2+((yy-y)*1.18)**2+(zz-z)**2)/(r*r)
      if(d>1)continue
      const wrinkling=.91+.14*sin(yy*56+zz*16+xx*22)+.071*sin(yy*105-zz*22)
      const depth=power*.133*(1-d)**2*wrinkling
      a.setXYZ(i,xx-side*depth,yy+depth*.17*sin(yy*29),zz+(side?0:depth))
      touched=true
    }
    if(touched){
      changed.push(j)
      a.needsUpdate=true;g.computeVertexNormals()
    }
  }
  if(count>=8)return {changed}
  // Project only on the coachwork, never across a wheel opening or glass.
  const rotation=new T.Euler(0,side?side*PI/2:PI,.13*cos(count*4)),size=new T.Vector3(.63,.29,.57)
  const target=scrapeTarget(parts[coat],p,rotation,size)
  const geo=new DecalGeometry(target,p,rotation,size)
  target.geometry.dispose()
  if(!geo.attributes.position.count){geo.dispose();return {changed}}
  return {changed,mark:geo}
}
