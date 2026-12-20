import * as T from 'three'

// Keep the waterfront clear of the shortcut starting at 2.57 km.
export const quays=[95,2350,7240]

function canvasMap(size,paint){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=size
 paint(canvas.getContext('2d'))
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return map
}

function pineBoards(){
 const map=canvasMap(512,ctx=>{
  for(let i=0;i<32;i++){
   const x=i*16,v=218+Math.floor(19*Math.sin(i*13))
   ctx.fillStyle=`rgb(${v},${v},${v})`
   ctx.fillRect(x,0,16,512)
   ctx.fillStyle='#60574f'
   ctx.fillRect(x,0,1.6,512)
   ctx.fillStyle='#fff9e9'
   ctx.fillRect(x+2,0,1,512)
   for(let k=0;k<31;k++){
    ctx.fillStyle=k%3?'#32190a10':'#fff9dd23'
    ctx.fillRect(x+3+(i*7+k*11)%13,(43*k+i*79)%512,.75,16+13*(k%9))
   }
  }
  const shade=ctx.createLinearGradient(0,0,0,512)
  shade.addColorStop(0,'#0b111c85')
  shade.addColorStop(.23,'#14203200')
  shade.addColorStop(.78,'#14203200')
  shade.addColorStop(1,'#110a057a')
  ctx.fillStyle=shade
  ctx.fillRect(0,0,512,512)
 })
 return new T.MeshStandardMaterial({map,roughness:.84})
}

// One shared prism. The lower 2/3 is the wall, the upper 1/3 the gable.
function cabin(){
 const ridge=new T.Shape()
 ridge.moveTo(-.5,0)
 ridge.lineTo(.5,0)
 ridge.lineTo(.5,1)
 ridge.lineTo(0,1.5)
 ridge.lineTo(-.5,1)
 ridge.closePath()
 const g=new T.ExtrudeGeometry(ridge,{depth:1,bevelEnabled:false})
 g.translate(0,0,-.5)
 const {position:p,uv,normal}=g.attributes
 for(let i=0;i<p.count;i++){
  const end=Math.abs(normal.getZ(i))>.9
  uv.setXY(i,(end?p.getX(i):p.getZ(i))+.5,p.getY(i)/(end?1.5:1))
 }
 g.clearGroups()
 return g
}

function windowGlass(){
 const map=canvasMap(128,ctx=>{
  const glow=ctx.createRadialGradient(66,38,4,62,49,88)
  glow.addColorStop(0,'#fffde6')
  glow.addColorStop(.56,'#ffdbac')
  glow.addColorStop(1,'#70574f')
  ctx.fillStyle=glow
  ctx.fillRect(0,0,128,128)
  for(const x of [0,101]){
   for(let k=0;k<4;k++){
    ctx.fillStyle=k%2?'#4b283271':'#fff5dd30'
    ctx.fillRect(x+k*7,0,7,128)
   }
  }
  ctx.fillStyle='#251e2988'
  ctx.fillRect(19,99,57,29)
  ctx.fillRect(87,91,16,37)
  ctx.fillStyle='#211d26'
  for(const y of [41,85])ctx.fillRect(0,y,128,4)
  ctx.fillRect(61,0,6,128)
 })
 return new T.MeshBasicMaterial({map,toneMapped:false})
}

export function fishingVillage({track,frame,clear,open,emit,block,beam,neon,basic,steel,cube,pole}){
 const siding=pineBoards(),house=cabin(),pane=windowGlass()
 const icicle=new T.ConeGeometry(.5,1,4,1,true),glass=new T.PlaneGeometry()
 const snow=0xe5f3ff,trim=0xfff4d9,iron=0x333942,oak=0x534439
 const paints=[0xcb3925,0xd88c36,0x447583,0xaf2b26,0xe7d6ae,0x42625f,0xe59a43]
 const metal=(color,...args)=>emit(cube,steel,color,...args)
 for(const [district,start] of quays.entries()){
  const side=district?-1:1
  for(let i=0;i<10;i++){
   const d=start+i*19,n=i+district*11
   if(!open(d,13))continue
   const setback=11.8+1.45*Math.cos(n*2)
   frame(d,side*(track.width*.5+setback),-side*Math.PI/2)
   if(!clear(8))continue
   const color=paints[n%paints.length],wide=n%3===1
   const x=wide?5.65:4.35+.34*(n%3),z=4.4+.36*(n%4)
   const floors=n%4===2?1:2,h=floors*3.12+.44+(n%3)*.24
   const base=.22,top=base+h,ridge=top+h*.5
   const slope=Math.atan2(h*.5,x),over=x+.65
   const height=ridge-over*Math.tan(slope)
   // Timber landing with a white lip above the braced piles.
   for(const a of [-1,1]){
    for(const k of [-1,0,1])emit(pole,basic,oak,a*x,-4.2,k*(z+.94),.42,8.5,.42)
    beam([a*x,-2.4,z+.94],[0,-.22,z+.94],.22,oak,basic)
   }
   block(oak,0,-.15,.6,x*2+2,.55,z*2+3.4)
   block(snow,0,.14,.6,x*2+2.1,.16,z*2+3.5)
   // A narrow landing connects the steps to the bank. Keep its end
   // behind the road shoulder even on the inside of a turn.
   const startZ=z+2.29,endZ=setback-1.4,walk=endZ-startZ
   if(walk>0){
    const mid=(startZ+endZ)*.5
    block(oak,0,-.04,mid,2.26,.37,walk+.08)
    block(snow,0,.165,mid,2.24,.067,walk+.06)
    for(const a of [-1,1]){
     for(const zz of [startZ,endZ])block(oak,a*1.08,-.16,zz,.16,2.51,.16)
     block(trim,a*1.08,1.06,mid,.16,.12,walk+.19)
    }
   }
   emit(house,siding,color,0,base,0,x*2,h,z*2)
   for(const a of [-1,1]){
    const run=over/Math.cos(slope)+.14
    const mid=(height+ridge)*.5
    metal(iron,a*over*.5,mid,0,run,.24,2*z+1.35,0,0,-a*slope)
    block(snow,a*over*.5,mid+.24,0,run+.12,.32,z*2+1.49,0,0,-a*slope)
    block(trim,a*over*.5,mid-.075,z+.67,run,.3,.15,0,0,-a*slope)
    metal(iron,a*over,height-.07,0,.19,.18,z*2+1.42)
    for(const k of [-1,1])block(trim,a*x,base+h*.5,k*z,.19,h,.19)
    block(trim,a*x,top-.21,0,.16,.19,z*2)
    if(floors===2)block(trim,a*x,base+3.13,0,.16,.12,z*2)
    emit(pole,steel,iron,a*(x+.13),height*.5,z-.36,.125,height,.125,0,0,0,0)
    for(let k=0;k<15;k++){
     const len=.12+.48*Math.sin(k*91+n)**6
     emit(icicle,basic,0xc4deef,a*over,height-.15-len*.5,z+.52-k*.18,.071,len,.071,0,0,Math.PI,0)
    }
   }
   const flueX=(n%2?1:-1)*x*.44
   block(0x794a3b,flueX,ridge-.64,-1.5,.82,2.64,.91)
   metal(iron,flueX,ridge+.68,-1.5,1.04,.17,1.16)
   block(snow,flueX,ridge+.81,-1.5,1.07,.13,1.19)
   block(trim,0,top-.17,z,.19+x*2,.19,.17)
   if(floors===2)block(trim,0,base+3.13,z,.19+x*2,.12,.17)

   // Local facade coordinates. Return the windows around both corners
   // so the first face visible from a bend also has occupied rooms.
   let room=n*23
   function windowAt(face,u,y,w=1.33,v=1.55){
    const part=(mat,tint,dy,out,width,paneHeight,thick,lod=1)=>{
     const px=face?face*(x+out):u,pz=face?u:z+out
     emit(mat===pane?glass:cube,mat,tint,px,y+dy,pz,width,paneHeight,thick,0,face*Math.PI*.5,0,lod)
    }
    const glow=[0xffb36a,0x334863,0xffda95,0xd77f42,0x54738a,0xffedc4,0xffc275][room++%7]
    part(basic,iron,0,.041,w+.34,v+.34,.12)
    part(basic,trim,0,.11,w+.22,v+.23,.11)
    part(pane,glow,0,.17,w,v,.025)
    part(basic,trim,0,.195,.062,v+.08,.075,0)
    part(basic,snow,-v*.5-.09,.165,w+.38,.12,.38,0)
    part(basic,trim,v*.5+.15,.145,w+.36,.09,.25,0)
   }
   for(let k=0;k<floors;k++){
    const y=base+1.84+3.12*k
    for(const a of [-1,1]){
     windowAt(0,a*x*.63,y,wide?1.83:1.39)
     for(const u of [-.62,0,.62])windowAt(a,z*u,y,1.37)
    }
    if(k)windowAt(0,0,y,1.25,1.86)
   }
   if(floors===2){
    if(wide)for(const a of [-1,1])windowAt(0,a*.91,top+1.21,1.02,1.33)
    else windowAt(0,0,top+1.16,1.24,1.34)
   }else windowAt(0,0,top+.55,1.1,.68)
   // Panelled entry, transom, porch light and snow-covered steps.
   block(trim,0,1.56,z+.13,1.7,2.64,.21)
   block(n%2?0x243944:0x602923,0,1.52,z+.25,1.42,2.52,.09)
   emit(glass,pane,0xffbb71,0,2.03,z+.31,1.06,1.07,.04)
   for(const a of [-1,1])block(oak,a*.32,.92,z+.31,.52,.76,.07,0,0,0,0)
   for(let k=0;k<2;k++){
    block(0x67707a,0,.28+.13*k,z+1.12-.79*k,2.17,.23,.85)
    block(snow,0,.406+.13*k,z+1.12-.79*k,2.22,.06,.82)
   }
   metal(iron,1.15,2.36,z+.22,.26,.48,.4)
   neon(0xffc974,1.15,2.35,z+.32,.22,.32,.25)
   const balcony=floors===2&&n%3!==0
   const span=balcony?2.05:1.44
   block(oak,0,3.13,z+.79,span*2,.22,1.72)
   block(snow,0,3.3,z+.79,span*2+.15,.16,1.84)
   for(const a of [-1,1]){
    block(trim,a*(span-.16),1.68,z+1.49,.17,2.92,.17)
    if(balcony)block(trim,a*span,4.27,z+.8,.1,.12,1.69)
   }
   if(balcony){
    for(let k=-7;k<=7;k++)block(trim,span*k/7,3.8,z+1.6,.092,.96,.11,0,0,0,0)
    block(trim,0,4.27,z+1.6,span*2+.14,.15,.18)
   }
  }
 }
}
