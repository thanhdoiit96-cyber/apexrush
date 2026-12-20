import * as T from 'three'

// All station coordinates are measured along the drivable centre line.
export function vietnam(o){
 if(o.track.id===3)hoiAn(o)
 if(o.track.id===6)daNang(o)
 if(o.track.id===7)daLat(o)
}

function plaque(text,bg,ink){
 const canvas=document.createElement('canvas')
 canvas.width=768;canvas.height=160
 const g=canvas.getContext('2d')
 g.fillStyle=bg;g.fillRect(0,0,768,160)
 g.strokeStyle=ink;g.lineWidth=4;g.strokeRect(8,8,752,144)
 g.fillStyle=ink;g.font='bold 91px Fz Montserrat';g.textAlign='center'
 g.fillText(text,384,111,716)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return new T.MeshBasicMaterial({map})
}

function hoiAn({track,frame,emit,block,beam,globe,light,pole,base,groundMap}){
 const plane=new T.PlaneGeometry(),wood=0x603429,stone=0x887568,red=0xa33f29
 // Baked clay pans run down both pitches. Raised end ridges silhouette the gables.
 function roof(x,y,z,w,r,tile){
  const n=Math.ceil(w/.28),lip=t=>.64*Math.abs(t)**5
  for(let j=0;j<n;j++){
   const t=(j+.5)*2/n-1,xx=x+t*w/2
   for(const s of [-1,1]){
    const top=[xx,y+lip(t),z],end=[xx,y-r*.42+lip(t),z+s*r]
    beam(top,end,.31,j%4?tile:0x736050)
    if(j%3===0)beam(end,[xx,y-r*.51+lip(t),z+s*r],.15,0xd5aa74)
   }
  }
  beam([x-w*.5,y+.23,z],[x+w*.5,y+.23,z],.42,stone)
  for(const s of [-1,1])for(const a of [-1,1]){
   const tip=[x+s*w*.5,y+.72,z]
   beam(tip,[x+s*w*.5,y+.72-r*.42,z+a*r],.38,stone)
   beam(tip,[x+s*(w*.5+.43),y+1.25,z],.21,stone)
  }
 }
 frame(151,27,-.53)
 track.audioSites.push({distance:151,offset:27,position:base.clone()})
 const deck=groundMap.waterLine-base.y+3.5
 for(let i=-4;i<=4;i++){
  const x=i*3.4,y=deck-.052*i*i
  block(stone,x,y-3,0,1.2,5.9,5.8)
  for(let k=0;k<8;k++)block(k%2?0x9c8b74:0xb7a88a,x,y-3.42+k*.41,0,1.56,.37,6.21)
  block(wood,x,y,0,3.52,.55,5.98)
  for(const s of [-1,1]){
   const z=s*2.74
   block(wood,x,y+2.38,z,.44,4.97,.44)
   block(0x855e46,x,y+1.32,z,3.45,.16,.16)
   block(0xc6a780,x,y+.42,z,3.45,.17,.17)
   for(let j=-4;j<=4;j++)block(0xbdad91,x+j*.36,y+.92,z,.091,.98,.096)
   block(red,x,y+4.34,z,3.48,.36,.43)
   if(s===1){
    beam([x,y+4.25,z+.4],[x,y+3.79,z+.4],.042,wood)
    emit(globe,light,0xffdfb7,x,y+3.4,z+.4,.73,.81,.73)
    block(red,x,y+2.9,z+.4,.065,.31,.065)
   }
  }
 }
 roof(0,deck+6.09,0,24,3.82,0x493f38)
 for(const s of [-1,1]){
  block(0xc57355,s*15,deck-.36,0,5.8,7.31,6.28)
  block(stone,s*19,deck-3.2,0,6,4.36,8)
  roof(s*14.67,deck+4.8,0,6,3.73,0x625142)
 }
 emit(plane,plaque('LAI VIỄN KIỀU','#42291a','#ffdd8b'),0xffffff,0,deck+4.58,3.66,5.45,1.03,1)
 // Phước Kiến assembly hall. Three arched openings, glazed eaves and a raised central bay.
 frame(198,-26,.61)
 track.audioSites.push({distance:198,offset:-26,position:base.clone()})
 block(stone,0,-1.89,-5,33,4,29)
 block(0xf5af73,0,3,-12,28,6,7)
 for(const x of [-7,0,7]){
  block(0x432722,x,2.66,-8.4,4.36,5.32,.4)
  for(let j=-4;j<=4;j++)block(0x90241a,x+j*.44,2.66,-8.11,.16,5.21,.14)
  for(const s of [-1,1])emit(globe,light,0xff491f,x+2.1*s,4.42,-7.49,.8,1.11,.8)
 }
 roof(0,8,-12,30,4.17,0x476e5b)
 for(const s of [-1,1])for(const x of [3.84,10.3]){
  block(0xd87c65,s*x,4,0,2.3,8,2.66)
  block(0xc49566,s*x,.67,0,2.8,1.33,3)
  block(0xf4c18d,s*x,4,1.38,1.25,6,.13)
  for(let i=0;i<8;i++)block(red,s*x,1.7+i*.63,1.48,.43,.32,.14)
 }
 for(const i of [-1,0,1]){
  const x=i*7,y=i?4.36:5.78,r=i?2.28:2.78
  for(let j=0;j<26;j++){
   const a=(j+.5)*Math.PI/26,h=Math.sin(a)*1.68
   block(0xd77462,x+Math.cos(a)*r,y+1.6+h*.5,0,.38,3.2-h,2.52)
   block(0xffdaa3,x+Math.cos(a)*r,y+h,1.34,.35,.38,.26,0,0,Math.PI/2-a)
  }
  block(0xce7560,x,y+2.46,0,r*2+1.4,1.55,2.55)
  roof(x,y+4.02,0,i?6.6:9.6,2.24,0x38664b)
 }
 block(0xd5846e,0,10.77,0,6.17,2.48,2.47)
 roof(0,12.6,0,7.83,1.99,0x49755a)
 emit(plane,plaque('PHƯỚC KIẾN','#eebb73','#542c23'),0xffffff,0,8.24,1.74,6,1.16,1)
 for(const s of [-1,1])for(let j=0;j<7;j++){
  const x=s*(5+j*1.6),z=4+(j%2)*2
  emit(pole,light,0x6f4943,x,.58,z,1.2,1.16,1.2)
  emit(globe,light,0x59783c,x,1.46,z,1.83,1.68,1.76)
  for(let k=0;k<12;k++)emit(globe,light,k%3?0xe54594:0xff9364,x+.73*Math.cos(k*2.4),1.62+.51*Math.cos(k),z+.72*Math.sin(k*2.4),.41,.36,.42)
 }
}

function daNang({track,frame,emit,block,beam,globe,cube,pole,steel,light,wall,cliffs}){
 // Keep the bedrock above the tunnel lining and outside the driving envelope.
 const [entry,exit]=track.tunnels[0]
 const half=track.width*.5+1.65
 frame(entry,0)
 block(0x767b78,0,9.71,-.3,half*2+4,3.15,6.1)
 block(0x535c5b,0,11.3,-.3,half*2+5,.46,6.8)
 emit(new T.PlaneGeometry(),plaque('HẦM HẢI VÂN','#134c47','#fff6cf'),0xffffff,0,9.62,2.96,12,2.39,1)
 for(let i=0,d=entry+6;d<exit-4;i++,d+=14){
  frame(d,0)
  const h=14+6*Math.sin(i*.7)
  emit(cliffs.shapes[i%5],cliffs.surfaces,0x849467,0,10.8+h*.32,0,39,h,23,0,0,0,2)
  for(const s of [-1,1]){
   const size=31+6*Math.sin(i*1.4+s)
   emit(cliffs.shapes[(i+2+s)%5],cliffs.surfaces,i%3?0x91a177:0x93867a,
     s*(half+19),4,0,25,size,24,0,i,0,2)
   block(0x667265,s*(half+5),2,0,9,17,16)
  }
 }
 const yellow=0xffb510,orange=0xee7f08
 const gold=new T.MeshStandardMaterial({metalness:.39,roughness:.25,emissive:0x6d3200,emissiveIntensity:.32})
 // A single tubular spine and overlapping fins on the river side.
 frame(220,0)
 block(0x767f87,0,-1.55,0,28,2.7,292)
 for(let i=-2;i<=2;i++){
  block(0xb4b6b2,0,-6,i*61,14,8,4)
  block(0x8b8983,0,-3.53,i*61,24,2,5)
 }
 const y=i=>1.8+14*Math.sin(i*Math.PI/34)**2
 for(let i=0;i<102;i++){
  const z=65-2*i
  for(let k=0;k<6;k++){
   const x=12.85+1.27*Math.sin(k*Math.PI/3),dy=1.27*Math.cos(k*Math.PI/3)
   beam([x,y(i)+dy,z],[x,y(i+1)+dy,z-2],1.35,k%2?yellow:0xffc82d,gold,2)
  }
  if(i%2===0)beam([12.85,0,z],[12.85,y(i),z],.25,yellow,gold)
  for(const s of [-1,1]){
   beam([12.85+s*1.91,y(i),z],[12.85+s*1.42,y(i+1)+1,z-2],.23,orange,gold)
   emit(cube,gold,yellow,12.85+s*.85,y(i)+2.27,z,.43,2.65,1.95,-.7,0,-s*.34)
  }
 }
 // Raised neck, layered jaw, eyebrows, horns and swept whiskers.
 const neck=[[12.85,1.81,65],[13.1,3.55,69],[13.8,7.19,72],[14,10.43,76],[14,11.34,80]]
 for(let i=1;i<neck.length;i++){
  beam(neck[i-1],neck[i],4.36,yellow,gold,2)
  emit(globe,gold,yellow,...neck[i],4.54,4.64,4.55)
 }
 function scale(x,h,z,w,a,b,c=yellow,tilt=0){
  emit(globe,gold,c,14+x,h,80+z,w,a,b,tilt,0,0,2)
 }
 scale(0,11.5,1,6.4,5.2,7.7)
 scale(0,11.35,5.1,5.4,2.6,7.8,yellow,-.19)
 scale(0,9.87,5,4.33,1.02,6.6,0x641e11)
 scale(0,9,4,4.9,1.71,8.8,yellow,.08)
 scale(0,12.15,7.88,5.54,2.12,3.3)
 // Layered crest and flared copper plates over the tubular neck.
 for(let k=0;k<12;k++){
  const a=k/11
  emit(cube,gold,k%2?yellow:orange,14,13.34+1.6*Math.sin(a*Math.PI),85-a*10,2.7-a*2,1.3+a*2.3,.42,-.64)
  for(const s of [-1,1]){
   const y=3.9+a*6.2,z=69+a*7.5
   beam([13.6+s*2.3,y,z+.74],[13.6+s*1.64,y+.61,z-1],.31,0xffdf4e,gold)
   beam([14+s*1.3,9.33,87-k*.24],[14+s*(.9+k*.17),7.1-k*.27,85-k*.46],.24,orange,gold)
  }
 }
 for(const s of [-1,1]){
  scale(s*1.41,12.26,9.31,1.29,.67,.38,0x6e280a)
  beam([14+s*.9,13.7,81],[14+s*2.9,17.85,73],.65,0xffcc32,gold)
  beam([14+s*2.48,16.3,75],[14+s*4.21,17.45,74.11],.44,0xffcc32,gold)
  for(let k=0;k<5;k++)beam([14+s*1.69,10.25,84.7+k*.53],[14+s*(3.76+k*.42),10.19+k*.55,81-k*.76],.38,yellow,gold)
  scale(s*2.24,12.5,3.16,1.67,1.75,1.1,orange)
  emit(globe,light,0xf1340a,14+s*2.21,12.48,83.73,1.22,1.15,.62)
  scale(s*2.25,12.48,4.04,.48,.67,.18,0x2b1711)
  beam([14+s*.63,12.45,84],[14+s*3.5,14,82.6],.83,yellow,gold)
  for(let i=0;i<5;i++){
   const root=[14+s*1.66,10.1+i*.85,81.27-i*.56]
   beam(root,[14+s*(3.45+i*.37),11+i*1.44,74-i*.4],.98,orange,gold)
   beam([14+s*1.9,10.65,84+i*.83],[14+s*1.9,9.82,84+i*.83],.29,0xffe2ac)
  }
  const whisker=[[14+s*2.23,11.3,88],[14+s*4,11.18,88.5],[14+s*5.5,12.46,85],[14+s*5.6,13.48,80],[14+s*4.9,13.38,76]]
  for(let j=1;j<whisker.length;j++)beam(whisker[j-1],whisker[j],.37,yellow,gold)
 }
 // Riverside hotels on the far bank with exposed balcony slabs.
 for(let j=-6;j<9;j++){
  if(j>=-2&&j<=0)continue
  const x=j*23,h=23+54*Math.sin(j*1.33)**4,z=-200-13*Math.cos(j)
  block(0xaeaa98,x,-5,z,24,11,34)
  emit(cube,wall,j%2?0xc8eeee:0x80a9b5,x,h*.5,z,18,h,20,0,0,0,2)
  for(let i=0;i<h;i+=3.7)block(0xeee7db,x,i,z+9.7,19,.48,4,0,0,0,2)
  block(0xdbd6c5,x,h+1,z,15,2,13)
 }
 // The second crossing sits parallel across the river, on a circular pivot.
 frame(220,-91)
 block(0xd5d5ce,0,1,0,17,1.7,278,0,0,0,2)
 emit(pole,steel,0xa6a8a4,0,-3,0,22,8,22)
 for(const s of [-1,1]){
  for(const a of [-1,1]){
   beam([s*8,1,a*22],[s*3,40,0],1.24,0x1367a0,steel,2)
   for(let j=0;j<10;j++)beam([s*3,38-j*.67,0],[s*8,2,a*(27+j*6)],.18,0x345e78,steel,2)
   block(0xb0aaa6,s*5,-3,a*86,3,9,4)
  }
  beam([s*3,36,0],[s*3,47,0],1.32,0x1470b1,steel,2)
 }
 block(0x116699,0,39,0,7,1.31,1.5)
}

// Triangular glazing with recessed frames, coloured panels and raised petals.
// The two buildings share a construction method but have different profiles.
function pavilion(bud){
 const verts=[],colors=[],cols=60,rows=18
 function at(i,j){
  const t=i/rows,a=j*2*Math.PI/cols+(bud?t*.88:0)
  const k=(j%10)/10
  const lift=Math.sin(k*Math.PI)
  const r=bud?(.63+.49*Math.sin(t*Math.PI))*(1-t**2.8):Math.cos(t*1.54)
  const edge=1+.048*lift
  return new T.Vector3(r*Math.sin(a)*edge,(bud?t:t+(.35-lift)*Math.sin(Math.PI*t)*.23) +lift*.026*Math.sin(t*Math.PI),r*Math.cos(a)*edge)
 }
 const triangle=(a,b,c,color)=>{
  const mid=a.clone().add(b).add(c).multiplyScalar(1/3)
  const pane=[a,b,c].map(v=>v.clone().lerp(mid,.078))
  const rim=new T.Color(0x1d4143),outer=[a,b,c]
  for(let j=0;j<3;j++){
   const k=(j+1)%3
   for(const v of [outer[j],pane[j],outer[k],outer[k],pane[j],pane[k]]){
    verts.push(v.x,v.y,v.z);colors.push(rim.r,rim.g,rim.b)
   }
  }
  for(const p of pane){verts.push(p.x,p.y,p.z);colors.push(color.r,color.g,color.b)}
 }
 for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
  const a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1)
  const color=new T.Color(bud?(j%10>4?0x319675:0x73b933):i>=5?0xffad21:0x1c686f)
  color.multiplyScalar(.81+.18*Math.cos(i*52+j*67))
  triangle(a,c,b,color)
  triangle(b,c,d,color.multiplyScalar(.91))
 }
 const mesh=new T.BufferGeometry()
 mesh.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 mesh.computeVertexNormals()
 return mesh
}

function daLat({frame,emit,block,beam,cube,pole,basic,light,globe}){
 const glass=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.21,metalness:.25})
 const plane=new T.PlaneGeometry()
 for(const bud of [false,true]){
  frame(bud?218:168,bud?26:35)
  const r=bud?10:18,h=bud?23:15
  block(0xc5b7a1,0,-2,0,r*2+10,4.2,54)
  emit(pole,basic,0x64615c,0,.48,0,r*2+3,1,r*2+3)
  emit(pavilion(bud),glass,0xffffff,0,.96,0,r,h,r,0,0,0,2)
  for(let i=0;i<10;i++){
   const a=i*Math.PI/5
   emit(cube,light,0xffce78,(r+.92)*Math.sin(a),.74,(r+.92)*Math.cos(a),1.65,.14,.15,0,a)
  }
 }
 frame(198,14,-.46)
 block(0x62574a,0,1.23,0,8,3.67,.58)
 emit(plane,plaque('LÂM VIÊN','#244337','#ffdd8c'),0xffffff,0,2.12,.33,7.42,1.49,1)
 // Station with three high gables, fanlight glazing and a cantilevered canopy.
 frame(268,-37,.55)
 block(0x948778,0,-2,0,66,4.31,45)
 block(0xe1af58,0,4.21,-4,59,8.56,14)
 const gable=new T.Shape()
 gable.moveTo(-6.2,0);gable.lineTo(0,11.3);gable.lineTo(6.2,0);gable.closePath()
 const face=new T.ExtrudeGeometry(gable,{depth:10,bevelEnabled:false})
 const dial=document.createElement('canvas');dial.width=dial.height=256
 const g=dial.getContext('2d')
 g.fillStyle='#fff6ce';g.fillRect(0,0,256,256);g.translate(128,128);g.fillStyle='#2a2823'
 for(let i=0;i<12;i++){g.fillRect(-4,-122,8,18);g.rotate(Math.PI/6)}
 g.rotate(.8);g.fillRect(-4,-98,8,104);g.rotate(-1.86);g.fillRect(-5,-73,10,78)
 const map=new T.CanvasTexture(dial);map.colorSpace=T.SRGBColorSpace
 for(const x of [-12.4,0,12.4]){
  emit(face,basic,0xe0a14b,x,8.39,-7,1,1,1)
  for(const s of [-1,1]){
   block(0xb34828,x+s*3.28,13.98,-2,.6,13.68,12.4,0,0,s*.51)
   beam([x+s*5.95,8.13,3.53],[x,19.65,3.53],.38,0xffe0a1)
  }
  for(let k=-4;k<=4;k++){
   const h=8-Math.abs(k)*1.63
   for(let j=0;j<4;j++)block([0x367889,0x385679,0x743627,0xe69632][(k+4+j)%4],x+k*.93,8.69+h*(j+.5)/4,3.12,.79,h*.24,.12)
  }
  if(!x){
   emit(pole,basic,0x402f25,0,12.28,3.65,4.7,.74,4.7,Math.PI/2)
   emit(new T.CircleGeometry(2.05,48),new T.MeshBasicMaterial({map}),0xffffff,0,12.28,4.05,1,1,1)
  }
 }
 for(let i=-8;i<=8;i++){
  block(0x71412d,i*3.26,2.89,3.08,2.74,5.35,.27)
  for(const s of [-1,1])block(0x37616b,i*3.26+s*.65,3.52,3.31,1.14,3.29,.18)
  block(0xfde6b2,i*3.26+1.48,3,6,.34,6,.4)
 }
 block(0xa54328,0,6.16,4,61,.62,6,-.12)
 emit(plane,plaque('GA ĐÀ LẠT','#ffe6a8','#97351e'),0xffffff,0,7.41,6.89,12,2.3,1)
 for(let d=146;d<=300;d+=5.4)for(const s of [-1,1]){
  frame(d,s*11.4)
  block(0x655346,0,-.3,0,1.45,1.42,5.3)
  for(let j=0;j<6;j++){
   emit(globe,basic,0x467654,0,.61,j*.87-2.3,1,.86,1)
   emit(globe,basic,j%2?0x9697ed:0xf9f3dd,.22,.96,j*.87-2.3,.72,.6,.72)
  }
 }
}
