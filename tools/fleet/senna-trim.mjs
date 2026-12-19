import {Box3,Vector3,PlaneGeometry} from 'three'

// The source includes a studio floor and two light cards. Exclude them before
// measuring the body, otherwise its bounding box would span the entire studio.
export function isolateSenna(scene){
 const discard=[]
 scene.traverse(o=>{
  if(o.isMesh&&(o.material.name==='M31'||o.material.name==='M20'&&o.geometry.index.count===6))discard.push(o)
 })
 discard.forEach(o=>o.removeFromParent())
}
export function sennaMaterial(id){
 if(id>=23)return id%2?['Caliper','Brake']:['Rim','Wheel']
 const finish=['Carbon','Lens','Graphite','Titanium','Paint','Paint','Black','Glass','White',
   'Lining','Satin','Red','Aluminium','Black','Suede','Oxblood','Graphite','Oxblood','Suede',
   'Display','Carbon','Black','Satin'][id]
 return [finish,id>=14&&id<=19?'Cockpit':'Body']
}

// Recess fine radiator cores behind the splitter and side ducts. The
// original model leaves the floor and the back sides of the tyres exposed.
export function sennaCores(add){
 for(const side of [-1,1]){
  add('Body','Void',new PlaneGeometry(.279,.219).rotateY(-side*.24).translate(side*.741,.265,-1.81))
  add('Body','Void',new PlaneGeometry(.414,.186).rotateY(-side*.12).translate(side*.207,.246,-2.071))
 }
}

export function splitSenna(id,g,add){
 const wheel=id>=24&&id%2===0
 if(!wheel&&id!==8)return false
 const p=g.attributes.position,idx=g.index.array
 const centre=new Box3().setFromBufferAttribute(p).getCenter(new Vector3())
 const corner=(centre.z<0?'0':'1')+(centre.x<0?'L':'R')
 const groups={}
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i],b=idx[i+1],c=idx[i+2]
  const z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3
  const y=(p.getY(a)+p.getY(b)+p.getY(c))/3
  let finish
  if(wheel){
   // The source has one material per corner combining tyre, rim and disc.
   const r=Math.hypot(y-centre.y,z-centre.z)
   const x=Math.abs((p.getX(a)+p.getX(b)+p.getX(c))/3)-Math.abs(centre.x)
   finish=r>.279?'Rubber':r<.217&&x<.014?'Rotor':'Rim'
  }else finish=z<0&&y>.53?'White':z>0?'Reflector':'Titanium'
  ;(groups[finish]??=[]).push(a,b,c)
 }
 for(const [finish,indices] of Object.entries(groups))add(wheel?'Wheel'+corner:'Body',finish,g.clone().setIndex(indices))
 return true
}
