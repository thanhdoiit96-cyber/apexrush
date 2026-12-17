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
 function part(shape,mat,color,x,y,z,w,h,d,rot=0){
  const k=shape.id+'-'+mat.id
  if(!batches.has(k))batches.set(k,{shape,mat,items:[]})
  o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,0,rot);o.updateMatrix()
  batches.get(k).items.push([o.matrix.clone().premultiply(transform),new T.Color(color)])
 }
 const panel=(...a)=>part(plate,enamel,...a)
 const rib=(...a)=>part(plate,steel,...a)
 const bulb=(...a)=>part(plate,lamp,...a)
 const shutter=canvasMap(1024,512,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,0,h)
  grad.addColorStop(0,'#161d23');grad.addColorStop(.22,'#39444c');grad.addColorStop(1,'#0f1418')
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  g.fillStyle='#abb6bd';g.font='italic 900 264px Arial';g.fillText('07',78,302)
  g.fillStyle='#c8e32e';g.fillRect(441,116,8,178)
  g.fillStyle='#c1cbd2';g.font='italic 900 76px Arial';g.fillText('APEX RUSH',488,188)
  g.font='bold 34px Arial';g.fillText('M O T O R S P O R T',491,276)
  for(let i=0;i<26;i++){
   g.fillStyle='#050812aa';g.fillRect(0,i*20,w,3);g.fillStyle='#d1faff22';g.fillRect(0,i*20+3,w,1)
  }
  for(let j=0;j<8500;j++){g.fillStyle='#05070644';g.fillRect(random()*w,random()*h,random()*9,1)}
 })
 const shutterMat=new T.MeshStandardMaterial({map:shutter,metalness:.34,roughness:.52})
 const white=new T.Color(4.3,5.4,6.2),amber=new T.Color(3.4,.56,.08)
 for(let k=0;k<4;k++){
  transform.makeRotationY(k*Math.PI/2)
  for(const s of [-1,1]){
   const x=s*3
   if(s===1){
    part(plate,shutterMat,0xffffff,x,1.51,-9.59,5.25,3.02,.15)
   }else{
    // Battery and tool drawers, lock rails, illuminated diagnostic screens.
    for(let j=-1;j<=1;j++){
     const dx=x+1.61*j
     panel(0x141a20,dx,.65,-8.84,1.57,1.3,.91)
     for(let i=0;i<5;i++){
      panel(j===0?0x762f22:0x2a3843,dx,.21+i*.218,-8.36,1.49,.206,.045)
      rib(0x9daab1,dx,.28+i*.218,-8.318,1.36,.03,.053)
     }
     panel(0x070d14,dx,2.15,-9.32,1.39,1.1,.22)
     bulb(0x244450,dx,2.15,-9.19,1.28,.94,.04)
     for(let i=0;i<10;i++){
      const w=random()*.52+.14
      bulb(i%3?0x73a1b0:0xb3edee,dx-.51+w*.5,2.52-i*.079,-9.16,w,.024,.01)
     }
    }
    rib(0x879aa8,x,1.31,-8.8,4.96,.068,1.12)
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
 for(const {shape,mat,items} of batches.values()){
  const mesh=new T.InstancedMesh(shape,mat,items.length)
  items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
  scene.add(mesh)
 }
 const overhead=new T.PointLight(0x94daff,22,9)
 overhead.position.set(-4,3.5,-6);scene.add(overhead)
 return wear
}
