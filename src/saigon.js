import * as T from 'three'
import {MeshBasicNodeMaterial} from 'three/webgpu'
import {attribute,cameraPosition,cameraProjectionMatrix,cameraViewMatrix,positionGeometry,screenSize,varying,vec4} from 'three/tsl'

// East and north in the same coordinate system as the track survey.
// Keep the two silhouettes readable from the approach to the bridge.
export function protectedView(x,n,w){
 return (n>70&&n<490+w)||(n>405&&n<855&&Math.abs(x)<330+w)||
   (Math.abs(x-857)<90+w&&n>700&&n<1050)||
   (Math.abs(x-1158)<80+w&&n>-160&&n<720)
}

function canvas(w,h,paint){
 const c=document.createElement('canvas')
 c.width=w;c.height=h;paint(c.getContext('2d'),w,h)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return map
}

function sign(text,bg,ink,subtitle=''){
 const map=canvas(1024,192,(g,w,h)=>{
  g.fillStyle=bg;g.fillRect(0,0,w,h)
  g.strokeStyle=ink;g.lineWidth=6;g.strokeRect(8,8,w-16,h-16)
  g.textAlign='center';g.fillStyle=ink
  g.font='bold 88px Fz Montserrat';g.fillText(text,512,subtitle?101:126,960)
  if(subtitle){g.font='bold 39px Fz Montserrat';g.fillText(subtitle,512,157,950)}
 })
 return new T.MeshBasicMaterial({map,toneMapped:false})
}

// A curtain wall with independently lit bays, continuous floor slabs and
// reflections of adjacent buildings down the darker columns of glass.
function curtain(seed,cols,floors){
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const map=canvas(cols*20,floors*24,(g,w,h)=>{
  g.fillStyle='#0b1a28';g.fillRect(0,0,w,h)
  for(let i=0;i<cols;i++){
   const b=Math.round(24+16*Math.sin(i*.5)+9*random())
   for(let j=0;j<floors;j++){
    const x=20*i,y=24*j
    g.fillStyle=random()<.32?['#f1b463','#f8e7ca','#87acbc','#bddafa'][Math.floor(random()*4)]:
      'rgb('+b+','+(b+23)+','+(b+42)+')'
    g.fillRect(x+1,y,18,19)
    g.fillStyle='#020e1a99';g.fillRect(x+1,y+8+random()*10,19,11)
    g.fillRect(x+random()*13,y+4,2,15)
    g.fillStyle='#83a6bb';g.fillRect(x,y+21,20,1)
   }
  }
 })
 return new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:1.2,metalness:.46,roughness:.17})
}

// One tapered, elliptical shell with an offset crown, continuous UVs and
// a subtle lip at each slab. Positive local z faces the river.
function lotus(){
 const p=[],uv=[],idx=[],sides=80
 for(let i=0;i<=68;i++){
  const t=i/68,w=21-11*t*t+3*Math.sin(t*Math.PI)
  for(let j=0;j<=sides;j++){
   const a=2*Math.PI*j/sides
   p.push(Math.cos(a)*w+9*t*t,t*165,Math.sin(a)*w*.84)
   uv.push(j/sides,t)
   const k=i*(sides+1)+j
   if(i&&j)idx.push(k-sides-2,k-1,k,k-sides-2,k,k-sides-1)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals()
 return geo
}

// These landmarks are visible across several non-adjacent sections. Keep
// them in fixed world coordinates, batched per site for frustum culling.
function site(group,name,x,y,n,angle=0){
 const root=new T.Group(),batches=new Map(),obj=new T.Object3D()
 root.position.set(x,y,-n);root.rotation.y=angle;root.name=name
 group.add(root)
 function put(shape,material,color,x,y,z,w,h,d,rot=0,rx=0,rz=0){
  const key=shape.uuid+material.uuid
  if(!batches.has(key))batches.set(key,{shape,material,items:[]})
  obj.position.set(x,y,z);obj.scale.set(w,h,d)
  if(rot.isQuaternion)obj.quaternion.copy(rot)
  else obj.rotation.set(rx,rot,rz,'YXZ')
  obj.updateMatrix()
  batches.get(key).items.push([obj.matrix.clone(),new T.Color(color)])
 }
 function finish(){
  for(const {shape,material,items} of batches.values()){
   const mesh=new T.InstancedMesh(shape,material,items.length)
   items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
   mesh.layers.enable(2);mesh.receiveShadow=true;root.add(mesh)
  }
  batches.clear()
 }
 return {put,finish,root}
}

function skyline({group,wall,light,steel,basic,cube,globe,route}){
 const round=new T.CylinderGeometry(.5,.5,1,64)
 const warm=0xffcb78,ice=0x79dfff
 {
  const {put,finish}=site(group,'Bitexco Financial Tower',-192,-3,682)
  put(lotus(),curtain(37,64,68),0xffffff,0,0,0,1,1,1)
  for(let i=0;i<=68;i++){
   const t=i/68,w=21-11*t*t+3*Math.sin(t*Math.PI)
   put(round,i===68||i===49?light:steel,i===68?ice:0x9db6ce,9*t*t,165*t,0,2*w+.48,i===68?1.34:.31,1.68*w+.4)
  }
  // Cantilevered landing deck, tapered strut, illuminated rim and beacons.
  put(cube,steel,0x99aabd,20,119,6,32,2.6,14,-.31)
  put(round,steel,0x8199a2,31,119.6,10,26,1.83,26)
  put(round,light,0xffd497,31,120.56,10,26.4,.83,26.4)
  put(round,basic,0x274856,31,120.93,10,26,.25,26)
  for(const s of [-1,1])put(cube,steel,0x8ca6b1,23,114,7+s*3,16,1.5,1.3,-.31,0,.56)
  for(let i=0;i<16;i++){
   const a=i*Math.PI/8
   put(globe,light,0xff4550,31+12.7*Math.sin(a),121.45,10+12.7*Math.cos(a),.5,.62,.5)
  }
  put(round,steel,0x5489ab,9,166,0,17,2,14)
  put(globe,light,0xff3532,9,167.6,0,1.1,1.1,1.1)
  finish()
 }
 {
  const {put,finish}=site(group,'Landmark 81',232,-3,819,-.37)
  const glass=curtain(81,10,78)
  const heights=[[88,138,114],[174,224,192],[109,153,129]]
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   const x=(i-1)*16,z=(j-1)*16,h=heights[i][j]
   put(cube,glass,0xcce5fa,x,h/2,z,15.9,h,15.9)
   for(const a of [-1,1])for(const b of [-1,1]){
    put(cube,light,(i+j)%2?ice:0xffd9a6,x+a*7.97,h/2,z+b*7.97,1.02,h,1.02)
   }
   for(const dy of [0,-2,-6])put(cube,light,dy?0x63baff:0xffe7bf,x,h+dy,z,16.25,.68,16.25)
   put(cube,steel,0x194060,x,h+1,z,12,1.5,12)
   put(globe,light,0xff4033,x+6,h+2,z+6,.91,.91,.91)
  }
  for(let i=0;i<4;i++)put(cube,light,i%2?0xc4eaff:0x52bfff,0,228+i*7,0,9-i*2.6,7.3,9-i*2.6)
  put(round,light,0xfae9ce,0,258,0,.92,14,.92)
  put(globe,light,0xff3021,0,265,0,1.9,2,1.9)
  finish()
 }
 const {put,finish}=site(group,'Sài Gòn · river skyline',0,-4,0)
 // At the far bank a single window is often smaller than a pixel. Group
 // rooms by tenancy and leave a few illuminated service floors unbroken.
 // Unlit material keeps the distant windows out of local light evaluation.
 let seed=812
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const windows=canvas(256,512,g=>{
  g.fillStyle='#0e1727';g.fillRect(0,0,256,512)
  for(let y=0;y<512;y+=16){
   const occupied=rnd()*.64
   for(let x=0;x<256;){
    const end=x+16*(1+Math.floor(3*rnd()))
    const lit=rnd()<occupied
    g.fillStyle=lit?['#ffe2b7','#9addff','#ffb66e','#eceeff'][Math.floor(4*rnd())]:'#1c2b43'
    for(;x<end;x+=16)g.fillRect(x+2,y+2,13,lit?8+rnd()*4:10)
   }
   if(y%144===0){g.fillStyle='#7296bc';g.fillRect(0,y,256,3)}
  }
 })
 const distant=new T.MeshBasicMaterial({map:windows,color:new T.Color(2.4,2.4,2.4)})
 const trim=new T.MeshBasicMaterial({color:new T.Color(2,2,2)})
 function block(x,n,h,w){
  if(route.some(p=>(p.x-x)**2+(p.z+n)**2<(w*.72+24)**2))return
  const tint=[0xffdec2,0x9bb4da,0xe4f4ff,0x788fc1][Math.floor(rnd()*4)]
  const crown=rnd()<.45?warm:ice
  const yaw=(rnd()-.5)*.8,upper=h*(.64+.24*rnd()),depth=w*(.69+.23*rnd())
  put(cube,distant,tint,x,upper/2,-n,w,upper,depth,yaw)
  put(cube,distant,tint,x,(h+upper)*.5,-n,w*.81,h-upper,depth*.83,yaw)
  put(cube,trim,0x202b46,x,h+1,-n,w*.48,2.2,depth*.54,yaw)
  if(rnd()<.68)put(cube,trim,crown,x,h,-n,w*.84,1.1,depth*.86,yaw)
  if(rnd()<.35){
   put(cube,trim,0x333c53,x,h+6,-n,.68,9,.68)
   put(cube,trim,0xff3521,x,h+11,-n,1.5,1.5,1.5)
  }
 }
 for(let j=-22;j<=25;j++){
  block(j*54,1160+rnd()*84,28+rnd()**2*114,24+rnd()*19)
 }
 // Keep the central sight lines to Bitexco and Landmark 81 open.
 for(const side of [-1,1])for(let j=0;j<11;j++){
  block(side*(468+j*43),687+rnd()*86,31+rnd()**2*122,20+rnd()*16)
 }
 for(const [x,n,h] of [[-305,663,63],[-257,719,34],[-117,645,56],[-73,630,29],[67,592,38],[125,576,56],[196,614,48],[293,710,76],[307,836,106]]){
  put(cube,wall,0xeaf2ff,x,h/2,-n,34,h,36)
  put(cube,light,warm,x,h,-n,34.4,.55,36.4)
 }
 finish()
}

// The 146 mm stays are subpixel near the mast. Expand the silhouette by
// half a pixel on each side, then integrate the covered width. Keep offsets
// in metres for perspective-correct interpolation along the full span.
function bridgeStays(group){
 const points=[],axes=[],sides=[],colors=[],indices=[]
 function add(a,b,tint){
  const k=sides.length,axis=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize()
  const color=new T.Color(tint)
  for(const p of [a,b])for(const side of [-1,1]){
   points.push(...p);axes.push(axis.x,axis.y,axis.z);sides.push(side)
   colors.push(color.r,color.g,color.b)
  }
  indices.push(k,k+1,k+2,k+2,k+1,k+3)
 }
 function finish(){
  const geometry=new T.BufferGeometry()
  for(const [name,data,n] of [['position',points,3],['axis',axes,3],['edge',sides,1],['color',colors,3]]){
   geometry.setAttribute(name,new T.Float32BufferAttribute(data,n))
  }
  geometry.setIndex(indices)
  const material=new MeshBasicNodeMaterial({vertexColors:true,side:T.DoubleSide,forceSinglePass:true,
   transparent:true,depthWrite:false})
  const depth=cameraViewMatrix.mul(vec4(positionGeometry,1)).z.negate().max(.1)
  const pixel=depth.mul(2).div(screenSize.y.mul(cameraProjectionMatrix.element(1).y.abs()))
  const radius=.073
  const offset=attribute('edge','float').mul(pixel.mul(.5).add(radius))
  const perpendicular=attribute('axis','vec3').cross(cameraPosition.sub(positionGeometry))
  material.positionNode=positionGeometry.add(perpendicular.normalize().mul(offset))
  const footprint=varying(pixel)
  const inside=footprint.mul(.5).add(radius).sub(varying(offset).abs())
  material.opacityNode=inside.min(radius*2).div(footprint).saturate()
  const stays=new T.Mesh(geometry,material)
  stays.name='Ba Son · cable stays'
  stays.layers.enable(2)
  stays.userData.reflectInCity=true
  group.add(stays)
 }
 return {add,finish}
}

function baSon({group,track,cube,light,basic,steel,pole,globe}){
 const {put,finish}=site(group,'Cầu Ba Son',0,0,0)
 const stays=bridgeStays(group)
 function rod(a,b,w,c,m=steel){
  const p=new T.Vector3(...a),q=new T.Vector3(...b),v=q.clone().sub(p)
  const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize())
  put(pole,m,c,...p.lerp(q,.5).toArray(),w,v.length(),w,rot)
 }
 const point=(d,x,y)=>{
  const p=track.sample(d,x).pos
  return [p.x,p.y+y,p.z]
 }
 // The forked foot leaves the racing surface clear beneath a single
 // curved mast. Attachment points follow the graded deck.
 const spine=(s,t)=>[s*(13.2*Math.max(0,1-(Math.max(0,t-.16)/.27)**1.55)**1.58+1.08),-4+113*t,-291+54*t*t-8*t]
 for(const s of [-1,1]){
  for(let i=0;i<44;i++){
   const a=spine(s,i/44),b=spine(s,(i+1)/44),w=5.7-i*.083
   rod(a,b,w,0xc6d3e1,basic)
   const strip=(p,r)=>[p[0]+s*r*.18,p[1],p[2]+r*.48]
   rod(strip(a,w),strip(b,w-.083),.5,0x96dfff,light)
  }
  put(cube,basic,0x747a87,s*14,-3,-291,9,9,23)
  put(globe,light,0xff2722,s,109,-245,.95,1.15,.95)
  for(const dir of [-1,1])for(let j=0;j<18;j++){
   const d=291+dir*(28+j*(dir<0?9.8:7.25))
   const a=spine(s,.435+.031*j),b=point(d,11.46*s,1.12)
   a[0]+=s*1.15
   stays.add(a,b,dir===-1?0xffd390:0xa6deff)
   rod(b,new T.Vector3(...b).lerp(new T.Vector3(...a),.047).toArray(),.36,0xd5dce6)
   put(cube,basic,0x8c9aaf,...point(d,s*11.46,.48),1.04,1.44,1.8)
   put(cube,light,0xffb04c,...point(d,s*10.9,.86),.061,.32,1.02)
  }
 }
 for(let d=55;d<458;d+=6){
  const a=track.sample(d),pitch=Math.asin(a.forward.y),yaw=Math.atan2(-a.forward.x,-a.forward.z)
  put(cube,basic,0x758596,...point(d,0,-1.3),26,2.3,6.4,yaw,pitch)
  for(const s of [-1,1]){
   for(const y of [.44,.82,1.19])rod(point(d,s*12.4,y),point(d+6,s*12.4,y),.09,y>1?0xffbc51:0x92a0bd,y>1?light:steel)
   put(pole,steel,0x526784,...point(d,s*12.4,.6),.14,1.6,.14)
  }
  if((d-55)%66===0){
   const y=a.pos.y
   put(pole,basic,0xafb2b6,a.pos.x,(y-14)/2,a.pos.z,4.4,y+10,5.8)
   put(cube,basic,0x788292,...point(d,0,-3.3),21,2,5)
  }
 }
 stays.finish()
 finish()
}

function market({group,cube,light,steel,basic,pole,globe}){
 const {put,finish}=site(group,'Chợ Bến Thành',848,0,945)
 const stucco=new T.MeshStandardMaterial({color:0xffe3b6,roughness:.81,emissive:0xac6e33,emissiveIntensity:.49})
 const clay=new T.MeshStandardMaterial({color:0xc66336,roughness:.76,emissive:0x762212})
 const dial=canvas(512,512,g=>{
  g.fillStyle='#ffeed0';g.fillRect(0,0,512,512)
  g.translate(256,256);g.fillStyle='#080e15'
  for(let i=0;i<60;i++){g.fillRect(-5,-239,i%5?7:15,i%5?16:43);g.rotate(Math.PI/30)}
  g.rotate(-1.12);g.fillRect(-17,-144,34,160);g.rotate(2.1);g.fillRect(-11,-199,22,225)
 })
 const clock=new T.MeshBasicMaterial({map:dial,toneMapped:false})
 const panel=new T.PlaneGeometry()
 put(cube,stucco,0xffffff,0,4,-14,112,13,36)
 put(cube,basic,0x807366,0,-.97,12,132,2,36)
 for(let i=-72;i<=72;i++)put(cube,clay,0x993b25,i*.8,12.39,-4,.11,.19,23,0,.22)
 for(let j=0;j<10;j++)put(cube,clay,0xb66142,0,12.43+j*.435,-4-j*1.95,118,.14,.16)
 const bay=canvas(256,192,(g,w,h)=>{
  const glow=g.createLinearGradient(0,0,0,h)
  glow.addColorStop(0,'#451e09');glow.addColorStop(.35,'#ffa64b');glow.addColorStop(1,'#3c1f19')
  g.fillStyle=glow;g.fillRect(0,0,w,h)
  for(let j=0;j<4;j++)for(let i=0;i<20;i++){
   g.fillStyle=['#eca34f','#8e3015','#60231a','#528978','#33171c'][(i*i+7*j+i*j)%5]
   g.fillRect(i*13,68+j*26,10,11+i%7)
  }
  g.fillStyle='#351819';for(let x=0;x<w;x+=47)g.fillRect(x,0,4,h)
  g.fillStyle='#fff1bf';g.fillRect(18,36,217,5)
 })
 const stalls=new T.MeshBasicMaterial({map:bay})
 const stallSign=sign('CHỢ ĐÊM','#7d210c','#ffdf92')
 for(const s of [-1,1]){
  put(cube,clay,0xffffff,0,12,-14+10*s,118,.96,23,0,.22*s)
  put(cube,light,0xffd394,0,9,6*s,118,.18,.14)
  for(let i=0;i<8;i++){
   const x=s*(10+i*6)
   put(cube,basic,0x40291e,x,2.2,4.15,4.9,6,.4)
   put(cube,light,0xffd57d,x,5,4.45,4.5,.26,.1)
   put(panel,stalls,0xffffff,x,2.56,4.36,4.77,4.8,1)
   put(cube,stucco,0xc88441,x+2.64,4.15,4.28,.49,9,.97)
   for(let k=-3;k<=3;k++)put(cube,clay,k%2?0xffce84:0xb9361b,x+k*.79,3.82,6,.82,.18,3.46,0,.24)
   if(i%3===1)put(panel,stallSign,0xffffff,x,4.96,5.9,5,1.26,1)
   for(const side of [-1,1]){
    put(pole,steel,0x6a4c33,x+side*2.44,1.62,7.32,.12,3.38,.12)
    put(globe,light,0xff972f,x+side*1.98,3.1,7.46,.51,.68,.51)
   }
   put(cube,basic,0x956452,x,1.03,6.2,4.46,1.35,1.22)
   put(cube,light,0xffca64,x,1.79,6.2,4.58,.1,1.47)
   for(let k=-2;k<=2;k++)put(cube,steel,0xa78654,x+k*.81,2.4,4.55,.12,5,.24)
   put(cube,stucco,0xffffff,x,5.6,4.4,5.86,.41,.93)
   put(cube,basic,0x423227,x,7,4.08,3.67,1.59,.29)
  }
 }
 put(cube,stucco,0xffffff,0,10,6,14,23,10)
 put(cube,basic,0x422d2b,0,3,11.09,9.8,7,.22)
 put(panel,stalls,0xffc589,0,3.3,11.25,9.48,6.36,1)
 for(let j=-5;j<=5;j++)put(cube,steel,0x39261f,j*.88,3.16,11.39,.12,6.5,.24)
 for(const x of [-6,6])put(cube,light,0xffbd62,x,14.9,11.42,.12,9.6,.13)
 for(const y of [8,11,20,21])put(cube,stucco,0xffffff,0,y,6,15.2,.55,11.6)
 for(const s of [-1,1]){
  put(cube,clay,0xffffff,s*4.3,23,6,10,.74,13,0,0,-s*.41)
  put(cube,stucco,0xffffff,s*6.4,13,11,.7,15,.73)
 }
 put(pole,basic,0x3c2d24,0,15.6,11.27,7.6,1,7.6,0,Math.PI/2)
 put(new T.CircleGeometry(3.4,64),clock,0xffffff,0,15.6,11.81,1,1,1)
 put(panel,sign('CHỢ BẾN THÀNH','#fff1d4','#591610'),0xffffff,0,9.48,11.86,13.8,2.76,1)
 put(pole,steel,0xd2caaf,0,28,6,.15,8,.15)
 put(globe,light,0xff553c,0,32,6,.36,.36,.36)
 const flag=canvas(300,200,g=>{
  g.fillStyle='#dd1112';g.fillRect(0,0,300,200);g.fillStyle='#ffde25'
  g.beginPath()
  for(let i=0;i<10;i++){
   const r=i%2?23:60,a=i*Math.PI/5
   g.lineTo(150+r*Math.sin(a),100-r*Math.cos(a))
  }
  g.fill()
 })
 put(panel,new T.MeshBasicMaterial({map:flag,side:T.DoubleSide}),0xffffff,2.25,30.3,6,4.5,3,1)
 finish()
}

function passage({track,frame,emit,block,neon,beam,cube,steel,light,pole}){
 const {start,end}=track.underpass
 const panel=new T.PlaneGeometry()
 const arrows=sign('↓       ↓       ↓       ↓','#020e14','#31ff96')
 const portal=sign('HẦM THỦ THIÊM','#104486','#fffefa','VƯỢT SÔNG SÀI GÒN')
 for(const d of [start,end]){
  frame(d,0)
  block(0xb8c1c5,0,9.8,0,42,3.4,7)
  block(0x364963,0,11.8,0,43,.64,7.6)
  neon(0xffc267,0,8.08,3.6,22,.11,.14)
  emit(panel,portal,0xffffff,0,9.99,3.56,15,2.82,1)
  if(d===start)emit(panel,arrows,0xffffff,0,7.1,3.66,17,1.64,1)
  for(const s of [-1,1]){
   block(0x707986,s*15,4,0,9,9,8)
   block(0x889eac,s*16,12.5,-7,7,12,9)
   for(let i=0;i<11;i++)block(0x243043,s*16,13.4+i*.39,-2.36,6,.22,.36)
   for(let i=0;i<10;i++)block(0xb7c0c1,s*(11.5+.81*i),9.8,3.62,.21,3.6,.28)
   for(let i=0;i<6;i++)block(i%2?0xf29725:0x181e2b,s*10.85,.61+i*.7,4.03,1.2,.68,.19)
  }
 }
 for(let d=start+31;d<end-9;d+=58){
  frame(d,0)
  for(const s of [-1,1]){
   const x=s*6.8
   emit(pole,steel,0x728699,x,6.45,0,1.01,4,1.01,Math.PI/2)
   emit(pole,steel,0x18212c,x,6.45,2.02,.91,.13,.91,Math.PI/2)
   for(let j=0;j<4;j++){
    const a=j*Math.PI/4
    beam([x+.43*Math.sin(a),6.45+.43*Math.cos(a),2.1],[x-.43*Math.sin(a),6.45-.43*Math.cos(a),2.1],.086,0x738593)
   }
  }
 }
 for(const s of [-1,1])for(const [d,dir] of [[start,-1],[end,1]]){
  for(let j=0;j<96;j+=4){
   const station=d+j*dir
   frame(station,0)
   const h=10-j*.08
   // End the retaining wall before the parallel slip road opens.
   if(track.forks.some(f=>f.side===s&&station>=f.start-3&&station<=f.end+3))continue
   block(0x6c7681,10.4*s,h/2-1,0,1.4,h+2,4.2)
   block(0x283448,9.66*s,h-.22,0,.22,.51,4.22)
   neon(0xffc775,9.64*s,1.11,0,.14,.06,4.15)
  }
 }
 const signs=[
  [412,'BẾN BẠCH ĐẰNG','←  QUẬN 1    •    NGUYỄN HUỆ'],
  [3040,'CHỢ BẾN THÀNH','TRUNG TÂM QUẬN 1'],
  [3795,'VÕ VĂN KIỆT','HẦM THỦ THIÊM    ↓'],
  [5330,'MAI CHÍ THỌ','THỦ THIÊM    ↓'],
  [6840,'CẦU BA SON','QUẬN 1    ↑']
 ]
 for(const [d,name,detail] of signs){
  frame(d,0)
  const x=-10.5
  emit(pole,steel,0x9298a2,x,4.9,0,.27,11.5,.27)
  block(0x708798,-6,8.21,0,10,.17,.21)
  block(0x708798,-6,9.13,0,10,.17,.21)
  emit(panel,sign(name,'#00538a','#fffef3',detail),0xffffff,-5.7,8.67,.15,9.24,2.36,1)
 }
}

function quay({group,cube,light,steel,basic,pole,globe}){
 const {put,finish}=site(group,'Bến Bạch Đằng',0,0,420)
 for(const s of [-1,1]){
  put(cube,basic,0x636775,s*410,-4,1,786,8,29)
  for(let i=0;i<38;i++){
   const x=s*(28+18*i)
   put(pole,steel,0x3b4d53,x,2.7,13,.19,6,.19)
   put(globe,light,0xffcf82,x,5.72,13,1,1,1)
   put(cube,light,0xffc774,x,-1,15.6,16,.12,.12)
   put(cube,basic,0x718a9a,x,-4.8,15.5,2,8,1.1)
  }
 }
 finish()
}

export function saigon(options){
 const {track}=options
 skyline(options)
 baSon(options)
 market(options)
 passage(options)
 quay(options)
 for(const [distance,offset] of [[268,67],[723,-40],[2870,39],[5290,-36]]){
  track.audioSites.push({distance,offset,position:track.sample(distance,offset).pos})
 }
}
