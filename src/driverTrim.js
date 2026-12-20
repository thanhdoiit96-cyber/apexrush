import * as T from 'three/webgpu'
import {parts} from './driver.js'

const v=(...p)=>new T.Vector3(...p)
const steel=0x929da3,black=0x090c11,slate=0x343b41,shadow=0x14181d

// Tileable woven twill and pebbled steering leather. The same height field
// changes the roughness response and breaks up glints on grazing surfaces.
function surface(twill){
 const n=128,data=new Uint8Array(n*n*4)
 let seed=81
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  seed=Math.imul(seed,1664525)+1013904223>>>0
  const grain=(seed/4294967296-.5)
  const warp=((x>>3)+(y>>3))%4<2
  const line=(warp?x:y)%8
  const fibre=Math.sin((line+.5)*Math.PI/8)
  const nick=((x+((y>>3)&1)*4)%8-4)**2+(y%8-4)**2
  const value=twill?145+fibre*(warp?72:37)+grain*18:217+grain*48-(nick<=2?105:0)
  data.set([value,value,value,255],4*(x+y*n))
 }
 const texture=new T.DataTexture(data,n,n)
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 texture.magFilter=T.LinearFilter
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.generateMipmaps=true
 texture.anisotropy=4
 texture.needsUpdate=true
 return texture
}

export function leatherRim(rim){
 const tex=surface(false)
 tex.repeat.set(9,1)
 rim.material.map=tex
 rim.material.bumpMap=tex
 rim.material.bumpScale=.00066
 rim.material.roughness=.62
 rim.material.envMapIntensity=.65
}

// Sleeve coordinates run from elbow (0) to wrist (1). The original
// skeleton scales this span and rotates it through each steering input.
export function racingCuffs(pilot){
 const cloth=new T.CylinderGeometry(1,1,1,32,64,true)
 const {position,uv}=cloth.attributes
 for(let i=0;i<position.count;i++){
  const t=position.getY(i)+.5,a=uv.getX(i)*Math.PI*2
  const fold=Math.sin(43*t+2*Math.cos(a*2)+Math.sin(t*12-a))
  const seam=Math.cos(6*a)**18
  const radius=.061-.017*t+.003*fold*(1-t)+.0016*seam+Math.exp(-((t-.605)**2)*2400)*.0023
  position.setXYZ(i,radius*position.getX(i),t*.654,radius*position.getZ(i))
 }
 cloth.computeVertexNormals()
 const tex=surface(true)
 tex.repeat.set(3,2)
 const material=new T.MeshStandardMaterial({color:0x253451,map:tex,bumpMap:tex,bumpScale:.00055,roughness:.82})
 const cuffs=[]
 for(const arm of pilot.children.filter(n=>n.name==='Gauntlet')){
  const cuff=new T.Mesh(cloth,material)
  cuff.name='Nomex cuff'
  cuff.receiveShadow=true
  cuff.visible=false
  arm.add(cuff)
  cuffs.push(cuff)
 }
 return active=>{for(const cuff of cuffs)cuff.visible=active}
}

export function gloveDetail(grip){
 const fabric=parts()
 for(const side of [-1,1]){
  const x=side*.158
  // Contrast panels sewn round each knuckle, facing back at the driver.
  for(let i=0;i<4;i++){
   const u=i-1.5
   fabric.oval(slate,x+side*u*.013,.042-Math.abs(u)*.003,.046,.006,.01,.006)
   fabric.bar(black,v(x+u*.014,.036,.052),v(x+u*.014,.027,.056),.0015)
  }
  fabric.oval(shadow,x-side*.031,.016,.018,.015,.032,.025,-.28)
  fabric.bar(0x8898a3,v(x+.027*side,.044,.039),v(x+.034*side,-.006,.042),.0016)
 }
 return fabric.mesh(grip,'Glove seams',new T.MeshStandardMaterial({vertexColors:true,roughness:.82}))
}

export function consoleTrim(node,dash,wheel,trim,mid,width){
 const mouldings=parts()
 const box=(part,c,x,y,z,w,h,d,angle=0,turn=0)=>part.add(
   new T.BoxGeometry(w,h,d).rotateZ(angle).rotateY(turn),c,x,y,z)
 function ring(part,c,x,y,z,r,gauge,sweep=2*Math.PI,angle=0){
  part.add(new T.TorusGeometry(r,gauge,6,Math.ceil(48*sweep/(2*Math.PI)),sweep).rotateZ(angle),c,x,y,z)
 }
 function dial(part,c,x,y,z,r,d){
  part.add(new T.CylinderGeometry(r,r,d,40).rotateX(Math.PI/2),c,x,y,z)
 }
 // Driver-facing curved carbon band. A horizontal UV projection keeps the
 // two-over-two weave continuous across the vents and the hidden sections.
 const belt=new T.PlaneGeometry(width,.108,32,10)
 const pos=belt.attributes.position,uv=belt.attributes.uv
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i)
  pos.setZ(i,.013*(x*x-9*y*y))
  uv.setXY(i,(x+y)*5.5,(y-x)*5.5)
 }
 belt.computeVertexNormals()
 mouldings.add(belt,0x465369,mid,-.265,-.592)
 const weave=surface(true)
 mouldings.mesh(node,'Woven dash insert',new T.MeshStandardMaterial({
  vertexColors:true,map:weave,bumpMap:weave,bumpScale:.0004,roughness:.38,metalness:.42,envMapIntensity:.55
 }))
 // Rubber seam, redressed edge and twin rows of contrast stitches.
 for(const s of [-1,1]){
  box(dash,black,mid,-.265+s*.055,-.577,width,.006,.009)
  box(dash,steel,mid,-.265+s*.05,-.577,width,.002,.004)
  for(let i=-54;i<=88;i++){
   const x=i*.011
   if(Math.abs(x-mid)<width*.48)box(dash,0xaeb6b3,x,-.265+s*.043,-.574,.006,.0012,.002,-.22)
  }
 }
 // Turbine vents with a deep, recessed cone and an adjustable centre tab.
 for(const x of [-.337,.221]){
  const y=-.276,z=-.554
  dial(dash,black,x,y,z,.066,.047)
  ring(dash,steel,x,y,z+.024,.06,.004)
  ring(dash,slate,x,y,z+.029,.053,.005)
  ring(dash,trim,x,y,z+.029,.048,.0013)
  for(let i=0;i<13;i++){
   const a=2*Math.PI*i/13
   box(dash,0x555e64,x+Math.cos(a)*.032,y+Math.sin(a)*.032,z+.026,.038,.002,.008,a+.39)
  }
  dial(dash,slate,x,y,z+.032,.018,.013)
  ring(dash,steel,x,y,z+.04,.016,.0012)
  box(dash,steel,x,y,z+.041,.026,.004,.003)
 }
 // Centre stack electronics under the navigator. Position its controls
 // along the same rake to avoid floating or clipping into the screen.
 const turn=-.57
 box(dash,shadow,.414,-.43,-.495,.274,.11,.083,0,turn)
 for(let i=-1;i<=1;i++){
  const x=.407+i*.077,y=-.424,z=-.438+i*.049
  dial(dash,black,x,y,z,.025,.032)
  ring(dash,steel,x,y,z+.015,.024,.002)
  ring(dash,0x6fbcd7,x,y,z+.016,.019,.001)
  for(let j=0;j<11;j++){
   const a=j*.47-.78
   box(dash,j===7?trim:steel,x+.028*Math.cos(a),y+.028*Math.sin(a),z+.018,.003,.0012,.002,a)
  }
  box(dash,steel,x,y+.012,z+.017,.002,.01,.003)
 }
 // Embossed centre marker and seam running inside the steering rim.
 ring(wheel,slate,0,0,.015,.1435,.0018)
 for(let i=0;i<88;i++){
  const a=i*Math.PI/44
  box(wheel,0xb3b4bc,.144*Math.cos(a),.144*Math.sin(a),.018,.005,.0015,.0016,a+1.14)
 }
 for(const s of [-1,1]){
  box(wheel,black,s*.088,.007,.021,.077,.028,.007,.12*s)
  for(let j=0;j<3;j++){
   const x=s*(.106-.02*j)
   dial(wheel,black,x,.007,.025,.009,.007)
   dial(wheel,[0xe55534,0x2c9cf5,0xadca4b][j],x,.007,.03,.007,.005)
   ring(wheel,steel,x,.007,.028,.008,.0008)
   box(wheel,0xe7ebec,x,.007,.033,.007,.0013,.001)
   if(j===0)box(wheel,0xe7ebec,x,.007,.033,.0013,.007,.001)
  }
 }
}
