import * as T from 'three'

// Direction boards, small beach shelters and upturned woven coracles.
export function quyHoaBay(o){
 const {frame,base,baseQ,emit,groundMap,block,beam,basic,steel,pole,edge,rnd,quality,track,cliffs}=o
 const plane=new T.PlaneGeometry()
 const signs=[
  [371,1,'ĐẠI LỘ KHOA HỌC','QUY HÒA'],
  [2760,-1,'LÀNG PHONG','GHỀNH RÁNG'],
  [3252,-1,'BIỂN QUY HÒA','QUY NHƠN'],
  [4098,1,'ĐẠI LỘ KHOA HỌC','TRUNG TÂM KHÁM PHÁ'],
  [5620,1,'QUỐC LỘ 1D','QUY NHƠN']
 ]
 for(const [d,s,title,locality] of signs){
  frame(d,s*(edge(d,s)+5.25),-.19*s)
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=384
  const g=canvas.getContext('2d')
  g.fillStyle='#005999';g.fillRect(0,0,1024,384)
  g.strokeStyle='#f0f6ef';g.lineWidth=9
  g.beginPath();g.roundRect(12,12,1000,360,18);g.stroke()
  g.fillStyle='#fff';g.textAlign='center'
  g.font='800 98px "Fz Montserrat", sans-serif';g.fillText(title,512,163,937)
  g.fillRect(49,207,926,5);g.font='700 65px "Fz Montserrat", sans-serif'
  g.fillText(locality,512,312,936)
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const panel=new T.MeshStandardMaterial({map,roughness:.57,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.21})
  emit(plane,panel,0xffffff,0,4.14,.095,6.4,2.4,1)
  block(0x838786,0,4.14,0,6.48,2.48,.16)
  for(const x of [-2,2]){
   emit(pole,steel,0xb5b6b0,x,.4,-.21,.16,9.28,.16)
   for(let i=0;i<6;i++)emit(pole,basic,i%2?0xce4438:0xf5f0de,x,.17+i*.31,-.21,.174,.31,.174)
  }
 }
 // Use the seabed height, independent of the banking on the road.
 const place=(d,x,z)=>{
  frame(d,0)
  base.set(x,groundMap.ground(x,z),z)
  baseQ.identity()
 }
 // Rounded granite ledges at both ends of the cove. The same low-cost
 // instanced stone is reused for broken pieces piled around each ledge.
 const granite=new T.IcosahedronGeometry(.5,quality?2:1)
 const vertices=granite.attributes.position,albedo=[]
 for(let i=0;i<vertices.count;i++){
  const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i)
  const cut=.96+.12*Math.sin(x*12+z*9)*Math.sin(y*15-x*2)
  vertices.setXYZ(i,x*cut,y*cut+x*.17,z*cut+y*.14)
  const wet=T.MathUtils.smoothstep(y,-.3,.27)
  albedo.push(.46+.7*wet,.55+.57*wet,.53+.53*wet)
 }
 granite.setAttribute('color',new T.Float32BufferAttribute(albedo,3))
 granite.computeVertexNormals()
 for(const [d,side] of [[3350,-1],[3860,1]]){
  const origin=track.sample(d).pos.z
  for(let j=0;j<[16,34,54][quality];j++){
   const angle=2.4*j,radius=Math.sqrt(j)*3.6
   const u=Math.sin(angle)*radius,v=Math.cos(angle)*radius
   place(d,988+u,origin+side*(12+v+u*.7))
   const size=11/(1+j*.32)+.65*(1+Math.sin(j*7.54))
   if(base.y+size*.48<groundMap.waterLine-.2)continue
   emit(granite,cliffs.surfaces,j%3?0xb6a897:0x908476,0,.08*size,0,size*1.32,size*.87,size,.17,j,side*.23,j<7?2:1)
  }
 }
 const bowl=new T.SphereGeometry(.5,24,8,0,Math.PI*2,Math.PI*.5,Math.PI*.5)
 const straw=new T.ConeGeometry(.5,1,12)
 const ribs=new T.TorusGeometry(.5,.016,5,28)
 for(let d=3420;d<3830;d+=32+rnd()*25){
  const {z}=track.sample(d).pos
  const x=947+rnd()*9
  place(d,x,z)
  if(base.y<groundMap.waterLine+.58)continue
  // Open bamboo shelters, paired loungers with slatted backs.
  emit(pole,basic,0x85664e,0,1.02,0,.14,2.74,.14)
  for(let j=0;j<4;j++)emit(straw,basic,[0x917143,0xc79e61,0xb08857,0xddbb80][j],0,2.55+.13*j,0,5-j*.9,.79,5-j*.9,0,.05*j)
  for(const s of [-1,1]){
   const u=s*1.29
   block(0xedebe4,1.1,.35,u,1.65,.13,.78)
   block(0xf9f3de,-.01,.61,u,.86,.13,.78,0,0,-.71)
   for(const side of [-1,1])beam([.1,-.08,u+.33*side],[1.65,.38,u+.33*side],.067,0x745539)
   if(quality)for(let k=-3;k<=3;k++)block(0x226e7d,1.19+.14*k,.421,u,.061,.019,.75,0,0,0,0)
  }
 }
 for(const d of [3380,3578,3737,3845]){
  const {z}=track.sample(d).pos
  for(let i=0;i<4;i++){
   place(d,960+Math.sin(i*3.8+d)*5,z+3.65*i)
   if(base.y<groundMap.waterLine+.36)continue
   const color=[0x286daf,0x098790,0x215878,0xc36435][i]
   emit(bowl,basic,color,0,.67,0,2.76,1.6,2.76)
   for(let j=0;j<3;j++)emit(ribs,basic,j?0xb29960:0x4f3827,0,.68-j*.085,0,2.74-j*.06,2.74-j*.06,2.74-j*.06,Math.PI/2)
   block(0xc79955,0,.64,0,2.72,.1,.29)
   beam([-.87,.72,-1.32],[.87,.82,1.41],.082,0x5b4231)
  }
 }
}
