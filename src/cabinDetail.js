import * as T from 'three'

// Dimensions follow the windscreen and rear bulkhead of each coupe.
export function cabinDetail(builder,materials,spec,index,pane,top){
 const {add,box,tube,grid,bar}=builder
 const {lining,black,alloy,chrome,carbon,paint}=materials
 const {cabin:[front,back],length,width,roof}=spec
 const L=length*.5,W=width*.5,span=back-front
 const at=u=>front+span*u
 const path=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))
 const track=index===4||index===7
 const leather=new T.MeshStandardMaterial({name:'Seat upholstery',color:[0x362f2e,0x374357,0x693927,0x48252a,0x262832,0x989a96,0x586574,0x232329][index],roughness:.72,side:T.DoubleSide})
 function pad(mat,x,y,z,w,h,d,angle=0){
  add(mat,new T.SphereGeometry(1,18,12).scale(w,h,d),[x,y,z],[angle,0,0])
 }
 const dash=at(.216)*L,seat=at(.534)*L,high=roof-.155
 box(lining,[0,.324,at(.5)*L],[1.44,.095,span*L])
 box(black,[0,.49,seat-.25],[.23,.29,.92])
 pad(black,0,.683,dash,.711,.115,.275)
 pad(lining,-.33,.73,dash+.07,.224,.103,.14)
 box(alloy,[0,.656,dash+.236],[1.14,.015,.03])
 for(const s of [-1,1]){
  // Black frit and rubber seals close the seams at the glass edges.
  for(const t of [front,back]){
   grid(black,28,3,(u,v)=>{
    const a=pane(t,u,s),b=top(t,u*.795,s)
    return a.map((x,i)=>x+(b[i]-x)*v)
   })
   tube(black,path(22,u=>pane(t,u,s,.002)),.012)
  }
  grid(lining,32,5,(u,v)=>{
   const [x,y,z]=top(at(u),.795,s)
   return [x*(1-.13*v),y+(.31-y)*v,z]
  })
  tube(black,path(18,u=>top(at(u),.778,s,.003)),.017)
  const x=.337*s*W
  pad(leather,x,.45,seat-.12,.224,.083,.266)
  pad(leather,x,high-.218,seat,.22,.286,.084,.19)
  pad(leather,x,high,seat+.054,.131,.094,.069,.16)
  for(const side of [-1,1]){
   pad(black,x+side*.171,high-.235,seat-.042,.057,.216,.102,.24)
   tube(track?paint:alloy,path(10,u=>[x+side*(.122+.022*Math.sin(u*Math.PI)),high-.363+.347*u,seat-.113+.11*u]),.004,12)
   bar(alloy,[x+side*.056,high-.12,seat+.024],[x+side*.056,high,seat+.043],.008)
   if(track)bar(carbon,[x+side*.081,high-.038,seat-.038],[x+side*.146,.437,seat-.122],.025)
  }
  // Blades and arms lie on the curved glass.
  const blade=u=>pane(at(.026+.03*u),.055+.762*u,s,.012)
  tube(black,path(15,blade),.006,18)
  tube(alloy,[pane(at(.011),.162,s,.016),blade(.31),blade(.58)],.007,8)
 }
 for(const u of [0,1]){
  grid(lining,24,3,(q,v)=>{
   const [x,y,z]=top(at(u),.795*(q*2-1))
   return [x,y+(.3-y)*v,z]
  })
 }
 box(lining,[0,.58,at(.75)*L],[1.23,.45,.078])
 const x=-.33,y=Math.min(.774,roof-.365),z=dash+.285
 add(black,new T.TorusGeometry(.146,.018,8,32),[x,y,z],[-.28,0,0])
 pad(black,x,y,z,.062,.052,.044)
 for(const a of [0,Math.PI,Math.PI*1.5])
  bar(alloy,[x,y,z],[x+.14*Math.cos(a),y+.14*Math.sin(a),z-.04*Math.sin(a)],.014)
 const mirror=pane(at(.33),0,1,-.079)
 box(black,mirror,[.218,.061,.035])
 bar(chrome,mirror,pane(at(.356),0,1,-.013),.008)
}
