import * as T from 'three'
import {stationAt,east,south} from './quyHoa.js'

// Survey pixels locate the sites. Road stations are used only for streaming,
// so a curve or revised sample density cannot rotate an entire building.
const pi=Math.PI
const pearl=0xf4f0df,concrete=0xb1afa5,graphite=0x293439,teak=0xb06e41

function sign(draw){
 const canvas=document.createElement('canvas')
 canvas.width=1536;canvas.height=320
 const g=canvas.getContext('2d')
 g.textBaseline='middle'
 draw(g)
 const map=new T.CanvasTexture(canvas)
 map.anisotropy=8;map.colorSpace=T.SRGBColorSpace
 return new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.24,roughness:.46})
}

function lettering(g,text,x,y,width,size,ink,weight=800){
 g.font=weight+' '+size+'px "Fz Montserrat", sans-serif'
 g.fillStyle=ink
 g.fillText(text,x,y,width)
}

function fpt(g){
 g.fillStyle='#fbfbf7';g.fillRect(0,0,1536,320)
 g.save()
 g.transform(1,0,-.2,1,88,0)
 for(let i=0;i<3;i++){
  g.beginPath()
  g.roundRect(i*164,38,158,244,[38,4,38,4])
  g.fillStyle=['#0067b1','#ff6818','#51b332'][i]
  g.fill()
  lettering(g,'FPT'[i],i*164+21,162,120,174,'white',900)
 }
 g.restore()
 lettering(g,'Software',595,166,904,205,'#0054a2')
}

function valley(g){
 g.fillStyle='#132836';g.fillRect(0,0,1536,320)
 lettering(g,'AI VALLEY',58,116,1416,176,'#ffffff',900)
 lettering(g,'12  /  ĐẠI LỘ KHOA HỌC',68,252,1400,68,'#ffac49',700)
}

function tmaWordmark(g){
 g.fillStyle='#f8fbfb';g.fillRect(0,0,1536,320)
 g.save()
 g.translate(166,160)
 g.rotate(-.46)
 g.strokeStyle='#0575b9';g.lineWidth=10
 for(const r of [57,125]){
  g.beginPath();g.ellipse(0,0,r,125,0,0,2*pi);g.stroke()
 }
 for(const h of [-55,0,55]){
  const w=Math.sqrt(125*125-h*h)
  g.beginPath();g.moveTo(-w,h);g.lineTo(w,h);g.stroke()
 }
 g.restore()
 g.save()
 g.transform(1,0,-.16,1,24,0)
 lettering(g,'TMA',332,165,520,227,'#005599',900)
 lettering(g,'solutions',880,185,594,136,'#112c49',700)
 g.restore()
}

function innovationPark(g){
 g.fillStyle='#00457b';g.fillRect(0,0,1536,320)
 lettering(g,'INNOVATION PARK',44,104,1448,152,'#ffffff')
 lettering(g,'CÔNG VIÊN SÁNG TẠO TMA',55,249,1430,78,'#a9d55a',700)
}

function dataScience(g){
 g.fillStyle='#07304e';g.fillRect(0,0,1536,320)
 lettering(g,'DATA SCIENCE',48,107,1440,164,'#ffffff')
 lettering(g,'C E N T E R',59,253,1440,84,'#80debb')
}

function planetarium(g){
 g.fillStyle='#172b37';g.fillRect(0,0,1536,320)
 lettering(g,'ExploraScience',51,108,1420,166,'#f7f4e2')
 lettering(g,'Q U Y   N H Ơ N',58,253,1360,74,'#e3ae70',700)
}

export function aiValley(o){
 const {frame,emit,block,beam,globe,pole,steel,light,cube,basic,quality,track,base,baseQ}=o
 const up=new T.Vector3(0,1,0)
 function site(px,py,angle,roadX,roadY,y=0){
  frame(stationAt(track,roadX,roadY),0)
  base.set(east(px),y,south(py))
  baseQ.setFromAxisAngle(up,angle)
 }
 const plane=new T.PlaneGeometry()
 const glazing=new T.MeshStandardMaterial({roughness:.16,metalness:.56,envMapIntensity:1.31})
 const metal=(c,...args)=>emit(cube,steel,c,...args)
 const glass=(c,...args)=>emit(cube,glazing,c,...args)
 const board=(material,x,y,z,w,turn=0)=>{
  const h=w*320/1536
  const nx=Math.sin(turn),nz=Math.cos(turn)
  metal(graphite,x-.19*nx,y,z-.19*nz,w+.22,h+.21,.35,0,turn)
  emit(plane,material,0xffffff,x,y,z,w,h,1,0,turn)
 }
 const company=sign(fpt)
 const lamp=(x,z)=>{
  emit(pole,steel,graphite,x,.61,z,.19,1.25,.19)
  emit(pole,light,0xffe9c8,x,1.19,z,.221,.22,.221)
  emit(pole,steel,graphite,x,1.328,z,.24,.07,.24)
 }
 const garden=(x,z,n)=>{
  block(0x98887b,x,-.05,z,n*1.3+.43,.72,1.9)
  block(0x4e402c,x,.32,z,n*1.3,.05,1.64)
  for(let j=0;j<n;j++){
   const u=x+(j-(n-1)*.5)*1.3
   emit(globe,basic,[0x567435,0x709c39,0x8daa4d][j%3],u,.56,z,1.75,.86+.2*Math.sin(j),1.64,0,j,.13,0)
   if(quality)for(let k=0;k<4;k++){
    const a=j*2.38+k*1.63
    emit(globe,basic,k%2?0xe16664:0xb52253,u+.47*Math.cos(a),.926+.14*Math.sin(a*2.1),z+.57*Math.sin(a),.35,.29,.3,0,a,.3,0)
   }
  }
 }
 const disc=new T.CylinderGeometry(.5,.5,1,quality?72:36)
 const cylinder=(mat,c,x,y,z,d,h,lod=1)=>emit(disc,mat,c,x,y,z,d,h,d,0,0,0,lod)
 // TMA Innovation Park opposite the first research wing. The campus photo
 // in TMA's 25-year photobook and the group's campus overview (p. 15)
 // inform the symmetric glass entrance and lime-green returns.
 const tma=sign(tmaWordmark)
 frame(97,72,-1.13)
 const limestone=0xe8eded,anodized=0x536978
 block(0x9e9d91,0,-.91,3,83,1.91,36,0,0,0,2)
 block(0x799341,0,-.94,28,79,1.57,15)
 block(0xa6aaa6,0,-.75,31,23,1.53,32)
 block(0xb3afa7,0,-.56,21,70,1.17,6)
 for(const s of [-1,1]){
  const x=s*25
  block(graphite,x,8.8,0,28,17.6,18,0,0,0,2)
  glass(0x6191a5,x,9.23,0,28.35,16.32,18.41,0,0,0,2)
  // Projecting spandrels shade the recessed window ribbons.
  for(let j=0;j<=4;j++){
   const y=1.21+j*4.13
   block(limestone,x,y,0,29.1,j===4?1.04:.8,20.34,0,0,0,2)
   if(j===4)break
   metal(anodized,x,y+.49,9.54,28.6,.15,.63)
   if(quality){
    metal(anodized,x,y+2.99,9.33,28.34,.086,.21,0,0,0,0)
    for(let k=-7;k<=7;k+=3){
     const length=.58+.42*Math.sin(k*7+j*13+s)
     block(0xb4c5be,x+k*1.76,y+3.48-length*.5,9.25,1.58,length,.08,0,0,0,0)
    }
   }
  }
  for(let i=-8;i<=8;i++){
   const u=x+i*1.75
   if(i%4===0)block(limestone,u,9.45,10.03,.53,17.7,1.37)
   else metal(anodized,u,9.45,9.29,.13,16.63,.23,0,0,0,0)
  }
  for(let j=-4;j<=4;j++)block(limestone,x+s*14.32,9.55,j*2.17,.88,16.96,.22)
  const end=x+s*9.6
  block(limestone,end,9.95,10.48,6.64,18.46,1.42,0,0,0,2)
  block(0x81bb3b,end,10.01,11.29,5.53,17.24,.43,0,0,0,2)
  for(let j=0;j<4;j++){
   glass(0x366378,end,3.64+j*4.13,11.52,2.05,2.48,.23)
   metal(0xd4dbd9,end,2.32+j*4.13,11.7,2.39,.13,.63)
  }
  block(0x17a3a9,s*14.45,9.53,10.53,2.78,16.66,.56)
  for(let i=0;i<6;i++)metal(0xb1c0c5,s*(13.46+i*.388),9.53,10.99,.074,16.73,.48,0,.21,0,0)
  // Additional research buildings behind the entrance.
  block(0xd1dad9,x,9.35,-21,25.1,19.7,16.18,0,0,0,2)
  for(let j=0;j<4;j++)glass(0x34687c,x,4.24+j*4.03,-21,25.54,2.71,16.32)
  block(limestone,x,19.67,-21,26.68,.94,17.81,0,0,0,2)
  for(let i=-2;i<=2;i++)metal(0x728085,x+i*2.7,20.72,-21,2,1.32,4.35,0,0,0,0)
  garden(x,24.65,15)
  for(const z of [26,32,38,44])lamp(s*10.86,z)
 }
 block(0x1a4252,0,11.43,0,23,23.1,22,0,0,0,2)
 glass(0x367e97,0,12.62,11.94,20.44,21.06,2.2,0,0,0,2)
 for(let j=-5;j<=5;j++)metal(anodized,j*1.94,12.43,13.06,.118,21.25,.22)
 for(let j=1;j<10;j++)metal(0x96b0bb,0,2+j*2.09,13.06,20.55,.11,.25)
 for(const s of [-1,1]){
  block(limestone,s*10.69,12.1,12.22,1.52,24,4.08,0,0,0,2)
  for(const u of [6.8,8.12])block(limestone,s*u,12,14.53,.71,22.2,.97)
  glass(0x172f3d,s*2.24,3.44,13.34,4.4,3.82,.31)
  metal(0xa0bdc6,s*2.24,3.44,13.54,.126,3.82,.08)
  for(const u of [6.8,8.12])emit(pole,basic,limestone,s*u,3.51,18.66,.51,5.26,.51)
 }
 block(limestone,0,23.86,1.88,24.11,.89,25.17,0,0,0,2)
 board(tma,0,21.74,15.24,18.1)
 metal(0xc7d4d4,0,6.19,16.92,18.73,.55,7.61)
 glass(0x457890,0,5.84,16.91,18.56,.19,7.46)
 for(let i=0;i<9;i++)block(i%2?0xb7b5ad:0xcac7bb,0,1.37-.17*i,16.03+i*.59,18.83,.3,.61)
 // Angle the roadside monument towards the grid to keep it readable from
 // the normal chase camera. Both signs use a single shared company map.
 frame(113,23,-.46)
 block(0xb7bcb9,0,-.45,0,15.32,1.99,3.74)
 block(0x898e84,0,-.66,2.78,15.12,1.32,2.11)
 metal(anodized,0,3.53,0,14.12,6.68,1.38)
 board(tma,0,5.05,.94,13.47)
 board(sign(innovationPark),0,2.15,.94,13.47)
 for(const s of [-1,1]){
  block(0x8abd35,s*7.07,3.59,.07,.35,6.89,1.75)
  lamp(7.19*s,2.64)
 }
 garden(0,2.71,10)
 // TMA Data Science Center occupies the inside of the uphill southern loop.
 // A deep terraced plinth meets the slope under the level entrance court.
 site(535,530,-.93,489,544,4)
 const science=sign(dataScience)
 block(concrete,0,-2.9,8,73,6.05,54,0,0,0,2)
 block(0x929696,0,-2.94,41,49,5.98,12)
 block(0xe1e1da,0,9.53,0,62,18.95,23,0,0,0,2)
 block(0x1f3642,0,12.3,3.2,21,24.7,24.3,0,0,0,2)
 glass(0x277f91,0,13,15.54,18,22.8,.44,0,0,0,2)
 for(let i=-6;i<=6;i++)metal(0x70afba,i*1.38,12.64,15.94,.14,23,.39)
 for(let i=1;i<=7;i++)metal(graphite,0,3*i,16.09,17.6,.14,.32)
 for(const s of [-1,1]){
  block(limestone,s*10,12.81,15.3,1.88,25.08,3.84,0,0,0,2)
  block(0x10a69c,s*12.55,10.14,12.3,2.89,17.83,1.34)
  for(let level=0;level<4;level++){
   const y=3.4+level*4.36
   glass(0x38738d,s*21,y,0,20.8,3.14,23.6)
   block(limestone,s*21,y+1.71,0,21.5,.38,24.4)
  }
  for(let i=0;i<=8;i++)metal(i%2?anodized:limestone,s*(14.4+2*i),10.36,12.33,.26,17.79,1.58,0,.21*s)
  block(limestone,s*21,19.42,0,22.23,.81,25.77)
  glass(0x103142,s*2.83,3.13,16.29,5.42,4.63,.44)
  metal(limestone,s*2.83,3.13,16.61,.104,4.64,.21)
  for(const x of [6.75,8.56])beam([x*s,.45,22],[x*s,6.3,22],.39,pearl)
  garden(s*19,24,13)
  for(const z of [27,33,39,45])lamp(10.4*s,z)
 }
 block(limestone,0,25,3.8,22.91,.82,27.77)
 board(tma,0,22.3,17.64,17.18)
 board(science,0,18.5,17.64,17.18)
 metal(0xa8c4c5,0,6.34,19.67,21.55,.55,8.05)
 block(0x7d817f,0,.59,20.43,18.9,.92,9)
 for(let i=0;i<5;i++)block(concrete,0,.87-i*.16,25.11+i*.53,18.78,.27,.56)
 site(498,532,-.68,485,533,4)
 block(0x77817d,0,-2.34,0,15.04,5.94,3.29)
 block(0x183748,0,3.52,0,13.98,6.24,1.71)
 board(tma,0,5.08,1.08,13.55)
 board(science,0,2.14,1.08,13.55)
 const parapet=(x,y,z,w)=>{
  block(concrete,x,y+.25,z,w,.5,.84)
  block(0x465a33,x,y+.55,z,w-.27,.24,.75)
  for(let i=0;i<w/2;i++){
   const dy=Math.sin(x+i*37+z)*.13
   block(i%3?0x698440:0x85a345,x-w*.5+i*2+1,y+.69+dy,z,1.81,.39+dy,.74,0,.05,dy*.6,0)
  }
 }
 // Long horizontal floor plates, shaded glazing recessed behind a second
 // skin of projecting fins. The short ends face the oncoming drivers.
 function wing(px,py,turn,levels,bays){
  site(px,py,turn,px,90)
  const w=bays*4.5,h=levels*4.05
  block(graphite,0,h*.5,0,w-1.6,h,13,0,0,0,2)
  for(let j=0;j<levels;j++){
   const y=j*4.05
   block(pearl,0,y+.19,0,w+1.4,.49,18.5,0,0,0,2)
   block(0x574739,0,y-.14,0,w+1.22,.18,18.05)
   glass(0x558394,0,y+2.12,0,w-1.34,3.32,13.61)
   metal(0x495c61,0,y+3.48,6.86,w-1.31,.13,.12)
   for(let i=0;i<bays;i++){
    const u=4.5*(i+.5)-w*.5
    metal(0x435052,u,y+2.13,6.89,.133,3.68,.17)
    if((i+3*j)%7<2)block(0x978774,u+.39,y+3.22,6.93,2,.68,.11,0,0,0,0)
   }
   for(const s of [-1,1]){
    metal(graphite,s*w*.5,y+1.41,0,.067,.082,17.2)
    metal(0x5b605c,s*(w*.5-.46),y+3.36,0,.21,.16,13.6)
    for(let k=-3;k<=3;k++)metal(0x8c9797,s*w*.5,y+.86,k*2.7,.072,1.1,.073,0,0,0,0)
    if(quality)for(let k=-3;k<=3;k++)metal(k%3?0xa46c42:0x1f3340,s*(w*.5-.2),y+2.1,k*1.87,.86,3.72,.16,0,.18)
   }
   if(j)parapet(0,y+.39,8.58,w-2)
  }
  for(let i=0;i<=bays;i++){
   const u=i*4.5-w*.5
   block(pearl,u,h*.5,7.82,.33,h,1.84,0,.14)
   if(quality&&i!==bays)for(let k=1;k<4;k++){
    metal(k===1?teak:0x8e6042,u+k*.38,h*.5,8.21,.117,h,.82,0,-.39,0,0)
   }
  }
  block(pearl,0,h+.25,0,w+2.4,.53,19.1,0,0,0,2)
  for(let i=-2;i<=2;i++){
   const u=i*w*.164
   metal(graphite,u,h+1.05,0,.15,1.74,10.6)
   glass(0x274566,u,h+1.94,0,w*.16,.18,11.6,.123)
  }
 }
 wing(436,132,-2.12,4,16)
 wing(507,132,-1.76,4,15)
 wing(451,165,-2.98,5,15)
 wing(490,165,-3.29,3,15)

 // The public entrance opens under a stepped arc of overhanging floors.
 site(471,136,-2.58,471,90)
 const n=quality?26:18
 const arc=pi*1.22,delta=arc/n
 for(let i=0;i<n;i++){
  const angle=(i+.5)*delta-arc*.5,s=Math.sin(angle),c=Math.cos(angle)
  const band=(material,tint,r,y,h,b,lod=1)=>{
   emit(cube,material,tint,r*s,y,r*c,(r+b*.5)*2*Math.tan(delta*.5)+.05,h,b,0,angle,0,lod)
  }
  const entry=Math.abs(angle)<.35
  band(basic,concrete,32,-.69,2.05,15)
  band(glazing,0x437586,31,6.41,12.2,9.6,2)
  for(let level=0;level<=3;level++){
   const y=.23+level*4.13
   const reach=level===3?15.97:14.49
   band(basic,pearl,32.39,y,.45,reach,2)
   band(basic,0x624332,37.01,y-.32,.21,4.35)
   if(level<3){
    band(steel,0x495859,35.91,y+3.51,.103,.1)
    if((i+level)%4===1)band(basic,0x807b71,35.96,y+2.99,.79,.1,0)
   }
   if(level>0&&!entry){
    band(basic,0x4d7137,39.2,y+.59,.51,.92)
    band(basic,0x859d47,39.2,y+.92,.26,.72,0)
   }
  }
  for(let k=0;k<3;k++){
   const a=angle+(k-1)*delta*.324
   const radial=(color,r,y,w,h,b,lod)=>block(color,r*Math.sin(a),y,r*Math.cos(a),w,h,b,0,a,0,lod)
   radial(graphite,35.98,6.4,.117,12.36,.23,k===1?1:0)
   if(!entry||k===0)radial(k?teak:pearl,38.55,6.37,k?.16:.41,12.43,k?.66:1.17,k?0:1)
  }
 }
 board(company,0,13.56,40.88,18)
 block(pearl,0,4.55,44,24,.56,12)
 metal(0x624635,0,4.18,44,23.6,.25,11.6)
 for(const s of [-1,1])for(const a of [-2.23,2.23]){
  beam([s*9,.26,47],[s*9+a,4.3,47],.32,pearl)
 }
 for(let i=0;i<5;i++)block(concrete,0,.18-i*.095,47+i*.52,18,.29,.58)
 for(const x of [-2.1,2.1]){
  glass(0x152934,x,2.03,36.18,3.6,3.68,.3)
  metal(0xafb5b5,x,2.03,36.39,.15,3.68,.1)
  metal(0xc6cdcf,x,3.92,36.39,3.92,.18,.24)
 }
 block(0xbcb7ae,0,-.32,54.9,18,.49,12)
 for(const s of [-1,1]){
  for(const z of [50,55,60])lamp(8.7*s,z)
  garden(14.7*s,50.5,7)
 }
 // Entrance pylon faces both the grid and approaching traffic.
 site(441,101,-2.03,441,90)
 block(0x5e5851,0,-.15,0,14,1.05,3)
 block(graphite,0,3.47,0,12.33,6.2,1.62)
 board(company,0,5.01,.99,11.7)
 board(sign(valley),0,2.18,.99,11.7)
 for(const s of [-1,1])metal(0xeb7618,s*6.08,3.49,.86,.16,6.1,.21)
 garden(0,2.57,10)
 for(const s of [-1,1])lamp(7.32*s,2)
 site(482,107,-2.03,482,90)
 for(let j=0;j<3;j++){
  const x=-9-j*2.74
  beam([x,0,0],[x,10,0],.109,0xb8bcbe)
  for(let k=0;k<6;k++){
   const f=Math.sin(.96*k+j)*.19
   block([0x1375b8,0xeb671b,0x5a962f][j],x-.18-.32*k,8.64-k*.036,f,.36,1.87,.05,0,.42*Math.cos(.96*k+j))
  }
 }
 site(466,108,pi,466,90)
 block(0xb3aea2,0,-.36,0,59,.7,46)
 for(const z of [-19,18]){
  parapet(0,-.05,z,25)
  for(let i=-3;i<=3;i++)emit(pole,steel,graphite,i*3,.48,z+1.5,.245,1.12,.245)
 }
 // Planetarium and exhibition galleries. Concentric roof overhangs shade
 // the colonnade. A triangular lattice crowns the central projection hall.
 site(681,250,-.88,627,250)
 cylinder(basic,concrete,0,-.67,0,89,1.79,2)
 cylinder(glazing,0x467382,0,3.37,0,66,6.3,2)
 for(let j=0;j<5;j++){
  const radius=41-j*4.68,y=6.62+j*.77
  cylinder(basic,0x624634,0,y-.24,0,2*radius-.46,.33)
  cylinder(basic,pearl,0,y+.13,0,2*radius,.49,2)
  cylinder(steel,0x88918e,0,y+.43,0,2*radius-.38,.14)
 }
 for(let i=0;i<68;i++){
  const a=i*2*pi/68,s=Math.sin(a),c=Math.cos(a)
  emit(pole,basic,pearl,s*38.8,3.24,c*38.8,.48,6.24,.48)
  for(let k=0;k<(quality?3:1);k++){
   const f=a+.031*k
   metal(k?0xa76c40:teak,Math.sin(f)*33.57,3.4,Math.cos(f)*33.57,.13,6,1.05,0,f,0,k?0:1)
  }
  if(i%2===0)beam([s*34,6.26,c*34],[s*40.7,6.26,c*40.7],.23,graphite)
 }
 const dome=new T.IcosahedronGeometry(1,quality?5:3)
 const lattice=new T.EdgesGeometry(dome,.1)
 const vertices=lattice.attributes.position
 const point=i=>[vertices.getX(i)*19.51,vertices.getY(i)*16.34+9.99,vertices.getZ(i)*19.51]
 emit(dome,glazing,0x8dadaf,0,9.99,0,19.42,16.27,19.42,0,0,0,2)
 for(let i=0;i<vertices.count;i+=2){
  const a=point(i),b=point(i+1)
  if(Math.max(a[1],b[1])>10)beam(a,b,.148,pearl,steel)
 }
 lattice.dispose()
 const discovery=sign(planetarium)
 board(discovery,0,5.4,41.21,15.7)
 for(let i=0;i<5;i++)block(concrete,0,.1-i*.113,44.4+i*.46,18,.26,.48)
 block(0xb9b2a4,0,-.38,53.9,17,.54,15)
 for(const s of [-1,1]){
  for(const z of [47,51,55,59])lamp(s*8.86,z)
  garden(s*16,46,9)
 }
 site(638,263,-.46,627,263)
 block(concrete,0,-.21,0,15,2.09,3.9)
 block(pearl,0,2.16,0,14.55,3.68,1.28)
 board(discovery,0,2.32,1.02,13.82)
 garden(0,2.47,9)
 // Telescope enclosure, open observing deck and safety rail.
 site(660,288,-.78,627,288)
 cylinder(basic,pearl,0,5.58,0,13,11.9,2)
 cylinder(glazing,0x335262,0,12.6,0,13.12,2.21)
 cylinder(basic,pearl,0,14,0,17,.7,2)
 cylinder(steel,0xc8caca,0,15.26,0,10.22,1.95)
 emit(globe,steel,0xedede9,0,16,0,10.16,10.16,10.16)
 cylinder(steel,0x495d63,0,.48,0,13.3,.89)
 cylinder(steel,0x495d63,0,10.85,0,13.43,.59)
 for(let j=-5;j<=5;j++){
  const a=j*.35
  const h=j?6.7:3.8,y=j?6:2
  glass(0x224a58,6.44*Math.sin(a),y,6.44*Math.cos(a),j?.94:2.7,h,.21,0,a)
  if(j)metal(0x8f725b,6.63*Math.sin(a),y,6.63*Math.cos(a),.08,h,.31,0,a)
 }
 metal(graphite,0,4.19,7,4.93,.32,2.76)
 for(const s of [-1,1])beam([s*2.3,0,8],[s*2.3,4,8],.122,graphite)
 for(let i=0;i<32;i++){
  const a=i*pi/16,s=Math.sin(a),c=Math.cos(a)
  metal(0x869497,s*8,14.83,c*8,.065,1.19,.065,0,a)
  metal(0x586060,s*8,15.37,c*8,1.64,.097,.077,0,a)
  if(i<12){
   const t=i*pi/24
   metal(graphite,0,16+5.09*Math.sin(t),5.09*Math.cos(t),1.76,.72,.12,-t)
  }
 }
 beam([0,17.39,1.22],[0,20.61,6.65],.98,0x233038)
 beam([0,20.4,6.25],[0,20.65,6.72],1.23,0xb8c2c5)
}
