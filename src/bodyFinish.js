import * as T from 'three'

// Bend the entire bumper assembly as one surface so the grille returns,
// lamp recesses and splitter stay seated against the paint.
export function finishPanels(body,spec,paint,red,white,low){
 const {length,width,axles}=spec,L=length/2,W=width/2
 const sweep=spec.suv?.069:spec.key==='kairo'||spec.type==='Muscle'?.058:spec.type==='Concept'?.156:.116
 const smooth=T.MathUtils.smoothstep
 body.traverse(mesh=>{
  if(!mesh.isMesh)return
  const {geometry:g,material:m}=mesh
  const p=g.attributes.position,n=g.attributes.normal
  if(!spec.imported&&mesh.parent===body&&mesh.name!=='Inspection canopy'){
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(Math.abs(z)<L-.43||y>1.21)continue
    const u=Math.min(1,(Math.abs(z)-L+.43)/.43)
    const sign=Math.sign(z),amount=sweep*(sign>0?.64:1)
    const v=Math.max(0,(y-.81)/.4)
    const a=x/W,offset=amount*a**4,bend=offset*(1-v*v*(3-2*v)),weight=u*u*(3-2*u)
    p.setZ(i,z-sign*bend*weight)
    // Inverse transpose of the local deformation, preserving split normals.
    const nz=n.getZ(i)/(1-bend*6*u*(1-u)/.43)
    const nx=n.getX(i)+nz*sign*4*amount*a**3*weight*(1-v*v*(3-2*v))/W
    const ny=n.getY(i)-nz*sign*offset*weight*6*v*(1-v)/.4
    const inv=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
    n.setXYZ(i,nx*inv,ny*inv,nz*inv)
   }
   g.boundingSphere=g.boundingBox=null
  }
  if(m===paint){
   // Approximate occlusion from the floor and the two wheel wells in rest
   // space. Store normalized bytes so the gradient stays with a dented panel.
   const rgb=new Uint8Array(3*p.count)
   const offset=mesh.parent===body?null:mesh.parent.position
   for(let i=0;i<p.count;i++){
    const y=p.getY(i)+(offset?.y??0),z=p.getZ(i)+(offset?.z??0)
    const x=Math.abs(p.getX(i)+(offset?.x??0))
    const axle=z<0?0:1,r=spec.tires?.[axle][1]??.339
    const gap=Math.hypot(z-L*axles[axle],y-r)-r
    const well=(1-smooth(gap,.023,.157))*smooth(x/W,.65,.94)
    const light=(.56+.44*smooth(y,.08,.67))*(1-.32*well)
    rgb.fill(Math.round(light*255),3*i,3*i+3)
   }
   g.setAttribute('color',new T.BufferAttribute(rgb,3,true))
   m.vertexColors=true
  }
  if(!low&&(m===red||m===white)){
   // Continuous lens pattern across individually modelled LED segments.
   const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    uv.setXY(i,(Math.abs(x)+Math.abs(z)*.38)*5.7,(y+.32*z)*9.6)
   }
   g.setAttribute('uv',uv)
  }
 })
}
