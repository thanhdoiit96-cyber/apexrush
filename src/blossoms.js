import * as T from 'three/webgpu'

const {PI,sin,cos}=Math
function canvasMap(size,paint){
 const c=document.createElement('canvas')
 c.width=c.height=size
 paint(c.getContext('2d'),size)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 map.flipY=false
 return map
}

// Each painted spray follows a folded three-dimensional branch in the crown.
// Alternating buds and bare red twigs show through the gaps between blooms.
function flowerBrush(rand,quality){
 return canvasMap(quality?1024:512,(g,n)=>{
  g.scale(n/512,n/512)
  g.lineCap='round'
  function line(x,y,u,v,w){
   g.strokeStyle='#5e3540';g.lineWidth=w
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
  }
  function bloom(x,y,r){
   const a=rand()*PI
   const hot=rand()<.35
   const light=rand()<.48
   g.beginPath()
   for(let i=0;i<5;i++){
    const t=a+i*PI*.4,u=x+.55*r*cos(t),v=y+.55*r*sin(t)
    g.fillStyle=sin(t)<.08?(hot?'#f77ca2':light?'#ffe9e5':'#ffd1dc'):(hot?'#c93060':light?'#ffb5c1':'#ed739d')
    g.beginPath();g.ellipse(u,v,r*(.57+.082*cos(t*9)),r*.39,t,0,2*PI);g.fill()
   }
   g.beginPath();g.arc(x,y,r*.33,0,2*PI);g.fillStyle='#b33155';g.fill()
   if(r>9){
    g.fillStyle='#ffdfa3'
    for(let i=0;i<5;i++){
     const t=i*PI*.4+a
     g.beginPath();g.arc(x+r*.21*cos(t),y+r*.21*sin(t),r*.075,0,2*PI);g.fill()
    }
   }
  }
  let x=256,y=514
  for(let i=0;i<14;i++){
   const u=251+28*sin(i*.56),v=486-i*32
   line(x,y,u,v,9-i*.46)
   const width=(118+81*rand())*(i%2?-1:1)*(.72+.33*sin(i*.29))
   const lift=37+66*rand()
   line(u,v,u+width,v-lift,4)
   for(let k=0;k<8;k++){
    const f=(k+rand())*.125,X=u+f*width,Y=v-f*lift
    const dx=.16*width,dy=(k%2?-1:1)*(.92-f*.49)*66
    line(X,Y,X+dx,Y+dy,2)
    for(let j=0;j<4;j++){
     const d=.17+.84*rand()
     bloom(X+dx*d+rand()*23-11,Y+dy*d+rand()*21-10,4+11*rand())
    }
   }
   x=u;y=v
  }
  for(let k=0;k<11;k++)bloom(x+rand()*74-37,y-23*rand(),8+13*rand())
 })
}

// Crossed, asymmetric branch sprays for lower quality and hillside groves.
// Their origins emerge directly from the trunk instead of floating cards.
function sapling(){
 const points=[],faces=[],uv=[],colors=[]
 for(let i=0;i<23;i++){
  const a=i*2.4,u=cos(a),v=sin(a),f=i/23
  const tip=.37-.19*f+.087*sin(i*11)
  const rise=.207+.157*f+.059*cos(i*3.8)
  const w=.162+.054*cos(i*2.3),n=points.length/3
  for(const t of [0,1])for(const s of [-1,1]){
   const y=.28+f*.34+rise*t+s*.098*cos(a)
   points.push(u*tip*t-s*w*v,y,v*tip*t+s*w*u)
   uv.push((1+s)/2,1-t)
   const shade=.36+y*.96
   colors.push(shade,shade,shade)
  }
  faces.push(n,n+1,n+2,n+1,n+3,n+2)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(faces);g.computeVertexNormals()
 return g
}

// Preserve the attachment at every branch root, then fan the twigs out
// and bend the oldest sprays down. Bake canopy self-shading per vertex.
function orchardCrown(source){
 const g=source.clone(),p=g.attributes.position,uv=g.attributes.uv
 const shade=new Float32Array(p.count*3)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),t=1-uv.getY(i)
  const bend=sin(x*46+z*29)*.047+sin(z*63-y*19)*.028
  const radius=Math.hypot(x,z)
  const reach=1+t*(.17+.13*cos(y*41))
  const height=y+t*(bend-.29*radius**1.7+.064*cos(x*13+z*7))
  p.setXYZ(i,x*reach,height,z*reach)
  const a=.29+.53*height+.44*radius+.22*t
  shade.set([a,a*.97,a],i*3)
 }
 g.setAttribute('color',new T.BufferAttribute(shade,3))
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
 return g
}

function petalDrift(rand){
 const map=canvasMap(512,(g,n)=>{
  for(let j=0;j<510;j++){
   const t=rand()*PI*2,d=rand()**1.5
   const x=n*(.5+.46*d*cos(t)),y=n*(.5+.47*d*sin(t))
   g.fillStyle=rand()<.4?'#e78698':rand()<.5?'#f7a3bb':'#ffdee1'
   g.beginPath();g.ellipse(x,y,2.7+5*rand(),1.4+2*rand(),rand()*PI,0,2*PI);g.fill()
  }
 })
 return new T.MeshStandardMaterial({map,transparent:true,roughness:.8,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
}

export function blossoms(o){
 const {track,frame,base,groundMap,clear,emit,block,beam,kit,quality,pole,basic}=o
 if(track.id!==8)return
 let seed=84671
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const half=track.width/2
 const spray=flowerBrush(rand,quality)
 seed=84671
 const blossom=new T.MeshStandardNodeMaterial({map:spray,side:T.DoubleSide,
  roughness:.79,envMapIntensity:.77,alphaTest:.29,emissive:0x410f1d,vertexColors:true})
 blossom.userData.blossom=true
 if(kit?.crown)blossom.positionNode=kit.crown.material.positionNode
 const wild=sapling(),sapwood=new T.CylinderGeometry(.006,.022,.81,6,4)
 const crown=kit?.crown?orchardCrown(kit.crown.geometry):null
 const trunk=sapwood.attributes.position
 for(let i=0;i<trunk.count;i++){
  const y=trunk.getY(i)
  trunk.setX(i,trunk.getX(i)+.024*sin(y*9))
 }
 sapwood.computeVertexNormals()
 const houses=[]
 const bedding=petalDrift(rand),plane=new T.PlaneGeometry()
 const bark=0x69483e
 const tints=[0xffc4da,0xffdee8,0xfffeef,0xffc8ce,0xff9fbc]
 function open(d,s){
  return !track.tunnels.some(([a,b])=>a-13<d&&d<b+9)
   &&!track.forks.some(f=>f.side===s&&d>f.start-12&&d<f.end+12)
   &&!track.rails.some(r=>r.side===s&&d>r.start-15&&d<r.end+48)
 }
 function plant(d,s,lateral,h,detail){
  frame(d,s*lateral)
  if(!clear(detail?1.5:2.2))return
  if(houses.some(h=>(h.x-base.x)**2+(h.z-base.z)**2<86))return
  const floor=groundMap.ground(base.x,base.z)-base.y
  if(floor< -8&&detail)return
  groundMap.contact(base,h*.53,.4)
  const angle=rand()*PI*2,lean=(rand()-.5)*.23
  const desired=h*((detail?.9:1.14)+rand()*.49)
  const width=clear(desired*.41)?desired:Math.min(desired,detail?7.2:9)
  const tone=tints[Math.floor(rand()*tints.length)]
  // Irregular ground cover at the drip line breaks up the planted rows.
  if(kit?.herb&&detail&&quality){
   for(let j=0;j<5;j++){
    const a=angle+2.4*j,r=.4+j*.44
    const w=.85+.55*(1+cos(d*7+j))
    emit(kit.herb.geometry,kit.herb.material,j%2?0x91a439:0x648344,
      r*sin(a),floor-.06,r*cos(a),w,.81*w,w,0,a,0,0)
   }
  }
  if(detail&&kit?.trunk){
   emit(kit.trunk.geometry,kit.trunk.material,0x977065,0,floor,0,width,h,width,0,angle,lean)
   emit(crown,blossom,tone,0,floor,0,width,h,width,0,angle,lean)
  }else{
   emit(sapwood,basic,bark,0,floor+h*.278,0,h,h,h,0,angle,lean,2)
   emit(wild,blossom,tone,0,floor,0,width,h,width,0,angle,lean,2)
  }
  if(detail&&lateral<half+6&&Math.abs(track.curvature(d))<.015){
   for(let j=0;j<3;j++){
    const station=d+rand()*4-2
    const offset=half-.91-rand()**2*2.2,w=.79+rand()*1.23,h=1.45+rand()*1.8
    if(!quality&&j)continue
    frame(station,s*offset)
    emit(plane,bedding,0xffffff,0,.016,0,w,h,1,
      -PI*.5+Math.atan(track.grade(station)),0,0,0)
   }
  }
 }
 // Wood plank houses on piers overlooking the fields. Raised floors,
 // open galleries and staggered roof courses follow the hillside.
 for(let site=89;site<track.length-28;site+=270+rand()*156){
  const s=sin(site*.017)>0?1:-1
  const cluster=1+Math.floor(rand()*3)
  for(let j=0;j<cluster;j++){
   const d=site+j*21
   if(!open(d,s))continue
   frame(d,s*(half+16+rand()*12),rand()*.28-.14)
   if(!clear(9))continue
   const y=groundMap.ground(base.x,base.z)-base.y
   const rise=Math.max(...[[6,4],[6,-4],[-6,4],[-6,-4]].map(([x,z])=>
     groundMap.ground(base.x+x,base.z+z)-base.y-y))
   if(rise>6)continue
   houses.push(base.clone())
   const level=y+1.56+Math.max(0,rise*.66)
   const accent=[0x9b4735,0x6a6457,0x494541,0x8b6048][Math.floor(rand()*4)]
   const timber=rand()<.5?0x976341:0x795338
   const rail=-s*4.55
   for(const x of [rail,0,s*3.37])for(const z of [-4.93,0,4.93]){
    block(0x51372b,x,level-2.88,z,.277,6,.277)
    block(0x807d71,x,level-5.73,z,.46,.93,.45)
   }
   block(0x583f2d,0,level,0,9.68,.26,10.86)
   block(timber,0,level+1.64,0,6.73,3.19,10.27)
   for(const side of [-1,1]){
    const a=-side*.49
    block(accent,side*2.59,level+4.06,0,5.94,.23,11.83,0,0,a)
    for(let k=0;k<10;k++){
     const x=side*(k+.5)*.519
     block(accent,x,level+5.60-.533*Math.abs(x),0,.629,.115,11.92,0,0,a,0)
    }
    for(let k=0;k<8;k++){
     block(timber,0,level+3.24+k*.257,side*5.04,Math.max(.22,6.8-k*.92),.247,.18)
    }
   }
   emit(pole,basic,accent,0,level+5.61,0,.345,12,.345,PI/2)
   block(0x41271b,rail,level+1.05,0,.12,.111,10.36)
   for(let k=-7;k<=7;k++){
    block(0x4b3528,rail,level+.55,.704*k,.08,.93,.08,0,0,0,0)
    block(0x67442d,-s*3.4,level+1.67,.698*k,.12,3.21,.069,0,0,0,0)
   }
   for(const z of [-4.94,-1.68,1.68,4.94]){
    block(0x4b3528,rail,level+1.57,z,.158,3.18,.158)
   }
   for(const z of [-3.22,0,3.22]){
    const door=z===0
    block(0x261d19,-s*3.52,level+(door?1.19:1.64),z,.15,door?2.32:1.36,1.56)
    for(const sign of [-1,1])block(0x5e3827,-s*3.62,level+1.64,z+sign*.95,.14,1.44,.39,0,0,0,0)
   }
   const z=rand()<.5?2.62:-2.62
   if(quality){
    block(0x8c2738,rail-s*.11,level+.71,z,.044,1.13,1.41,0,0,0,0)
    for(let k=0;k<6;k++)block(k%2?0x203e54:0xf2b367,rail-s*.144,level+.26+k*.138,z,.047,.064,1.41,0,0,0,0)
    for(const side of [-1,1])beam([rail,level-.91,side*4.91],[0,level,side*4.91],.15,0x45362e,basic,0)
   }
  }
 }
 // Short orchard sequences alternate with gaps facing the terraced valley.
 for(const s of [-1,1]){
  for(let d=8+rand()*5;d<track.length;d+=7+rand()*8){
   if(!open(d,s))continue
   const avenue=d<236||sin(.012*d+s*1.7)+.61*cos(d*.029)>-.14
   if(avenue)plant(d,s,half+4.85+rand()*2.2,6.6+rand()*4.9,true)
   const n=avenue?2+Math.floor(rand()*4):rand()<.36?1:0
   for(let i=0;i<n;i++){
    const offset=half+8+rand()*25
    plant(d+rand()*10,s,offset,4+rand()*6,false)
   }
  }
 }
}
