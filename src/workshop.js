import * as T from 'three/webgpu'

export function workshop(scene,canvasMap){
 let state=67543
 const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296)
 const wear=canvasMap(1024,1024,(g,w,h)=>{
  g.fillStyle='#bfc1c6';g.fillRect(0,0,w,h)
  // Periodic, multi-scale mottling of the concrete and fine milling lines.
  for(let step=4;step<=1024;step*=2){
   const c=document.createElement('canvas');c.width=c.height=step
   const ctx=c.getContext('2d'),img=ctx.createImageData(step,step)
   for(let i=0;i<step*step;i++){
    const n=random()*255;img.data.set([n,n,n,255],i*4)
   }
   ctx.putImageData(img,0,0)
   g.globalAlpha=step===1024?.24:.104;g.drawImage(c,0,0,w,h)
  }
  g.globalAlpha=1
  for(let i=0;i<1800;i++){
   const x=random()*w,y=random()*h
   g.strokeStyle=i%4?'#14181f34':'#ffffff47';g.lineWidth=random()*.82
   g.beginPath();g.moveTo(x,y);g.lineTo(x+random()*38,y+random()*4-2);g.stroke()
  }
  for(let i=0;i<32;i++){
   g.strokeStyle='#0003';g.lineWidth=random()*1.65
   g.beginPath();g.arc(800,940,490+i*1.63,3.62,4.43);g.stroke()
  }
 })
 wear.colorSpace=T.NoColorSpace;wear.wrapS=wear.wrapT=T.RepeatWrapping;wear.repeat.set(9,9)
 const steel=new T.MeshStandardMaterial({roughness:.31,metalness:.72})
 const enamel=new T.MeshStandardMaterial({roughness:.6,metalness:.14})
 const lamp=new T.MeshBasicMaterial()
 const plate=new T.BoxGeometry(),pipe=new T.CylinderGeometry(.5,.5,1,16)
 const batches=new Map(),o=new T.Object3D(),transform=new T.Matrix4()
 function part(shape,mat,color,x,y,z,w,h,d,rot=0,tilt=0,turn=0){
  const k=shape.id+'-'+mat.id
  if(!batches.has(k))batches.set(k,{shape,mat,items:[]})
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(tilt,turn,rot,'YXZ');o.updateMatrix()
  batches.get(k).items.push([o.matrix.clone().premultiply(transform),new T.Color(color)])
 }
 const panel=(...a)=>part(plate,enamel,...a)
 const rib=(...a)=>part(plate,steel,...a)
 const bulb=(...a)=>part(plate,lamp,...a)
 const shutter=canvasMap(1024,512,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,0,h)
  grad.addColorStop(0,'#161d23');grad.addColorStop(.22,'#39444c');grad.addColorStop(1,'#0f1418')
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  g.fillStyle='#abb6bd';g.font='italic 800 264px Fz Montserrat,sans-serif';g.fillText('07',105,302,305)
  g.fillStyle='#c8e32e';g.fillRect(441,116,8,178)
  g.fillStyle='#c1cbd2';g.font='italic 800 91px Fz Montserrat,sans-serif';g.fillText('APEX RUSH',488,188,505)
  g.font='bold 34px Fz Montserrat,sans-serif';g.fillText('M O T O R S P O R T',491,276)
  for(let i=0;i<26;i++){
   g.fillStyle='#050812aa';g.fillRect(0,i*20,w,3);g.fillStyle='#d1faff22';g.fillRect(0,i*20+3,w,1)
  }
  for(let j=0;j<8500;j++){g.fillStyle='#05070644';g.fillRect(random()*w,random()*h,random()*9,1)}
 })
 const shutterMat=new T.MeshStandardMaterial({map:shutter,metalness:.34,roughness:.52})
 const white=new T.Color(4.3,5.4,6.2),amber=new T.Color(3.4,.56,.08)
 const ring=new T.TorusGeometry(.5,.066,7,28)
 const face=new T.PlaneGeometry()
 const pegboard=new T.MeshStandardMaterial({map:canvasMap(768,224,(g,w,h)=>{
  const wash=g.createLinearGradient(0,0,0,h)
  wash.addColorStop(0,'#d5dee2');wash.addColorStop(.29,'#6a777e');wash.addColorStop(1,'#2f3941')
  g.fillStyle=wash;g.fillRect(0,0,w,h)
  for(let i=4;i<w;i+=9)for(let j=4;j<h;j+=9){
   g.fillStyle='#99a8b0';g.fillRect(i,j+1,3,3)
   g.fillStyle='#0c131b';g.fillRect(i,j,3,3)
  }
 }),metalness:.38,roughness:.51})
 const rubber=0x121519,chrome=0xb4c1c7,red=0xb82215,iron=0x303941,gold=0xe99c23
 function toolWall(x){
  part(face,pegboard,0xffffff,x,2.13,-9.17,4.94,1.45,1)
  for(let j=0;j<11;j++){
   const u=x-2.21+j*.132,len=.58-j*.028
   rib(chrome,u,2.63-len*.5,-9.09,.049,len,.035)
   part(ring,steel,chrome,u,2.63-len,-9.09,.105,.105,.19)
   for(const s of [-1,1])rib(chrome,u+s*.042,2.65,-9.09,.031,.092,.036,-s*.44)
  }
  for(let j=0;j<8;j++){
   const u=x-.56+j*.137
   rib(chrome,u,2.28,-9.08,.027,.48,.027)
   panel(j%3?red:rubber,u,2.61,-9.08,.068,.31,.07)
   rib(chrome,u,2.47,-9.08,.073,.023,.08)
  }
  for(let j=0;j<5;j++){
   const u=x-2.12+j*.55
   panel(iron,u,1.76,-8.98,.51,.24,.34)
   panel(j%2?red:0x214675,u,1.74,-8.79,.51,.19,.07)
   panel(0xe6e0ce,u,1.74,-8.75,.23,.062,.012)
  }
  for(let j=0;j<9;j++){
   const u=x+.97+j*.147
   part(pipe,enamel,[red,0x223c62,0xd9cfaa][j%3],u,1.51,-8.69,.112,.35,.112)
   part(pipe,steel,chrome,u,1.71,-8.69,.083,.06,.083)
   part(pipe,enamel,0xe4dfca,u,1.54,-8.69,.115,.107,.115)
  }
  for(let i=0;i<2;i++){
   const u=x+1.09+i*.78
   for(let j=0;j<4;j++)part(ring,enamel,i?rubber:0xab431a,u,2.27,-9.05+j*.041,.52+j*.033,.55+j*.033,.45)
   rib(chrome,u,2.59,-9.06,.08,.08,.38)
  }
 }
 for(let k=0;k<4;k++){
  transform.makeRotationY(k*Math.PI/2)
  for(const s of [-1,1]){
   const x=s*3
   if(s===1){
    part(plate,shutterMat,0xffffff,x,1.51,-9.59,5.25,3.02,.15)
   }else{
    // Tool drawers, lock rails and a backlit workbench.
    for(let j=-1;j<=1;j++){
     const dx=x+1.61*j
     panel(0x141a20,dx,.65,-8.84,1.57,1.3,.91)
     for(let i=0;i<5;i++){
      panel(j===0?0x762f22:0x2a3843,dx,.21+i*.218,-8.36,1.49,.206,.045)
      rib(0x9daab1,dx,.28+i*.218,-8.318,1.36,.03,.053)
     }
    }
    rib(0x879aa8,x,1.31,-8.8,4.96,.068,1.12)
    toolWall(x)
    bulb(white,x,1.25,-8.27,4.83,.027,.014)
   }
   rib(0x283039,x,3.07,-9.31,5.6,.23,.71)
   for(let j=-1;j<=1;j++)bulb(white,x+j*1.63,2.982,-8.95,1.49,.07,.06)
   for(const a of [-1,1]){
    const dx=x+a*2.59
    rib(0x47535b,dx,1.61,-9.23,.14,3,.18)
    for(let j=0;j<5;j++)panel(0xadb3b4,dx,.31+j*.58,-9.125,.073,.081,.045)
    bulb(amber,dx,2.64,-9.08,.062,.32,.024)
   }
   for(let j=0;j<4;j++){
    const y=3.4+j*.21
    part(pipe,steel,j===1?0x9f3921:0x818d94,x,y,-9.17,.142,6,.142,Math.PI/2)
    for(let a=-2;a<=2;a++)part(pipe,steel,0x313f49,x+a*1.1,y,-9.17,.18,.091,.18,Math.PI/2)
   }
  }
  for(let j=-6;j<=6;j++){
   rib(0x485767,j*.89,4.4,-8.51,.086,1.29,.12,j%2?.78:-.78)
   rib(0x475666,j*.89,4.93,-8.51,.89,.09,.15)
   rib(0x475666,j*.89,3.9,-8.51,.89,.09,.15)
  }
  for(let j=-5;j<=5;j++){
   panel(0x0c1014,j*.66,.002,-3.57,.65,.004,.18)
   for(let l=0;l<11;l++)rib(0x53616a,j*.66-.3+l*.06,.006,-3.57,.034,.006,.17)
  }
 }
 // Stack tyres on two-tier steel racks set diagonally across the corners.
 const profile=[[.22,-.122],[.245,-.145],[.321,-.139],[.35,-.109],[.353,-.072],[.345,-.067],[.353,-.062],[.353,-.01],[.345,0],[.353,.01],[.353,.062],[.345,.067],[.353,.072],[.35,.109],[.321,.139],[.245,.145],[.22,.122],[.22,-.122]]
 const tyre=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),36)
 function wheel(x,y,z,alloy){
  const hub=(color,r,depth,offset)=>part(pipe,steel,color,x,y,z+offset,r,depth,r,0,Math.PI/2)
  part(tyre,enamel,rubber,x,y,z,1,1,1,0,Math.PI/2)
  part(ring,steel,alloy,x,y,z+.133,.431,.431,.34)
  hub(0x171b21,.445,.1,0)
  hub(0x747a7f,.365,.018,.062)
  hub(iron,.144,.055,.084)
  hub(alloy,.103,.061,.121)
  hub(0x131821,.048,.03,.151)
  panel(red,x+.16,y,z+.093,.07,.172,.045)
  for(let j=0;j<10;j++){
   const a=j*Math.PI*.2
   rib(alloy,x+.131*Math.sin(a),y+.131*Math.cos(a),z+.134,.022,.175,.023,-a+.13)
  }
 }
 for(let k=0;k<4;k++){
  transform.makeRotationY(Math.PI*(k*.5+.25))
  const z=-9.89
  for(const x of [-1.86,1.86])for(const dz of [-.37,.37]){
   rib(iron,x,1.52,z+dz,.082,3.04,.082)
   panel(red,x,1.44,z+dz,.087,.29,.087)
  }
  for(let row=0;row<3;row++){
   const y=.16+row*.89
   for(const dz of [-.27,.27])rib(0x475159,0,y,z+dz,3.76,.119,.077)
   if(row===2)continue
   for(let j=-5;j<=5;j++){
    const x=j*.328
    part(tyre,enamel,rubber,x,y+.32,z,1,1,1,Math.PI/2)
    if((j+row)%3===0)panel(j%2?0xe5e2d4:gold,x,y+.32,z+.354,.112,.075,.006)
   }
  }
  for(let i=-1;i<=1;i++)wheel(i*.83,2.325,z+.12,[chrome,0xac8254,0x8795a1][i+1])
  rib(iron,0,2.93,z,3.89,.17,.85)
  bulb(k%2?white:amber,0,2.84,z+.45,3.62,.044,.048)
  // Roll cabinet, casters, sockets and a driver on its worktop.
  const x=-1.59
  panel(red,x,.66,-8.41,1.24,1.02,.69)
  panel(rubber,x,1.193,-8.41,1.28,.065,.72)
  for(let j=0;j<6;j++){
   panel(j===0?0x781a15:0xc42917,x,.285+j*.145,-8.054,1.13,.131,.05)
   rib(chrome,x,.34+j*.145,-8.012,1.04,.023,.043)
  }
  for(const s of [-1,1])for(const dz of [-.25,.25]){
   rib(iron,x+s*.49,.15,-8.41+dz,.08,.14,.086)
   part(pipe,enamel,rubber,x+s*.49,.081,-8.41+dz,.157,.08,.157,0,Math.PI/2)
  }
  for(let j=0;j<8;j++)part(pipe,steel,chrome,x-.53+.073*j,1.29,-8.29,.052,.13,.052)
  panel(red,x+.24,1.36,-8.34,.078,.29,.1,.23)
  panel(iron,x+.26,1.24,-8.34,.21,.07,.14)
  part(pipe,enamel,red,x+.25,1.51,-8.34,.152,.28,.152,Math.PI/2)
  part(pipe,steel,chrome,x+.44,1.51,-8.34,.071,.14,.071,Math.PI/2)
  // Service posts, hydraulic rams and retracted swing arms.
  transform.makeRotationY(k*Math.PI/2)
  const px=5.38
  rib(iron,px,.068,-6.55,.72,.135,.83)
  panel(0x234763,px,1.92,-6.55,.42,3.84,.48)
  rib(rubber,px,1.91,-6.29,.23,3.6,.06)
  part(pipe,steel,chrome,px,1.96,-6.244,.092,3.54,.092)
  panel(gold,px,.53,-6.19,.51,.74,.25)
  for(let j=0;j<4;j++)panel(rubber,px,.283+j*.15,-6.05,.48,.054,.025,.23)
  rib(iron,px,3.87,-6.55,.53,.11,.54)
  bulb(amber,px,3.43,-6.28,.31,.11,.025)
  for(const s of [-1,1]){
   panel(gold,px+s*.62,.235,-6.16,1.25,.16,.23)
   part(pipe,enamel,rubber,px+s*1.23,.35,-6.16,.186,.1,.186)
  }
  // Compressed air bottles with brass valves and hose coils.
  for(const s of [-1,1]){
   const u=px-(.98+s*.19)
   part(pipe,enamel,s>0?0x9e1c12:0x25688a,u,.7,-7.36,.328,1.4,.328)
   part(pipe,steel,chrome,u,1.38,-7.36,.331,.092,.331)
   part(pipe,steel,gold,u,1.48,-7.36,.099,.13,.099)
   part(pipe,enamel,red,u,1.56,-7.36,.18,.045,.18)
   part(pipe,enamel,0xe0dcce,u,1.08,-7.36,.333,.22,.333)
  }
  for(let j=0;j<5;j++)part(ring,enamel,0x17171b,px,1.97,-6.08+j*.05,.56,.81,.46)
 }
 for(const {shape,mat,items} of batches.values()){
  const mesh=new T.InstancedMesh(shape,mat,items.length)
  items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
  mesh.receiveShadow=true
  scene.add(mesh)
 }
 const overhead=new T.PointLight(0x94daff,22,9)
 overhead.position.set(-4,3.5,-6);scene.add(overhead)
 const workLight=new T.PointLight(0xffbe7c,10,6)
 workLight.position.set(5.9,2.7,6.45);scene.add(workLight)
 return wear
}
