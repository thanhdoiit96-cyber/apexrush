import * as T from 'three/webgpu'
import {workshop} from './workshop.js'
import {bayFloor} from './bayFloor.js'
import {daylight} from './daylight.js'
export const events=[
 ['TP.HCM','Ba Son · Thủ Thiêm','Mưa đêm',0x070e25,0x273854,0xb5d5ff,.00138],
 ['Moab','Red Canyon','Nắng gắt',0x195799,0xffdfbc,0xffd7a4,.00178],
 ['Tromsø','Polar Fjord','Tuyết nhẹ',0x040d24,0x6087a3,0xb8e9ff,.00245],
 ['Hội An','Sông Hoài','Hoàng hôn',0x674a81,0xffb18c,0xffbe78,.00265],
 ['Cape Canaveral','Launch Complex','Gió biển',0x185c98,0xc6e6f5,0xfff1cf,.00165],
 ['Doha','West Bay','Bụi vàng',0x508acc,0xffddab,0xffce8f,.0024],
 ['Đà Nẵng','Hải Vân','Trời trong',0x0658a5,0xc4edff,0xfff6d9,.0016],
 ['Đà Lạt','Đèo Prenn','Mưa nhẹ',0x536779,0xb7c8cf,0xe9f3ff,.0028],
 ['Mù Cang Chải','La Pán Tẩn','Mùa hoa tớ dày',0x467bb2,0xffdfc6,0xffdaa9,.00191],
 ['Mã Pì Lèng','Đường Hạnh Phúc · Nho Quế','Nắng cuối chiều',0x246297,0xffe4b8,0xffd396,.00147],
 ['Quy Nhơn','Silicon Valley','Gió biển',0x1166ae,0xcbecfa,0xfff3d5,.00153]
]
export const eventName=id=>id===10?events[id][0]+' – '+events[id][1]:events[id][0]
function canvasMap(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}
export function probe(id,bearing,clouds){
 const W=id<0?2048:1024,H=W/2,buf=new Uint16Array(W*H*4)
 const night=id===0||id===2,studio=id===-1
 const gradient=studio?0:daylight(id).gradient
 const hi=new T.Color(studio?0x465975:events[id][3]),lo=new T.Color(studio?0x8794a6:events[id][4]),c=new T.Color()
 const warm=new T.Color(studio?0xfff2dd:events[id][5])
 const vapor=lo.clone().multiplyScalar(night?.42:id===7?.56:.76)
 const clamp=T.MathUtils.clamp
 const city=[0,3,4,5,6].includes(id)
 const azimuth=Array.from({length:W},(_,i)=>{
  const az=((i+.5)/W-.5)*2*Math.PI
  const skyline=city?.11+.22*Math.sin(Math.floor((i+.5)*68/W)*77):.075+.085*Math.sin(az*7)+.04*Math.cos(az*19)
  return [Math.cos(az),Math.sin(az),skyline,.41+.08*Math.sin(az*6)]
 })
 for(let j=0;j<H;j++){
  const y=(j+.5)/H,lat=(y-.5)*Math.PI,up=Math.sin(lat),radius=Math.cos(lat)
  for(let i=0;i<W;i++){
   const [east,north,skyline,aurora]=azimuth[i],k=4*(i+j*W)
   const dx=east*radius,dz=north*radius
   if(studio){
    // Intersect the viewing ray with the workshop walls and ceiling.
    // Straight bars curve naturally around a fender or a windscreen.
    const scale=9.1/Math.max(Math.abs(dx),Math.abs(dz))
    const height=1+up*scale,along=Math.min(Math.abs(dx),Math.abs(dz))*scale
    if(height<0){
     c.setRGB(.11,.126,.146).multiplyScalar(1-.83*up*up)
     if(Math.abs(up+.23)<.004)c.setRGB(.68,.81,.09)
    }else if(height<5.75){
     const bay=Math.abs((along+3)%6-3)
     c.setRGB(.045,.061,.082).multiplyScalar(.52+.48*height/5.75)
     if(height<1.32&&height%.22<.03)c.setRGB(.26,.29,.32)
     if(height>3.24&&height<4.24&&height%.21<.095)c.multiplyScalar(3)
     if(bay<.075&&height<3.1||Math.abs(height-3)<.057&&bay>.58)c.setRGB(7.8,9.1,10.4)
     if(bay>2.46&&bay<2.56&&height>2.2&&height<2.72)c.setRGB(5.8,1.45,.27)
    }else{
     const a=Math.abs(4.75*dx/up),b=Math.abs(4.75*dz/up)
     c.setRGB(.104,.126,.149)
     if(a<5&&b<7)c.multiplyScalar(.45)
     if(a>1.65&&a<2.46&&b<5.6&&b%2.8<2.69)c.setRGB(6.6,6.9,7.3)
     if(a<4.9&&Math.abs(b-4.65)<.105)c.setRGB(8.2,7.7,6.9)
     if(a<.59&&b<3.8)c.setRGB(.87,.94,1.06)
     if(Math.abs(a-3.19)<.084&&b<6.2)c.setRGB(4.4,6.5,8.7)
     if(Math.abs(Math.max(a,b)-6.35)<.15&&Math.min(a,b)%3<2.8)c.setRGB(5.6,6.2,7.1)
    }
   }else{
    c.copy(lo).lerp(hi,clamp(Math.max(0,up)**gradient*1.38,0,1))
    // Low-frequency cloud cover at race start for the rough PMREM lobes.
    // The cube probe on the car captures the moving sky at higher frequencies.
    const cover=clouds&&up>.004?clouds.coverage(dx,up,dz)*Math.min(1,up*12):0
    if(cover)c.lerp(vapor,cover)
    if(up<0)c.setRGB(.069,.078,.092).multiplyScalar(night?.39:1)
    if(up>-.055&&up<skyline)c.multiplyScalar(night?.23:.19)
    if(id===0&&y>.48&&up<skyline&&i%33<3)c.setRGB(...(i%66<4?[4,.045,.7]:[.04,2,4]))
    if(id===2&&up>.2&&up<aurora)c.g+=.17
    if(bearing&&up>0){
     const dot=clamp(dx*bearing.x+dz*bearing.z+up*bearing.y,0,1)
     const glow=(night?.13:1)*(.54*dot**64+9*dot**1500)*(1-.9*cover)
     c.r+=warm.r*glow;c.g+=warm.g*glow;c.b+=warm.b*glow
    }
   }
   buf[k]=T.DataUtils.toHalfFloat(c.r);buf[k+1]=T.DataUtils.toHalfFloat(c.g);buf[k+2]=T.DataUtils.toHalfFloat(c.b);buf[k+3]=15360
  }
 }
 const t=new T.DataTexture(buf,W,H,T.RGBAFormat,T.HalfFloatType)
 t.mapping=T.EquirectangularReflectionMapping;t.needsUpdate=true;return t
}
export function shadow(scene,root,spec){
 const w=spec?.width??1.92,l=spec?.length??4.56
 const width=w+1.62,length=l+1.74
 const wheels=root.children.filter(o=>/knuckle|carrier/.test(o.name))
 const m=canvasMap(192,320,(g,x,y)=>{
  // Integrate a soft, rounded underbody umbra. Axle and tire terms are
  // tighter than the chassis and use the actual mesh hub positions.
  const data=g.createImageData(x,y)
  for(let j=0;j<y;j++)for(let i=0;i<x;i++){
   const u=((i+.5)/x-.5)*width,v=((j+.5)/y-.5)*length
   const dx=Math.max(0,Math.abs(u)-w*.312),dz=Math.max(0,Math.abs(v)-l*.31)
   const r=dx*dx+dz*dz*.69
   let transmission=1-.45*Math.exp(-r*2.4)-.33*Math.exp(-r*10)
   for(const wheel of wheels){
    const a=u-wheel.position.x,b=v-wheel.position.z
    if(Math.abs(a)>.75||Math.abs(b)>.98)continue
    transmission*=1-.54*Math.exp(-14*a*a-8*b*b)-.45*Math.exp(-72*a*a-34*b*b)
   }
   data.data[(j*x+i)*4+3]=Math.round(255*(1-transmission))
  }
  g.putImageData(data,0,0)
 })
 const o=new T.Mesh(new T.PlaneGeometry(width,length),new T.MeshBasicMaterial({map:m,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
 o.rotation.x=-Math.PI/2;scene.add(o);return o
}
export function studio(quality){
 const scene=new T.Scene()
 scene.environment=probe(-1);scene.environmentIntensity=.89
 scene.background=new T.Color(0x0c1118);scene.fog=new T.FogExp2(0x182531,.027)
 scene.add(new T.HemisphereLight(0xdbeaff,0x878799,.31))
 const key=new T.DirectionalLight(0xfff1e2,1.04);key.position.set(3,7,-4);scene.add(key)
 key.castShadow=quality>0
 key.shadow.mapSize.setScalar(quality===2?2048:1024)
 Object.assign(key.shadow.camera,{left:-3.5,right:3.5,top:3.5,bottom:-3.5,near:4,far:18})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.bias=-.00015;key.shadow.normalBias=.006
 const rim=new T.DirectionalLight(0xa7dbff,1.16);rim.position.set(-4,4,5);scene.add(rim)
 // Focus the light onto the panels, leaving the walls outside the key pool.
 for(const [x,z,tone,watts] of [[2.1,-2,0xffeee0,39],[-2.25,1.4,0xbde4ff,46]]){
  const beam=new T.SpotLight(tone,watts,9,.78,.8,2)
  beam.position.set(x,5.22,z);beam.target.position.set(0,.4,z*.44)
  scene.add(beam,beam.target)
 }
 bayFloor(scene,workshop(scene,canvasMap),quality)
 const steel=new T.MeshStandardMaterial({color:0x17212b,metalness:.56,roughness:.4})
 const joint=new T.MeshStandardMaterial({color:0x0a121a,roughness:.47})
 const white=new T.MeshBasicMaterial({color:new T.Color(4,5,6)})
 const accent=new T.MeshBasicMaterial({color:0xe8b249})
 const cube=new T.BoxGeometry()
 function box(group,x,y,z,a,b,c,mat){
 const o=new T.Mesh(cube,mat);o.position.set(x,y,z);o.scale.set(a,b,c);group.add(o);return o
 }
 for(let i=-5;i<=5;i++)for(let a=0;a<2;a++){
 box(scene,a?0:i*3,.001,a?i*3:0,a?32:.012,.002,a?.012:32,joint)
 }
 for(let k=0;k<4;k++){
  const group=new T.Group();group.rotation.y=Math.PI/2*k;scene.add(group)
  for(let j=-3;j<=3;j++){
   box(group,3*j,3,-10,2.96,6,.14,steel)
   box(group,3*j,1.3,-9.89,2.97,.025,.03,joint)
   box(group,3*j,.18,-9.89,2.95,.2,.08,joint)
   if(j%2===0){
   box(group,j*3,3,-9.48,.56,6,.85,joint)
   box(group,j*3,1.55,-9.04,.045,2.68,.06,white)
   box(group,j*3,.32,-9.02,.57,.21,.08,accent)
   }
  }
  for(let i=0;i<6;i++)box(group,0,3.1+i*.29,-9.88,18,.1,.08,joint)
  for(let j=-2;j<=2;j++){box(group,3*j,5.75,-6.8,2.8,.06,.22,white);box(group,3*j,5.75,-5.9,2.8,.06,.22,white)}
  for(const s of [-1,1]){
   if(k%2===0){
   box(group,s*2.05,5.47,-1.42,.94,.12,2.74,joint)
   box(group,s*2.05,5.39,-1.42,.81,.028,2.6,white)
   }
   box(group,s*2.56,.003,-3.95,.76,.002,.047,accent)
   box(group,s*2.915,.003,-3.59,.047,.002,.77,accent)
  }
 }
 return scene
}
