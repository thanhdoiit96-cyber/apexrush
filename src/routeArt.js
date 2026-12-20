import * as T from 'three'

// Eroded arch, swept along a half ellipse. Bedding stays horizontal
// through the keystone and the two flared feet.
function stoneArch(){
 const pos=[],uv=[],rgb=[],idx=[],steps=86,sides=26
 for(let i=0;i<=steps;i++)for(let j=0;j<=sides;j++){
  const a=Math.PI*i/steps,b=2*Math.PI*j/sides,t=Math.cos(a)
  const erosion=.67*Math.sin(18*a+3*b)+.4*Math.sin(31*a-5*b)+.2*Math.cos(15*b+13*a)
  const r=5.8+5*t**6+1.36*Math.sin(a*8)+erosion
  const y=(32+r*Math.cos(b))*Math.sin(a)-4
  const x=(26+r*Math.cos(b))*t+.54*Math.tanh(6*Math.sin(1.3*y))+.83*Math.sin(5*a)
  const z=r*Math.sin(b)*1.34+1.21*Math.cos(4*a)
  const shade=.77+.12*Math.cos(b)+.08*Math.sin(y*2.1)+erosion*.1
  pos.push(x,y,z);uv.push((x+z*.56)*.027,y*.052)
  rgb.push(shade,shade*(.88+.12*Math.cos(y*.7)),shade*.8)
  const k=i*(sides+1)+j
  if(i&&j)idx.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1)
 }
 const g=new T.BufferGeometry()
 for(const [name,data,size] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])g.setAttribute(name,new T.Float32BufferAttribute(data,size))
 g.setIndex(idx);g.computeVertexNormals()
 return g
}

export function routeArt({track,glass,cube,frame,emit,block,beam,neon,basic,steel,light,cone,drum,pole,globe,ring,wall,cliffs,clear,groundMap,base,inTunnel}){
 const {id,width,length,forks,ramps}=track
 const open=(d,pad=35)=>!inTunnel(d)&&!forks.some(f=>d>f.start-pad&&d<f.end+pad)&&!ramps.some(r=>d>r.start-pad&&d<r.end+110)
 if(id===1){
  const arch=stoneArch()
  for(const target of [178,.33*length,.73*length]){
   let d=target
   while(d<target+600&&!open(d))d+=20
   if(!open(d))continue
   frame(d,0)
   emit(arch,cliffs.surfaces,0xdf8551,0,0,0,1,1,1,0,0,0,2)
   for(const s of [-1,1])for(let j=0;j<6;j++){
    const h=54-j*5
    emit(cliffs.shapes[j%5],cliffs.surfaces,j%2?0xc7784a:0xe19563,s*(39+j*3),-1,s*(j-3)*10,30,h,26,0,j,0,2)
   }
  }
 }
 if(id===2){
  for(const quay of [95,length*.315,length*.893]){
   const s=quay===95?1:-1
   for(let i=0;i<10;i++){
    const d=quay+i*19
    if(!open(d,13))continue
    frame(d,s*(width/2+13+3*Math.cos(i*2)))
    if(!clear(7))continue
    const floor=-.62,h=5.5+i%3*.71,red=[0x96291b,0xc76e26,0x9e2b24,0x315769][i%4]
    for(const a of [-1,1])for(const z of [-5,0,5])emit(pole,basic,0x463630,a*4,-5,z,.55,11,.55)
    block(0x58473a,0,floor,0,12,.6,14)
    block(red,0,h/2+floor,0,9,h,11.5)
    for(const a of [-1,1]){
     block(0xe2eeff,a*2.4,h+.48,0,5.91,.43,12.8,0,0,-a*.49)
     for(const z of [-5.66,5.66])block(0xf5e6cc,a*4.47,h*.5+floor,z,.26,h,.28)
     for(let k=0;k<10;k++){
      const w=9-.87*k
      block(red,0,h-.56+k*.238,a*5.66,w,.25,.18)
     }
    }
    for(let k=-9;k<=9;k++)block(0x69302a,-s*4.52,h/2+floor,k*.59,.065,h,.054)
    for(const z of [-3.7,0,3.7]){
     block(0xf8ead2,-s*4.56,2.4,z,.19,2.22,2.11)
     for(const a of [-1,1])for(const b of [-1,1])
      neon(i%4||z?0xffc882:0x334d62,-s*4.68,2.4+a*.49,z+b*.46,.07,.87,.81)
    }
    block(0x362e29,2,h+1.75,2,.86,3.8,.88)
   }
  }
 }
 if(id===3){
  track.lanterns=new Set()
  const silk=[0xff4824,0xffac36,0xff7745,0xf63968,0xffda7e]
  for(let d=51;d<length;d+=24){
   if(!open(d,44)||d%1140>355||d>84&&d<210)continue
   track.lanterns.add(d)
   frame(d,0)
   const half=width/2+1
   for(const s of [-1,1]){
    emit(pole,basic,0x533127,s*half,3.2,0,.21,6.8,.21)
    emit(globe,steel,0xbf8641,s*half,6.7,0,.35,.44,.35)
   }
   for(let i=-6;i<=6;i++){
    const x=half*i/7,y=5.38+1.15*(i/7)**2
    const col=silk[(i+6+Math.floor(d/24))%5]
    beam([x-half/7,5.38+1.15*((i-1)/7)**2,0],[x,y,0],.037,0x352020,basic)
    if(i===6)beam([x,y,0],[half,6.53,0],.037,0x352020,basic)
    emit(globe,light,col,x,y-.42,0,.66,.76,.66)
    for(const dh of [.08,.77])emit(drum,steel,0xb17234,x,y-dh,0,.33,.105,.33)
    emit(pole,basic,0xaf2110,x,y-.955,0,.069,.31,.069)
    for(const a of [-1,1])emit(ring,basic,0x912823,x,y-.42,0,.65,.76,.65,0,a*.68,0,0)
   }
  }
 }
 if(id===4){
  // Parabolic telemetry dishes with tripod feeds and a ribbed backing.
  const bowl=new T.LatheGeometry(Array.from({length:18},(_,i)=>new T.Vector2(i*.51,.012*i*i)),64)
  const porcelain=new T.MeshStandardMaterial({color:0xeff3ee,side:T.DoubleSide,metalness:.23,roughness:.32})
  for(const start of [181,length*.28,length*.59,length*.91]){
   for(let k=0;k<4;k++){
    const d=start+k*58
    if(!open(d,14))continue
    frame(d,-36)
    if(!clear(11))continue
    base.y=groundMap.ground(base.x,base.z)
    const tilt=-.8+.08*k
    emit(drum,basic,0x9c9e95,0,3,0,10,7,10)
    block(0x697888,0,9,0,4,6,4)
    emit(bowl,porcelain,0xffffff,0,12,0,1,1,1,0,0,tilt,2)
    const point=(x,y,z)=>[x*Math.cos(tilt)-y*Math.sin(tilt),12+x*Math.sin(tilt)+y*Math.cos(tilt),z]
    for(let j=0;j<18;j++){
     const x=8.65*Math.cos(j*Math.PI/9),z=8.65*Math.sin(j*Math.PI/9)
     const lip=point(x,3.42,z)
     beam(point(0,-1,0),point(x*.56,.88,z*.56),.22,0x617986)
     beam(point(x*.56,.88,z*.56),lip,.18,0x99abb1)
     if(j%6===0)beam(lip,point(0,7,0),.14,0x555d67)
    }
    emit(globe,steel,0xe74a27,...point(0,7,0),1.36,1.36,1.36)
   }
  }
 }
 if(id===5){
  // Curved bronze ribs around two glass wings and a pointed central opening.
  frame(230,0)
  const inner=y=>Math.max(0,21+7*Math.sin(y*.062)-Math.pow(y/48,4)*12)
  for(const s of [-1,1]){
   for(let i=0;i<36;i++){
    const y=i*3.5,x=inner(y),w=56-x-9*Math.sin(y*.044)
    emit(cube,glass,i%5===0?0x767267:0x376473,s*(x+w*.5),y+1.75,0,w,3.52,31,0,0,0,2)
    block(0xf6d698,s*(x+w*.5),y+3.43,0,w+.3,.3,31.5,0,0,0,2)
    for(let j=0;j<=8;j++){
     const a=x+j*w/8,b=inner(y+3.5)*(1-j/8)+(56-9*Math.sin((y+3.5)*.044))*j/8
     beam([s*a,y,16],[s*b,y+3.5,16],j===0?1.9:.52,0xe5ac55,steel,2)
     if(!j)beam([s*a,y,17],[s*b,y+3.5,17],.28,0xffcd69,light)
    }
   }
   for(let d=188;d<=274;d+=8){
    const x=s*15
    block(0xdfac60,x,1.3,230-d,1.35,3.6,1.35,0,.785)
    emit(globe,light,0xffdf86,x,3.31,230-d,1.3,1.3,1.3)
   }
  }
 }
 if(id===7){
  for(const f of track.fords)for(const s of [-1,1]){
   for(let d=f.start-2;d<f.end+4;d+=4){
    frame(d,s*(width*.5+.35))
    block(0xf5f1e6,0,.1,0,.21,1.65,.21)
    neon(0xff6422,0,.72,0,.23,.24,.23)
    for(let j=0;j<4;j++){
     const h=(j+1)*(.42+.28*Math.sin(j+3*d))
     emit(cliffs.shapes[j],cliffs.surfaces,j%2?0x576258:0x3f494b,
      s*(j+1)*1.95,-1.8,d%3-1,h*1.73,h+1.82,2.24,0,d,0)
    }
   }
   for(const d of [f.start,f.end]){
    frame(d,0)
    for(let j=0;j<8;j++){
     const r=1.4+.4*Math.sin(j*.82)
     emit(cliffs.shapes[j%5],cliffs.surfaces,0x5a5e55,s*(width*.5+3+j*2.13),-2,0,2*r,1.7*r,3,0,j,0)
    }
   }
  }
 }
}
