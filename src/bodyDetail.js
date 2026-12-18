import * as T from 'three'

const {PI,cos,sin,abs,round,max}=Math
const mix=(a,b,t)=>a+(b-a)*t
const samples=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))

// Draw each perforated sheet as one indexed mesh. Every hole has a small
// stamped flange and a return, so highlights trace the openings at grazing angles.
function honeycomb(add,material,point,cols,rows){
 const positions=[],indices=[],uv=[]
 for(let row=0;row<rows;row++)for(let col=0;col<cols-(row&1);col++){
  const cx=(col+.5+.5*(row&1))/cols,cy=(row+.5)/rows
  const start=positions.length/3
  for(const [r,d] of [[1,0],[.79,.0011],[.75,-.005]]){
   for(let j=0;j<6;j++){
    const a=j*PI/3+PI/6
    const u=cx+r*cos(a)/cols/Math.sqrt(3),v=cy+r*sin(a)/rows*2/3
    positions.push(...point(u,v,d))
    uv.push(u*cols,v*rows)
   }
  }
  for(let j=0;j<12;j++){
   const p=start+j,q=p+(j%6===5?-5:1)
   indices.push(p,q,p+6,q,q+6,p+6)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(indices)
 geo.computeVertexNormals()
 add(material,geo)
}

export function bodyDetail(builder,mats,index,low){
 const {add,grid,tube}=builder
 const {paint,carbon,black,white,chrome,mesh,alloy,lining}=mats
 const track=index===4||index===7,muscle=index===2,electric=index===6
 // p(u,v,depth) follows the bumper or door skin. v runs top to bottom.
 function duct(p,width,height,depth,blades=0,outer=paint){
  const outline=(u,v,r=0,d=0)=>p(.5+(u-.5)*(1-2*r/width),.5+(v-.5)*(1-2*r/height),d)
  const lip=Math.min(.016,.105*height)
  const profile=low?[[0,-.022],[lip,depth],[lip*1.8,.006]]:
   [[0,-.036],[.002,depth*.42],[lip*.5,depth*.92],[lip,depth],[lip*1.28,depth-.002],
    [lip*1.55,depth-.009],[lip*1.9,.014],[lip*2.06,.006]]
  const edge=(i,t)=>[[t,0],[1,t],[1-t,1],[0,1-t]][i]
  for(let i=0;i<4;i++){
   const count=low?9:i%2?14:32
   for(let k=1;k<profile.length;k++){
    const [r0,d0]=profile[k-1],[r1,d1]=profile[k]
    grid(k<4&&!low||low&&k===1?outer:k===5?alloy:carbon,count,1,(u,v)=>{
      const [x,y]=edge(i,u)
      return outline(x,y,mix(r0,r1,v),mix(d0,d1,v))
    },[width*6,.33])
   }
  }
  const core=(u,v,d=0)=>outline(u,v,lip*2,d+.013)
  grid(low?mesh:lining,low?8:24,low?4:10,(u,v)=>core(u,v,-.011),[width*8,height*8])
  if(low)return
  honeycomb(add,alloy,core,max(4,round(width/.027)),max(3,round(height/.024)))
  for(let i=1;i<=blades;i++){
   const h=i/(blades+1)
   const fin=(u,t)=>outline(u,h+.026*sin(PI*u)+.061*t,lip*1.66,depth*(.38+.66*t))
   grid(carbon,20,5,fin,[width*7,1])
   tube(alloy,samples(16,u=>fin(u,1)),.0034,18,5)
  }
 }
 function nose(face,top){
  const split=[.48,.5,.585,.455,.432,.496,.473,.454][index]
  const lower=[.578,.42,.57,.54,.57,.359,.41,.597][index]
  const start=[.345,.409,.266,.415,.364,.52,.55,.351][index]
  const depth=track?.093:muscle?.066:.078
  const center=(u,v,d)=>{
   const x=u*2-1
   const f=x*(mix(split,lower,v)-.056*(2*v-1)**6)
   const y=mix(start,.904,v)+(.04-.09*v)*x**8
   return face(f,y,d)
  }
  duct(center,.87,muscle?.34:.235,depth,muscle?2:electric?1:0)
  for(const s of [-1,1]){
   const lip=(u,v,d)=>{
    const q=(2*v-1)**6
    const x=mix(mix(split,lower,v)+.045+.037*q,.975-.048*q,u)
    return face(s*x,mix(.36,.904,v)-.068*u+.036*(1-2*v)*(2*u-1)**6,d)
   }
   duct(lip,.318,.193,depth+.013,track?3:muscle?1:index===1?2:0)
   // Boxed splitter, upturned ends, compression stays and outboard dive planes.
   const chin=(u,t)=>{
    const a=face(s*(1.017-.021*t)*u,.91+.15*t-.038*u**4,.028+depth+.016*sin(PI*t)-.058*u**8)
    a[1]=.159-.052*t+.024*u**5
    return a
   }
   grid(carbon,32,6,chin,[5,1])
   grid(carbon,32,4,(u,v)=>{
    const a=chin(u,1)
    return [a[0],a[1]+.019*v,a[2]+.187*v]
   },[5,2])
   grid(carbon,20,4,(u,t)=>{
    const p=chin(1,t)
    return [p[0]+s*.052*u,p[1]+.016*u,p[2]+.278*u]
   },[2,1])
   if(low)continue
   tube(alloy,samples(22,u=>chin(u,.92)),.0032,24)
   if(track||index===0||index===3){
    const pts=[face(s*.372,.702,depth*.72),chin(.439,.26)]
    tube(chrome,pts,.005,6)
    for(const p of pts)add(alloy,new T.SphereGeometry(.011,10,6),p)
   }
   const shape=(u,t,h=0)=>top(-.999+.152*u,.454+.29*u+(.39-.27*u)*t,s,h)
   // A polished bezel, two optical rails and individual ceramic emitters.
   for(const edge of [0,1])tube(black,samples(18,u=>shape(u,edge,.012)),.005,20)
   const count=[5,3,2,4,5,7,8,5][index]
   for(let i=0;i<count;i++){
    const x=.094+i*.78/count
    grid(alloy,6,4,(u,v)=>shape(x+.052*u,.18+.68*v,.014))
    grid(white,6,4,(u,v)=>shape(x+.029*u,.22+.51*v,.019))
   }
   for(let i=0;i<3;i++){
    const pos=face(s*(.61+.118*i),.189,.04)
    const r=muscle?.025:.017
    add(chrome,new T.TorusGeometry(r,.0032,7,20),pos)
    add(white,new T.SphereGeometry(r*.77,14,8).scale(1,1,.53),pos)
   }
   if(index===3||index===5||electric){
    const brow=(u,v)=>face(s*(.252+.168*u+.008*v),.108+.086*u+.017*v,.019)
    grid(electric?white:alloy,14,3,brow)
   }
   if(track&&index!==7)for(let j=0;j<2;j++){
    grid(carbon,18,5,(u,v)=>face(s*(.966+.125*v+.04*u),.474+j*.172-.142*u+.03*v,.092-.263*u),[2,1])
   }
  }
 }
 function tail(face,L,vesper){
  const gap=vesper?.423:muscle?.473:electric?.526:.454
  duct((u,t,d)=>{
   const x=u*2-1
   return face(x*((vesper?.835:.899)-(index===1?.213:muscle?-.025:.094)*t-.096*(2*t-1)**6),
    mix(gap,.823,t)+(.078-.148*t)*x**4,d+(vesper?.02:0))
  },1.39,.235,vesper?.034:.055,0,carbon)
  for(const s of [-1,1]){
   const lower=(u,t)=>{
    const f=.001+.98*u
    const p=face(s*f,.858+.168*t,.018+.036*t)
    const notch=vesper?.124:muscle||track?.113:.077
    const cut=index===6||index===5?0:Math.exp(-(((u-.73)/.231)**4))
    p[1]=mix(.244+.054*sin(PI*u)**2-notch*cut,.096+.029*u,t)
    p[2]-=.041*cut
    return p
   }
   grid(carbon,32,8,lower,[6,1.2])
   if(low)continue
   tube(alloy,samples(25,u=>lower(u,.06)),.005,26)
   const cant=vesper?.154:.061
   for(let i=0;i<4;i++){
    const x=[.086,.227,.361,.763][i]
    const blade=(u,v,k)=>[s*(x+.023*u*u+.005*k),.104+.05*(1-u)**3+v*(.108+.048*u)-.006*u,L-.295+(.337+cant)*u-.041*(1-v)**2]
    for(const k of [-1,1])grid(carbon,14,5,(u,v)=>blade(u,v,k),[3,1])
    grid(alloy,2,8,(u,t)=>blade(1,t,2*u-1))
    grid(carbon,16,2,(u,v)=>blade(u,0,2*v-1))
   }
   for(let i=0;i<7;i++){
    const p=lower(.088+.125*i,.34)
    add(alloy,new T.CylinderGeometry(.006,.006,.008,6),p,[PI/2,0,0])
   }
  }
 }
 return {nose,tail,duct}
}
