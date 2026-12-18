import * as T from 'three/webgpu'
import {workshop} from './workshop.js'
import {reflector,texture,positionWorld,cameraPosition,normalWorld} from 'three/tsl'
export const events=[
 ['Tokyo','Neon City','Mưa đêm',0x07132d,0x36496a,0x9ccaff,.0036],
 ['Nevada','Desert','Nắng gắt',0x2069ad,0xffdfbd,0xffdfad,.002],
 ['Iceland','Frozen Wilderness','Tuyết nhẹ',0x061731,0x7cabc2,0xaffaff,.0028],
 ['Venice','Historic City','Hoàng hôn',0x5373a8,0xffb489,0xffbd87,.0026],
 ['Orbital','Launch Facility','Gió biển',0x1c66b1,0xccedff,0xfff6dc,.0018],
 ['Dubai','Luxury Metropolis','Bụi vàng',0x508acc,0xffddab,0xffce8f,.0024],
 ['Riviera','Mediterranean Coast','Trời trong',0x0658a5,0xc4edff,0xfff6d9,.0016],
 ['Alpine','Mountain Pass','Mây thấp',0x254d7b,0xd0dfe9,0xffeed3,.0026]
]
function canvasMap(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t
}
function grain(n=512){
 const c=canvasMap(n,n,(g,w,h)=>{
 const im=g.createImageData(w,h);let seed=43
 for(let j=0;j<w*h;j++){
 seed=(Math.imul(1664525,seed)+1013904223)>>>0
 const a=seed/4294967296
 im.data.set([a*210+20,a*210+20,a*210+20,255],j*4)
 }g.putImageData(im,0,0)
 })
 c.colorSpace=T.NoColorSpace;c.wrapS=c.wrapT=T.RepeatWrapping;return c
}
export function probe(id,bearing){
 const W=id<0?2048:1024,H=W/2,buf=new Uint16Array(W*H*4)
 const night=id===0||id===2,studio=id===-1
 const hi=new T.Color(studio?0x465975:events[id][3]),lo=new T.Color(studio?0x8794a6:events[id][4]),c=new T.Color()
 const warm=new T.Color(studio?0xfff2dd:events[id][5])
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
    c.copy(lo).lerp(hi,clamp(Math.max(0,up)**.52*1.26,0,1))
    if(up<0)c.setRGB(.069,.078,.092).multiplyScalar(night?.39:1)
    if(up>-.055&&up<skyline)c.multiplyScalar(night?.23:.19)
    if(id===0&&y>.48&&up<skyline&&i%33<3)c.setRGB(...(i%66<4?[4,.045,.7]:[.04,2,4]))
    if(id===2&&up>.2&&up<aurora)c.g+=.17
    if(bearing&&up>0){
     const dot=clamp(dx*bearing.x+dz*bearing.z+up*bearing.y,0,1)
     const glow=(night?.13:1)*(.54*dot**64+9*dot**1500)
     c.r+=warm.r*glow;c.g+=warm.g*glow;c.b+=warm.b*glow
    }
   }
   buf[k]=T.DataUtils.toHalfFloat(c.r);buf[k+1]=T.DataUtils.toHalfFloat(c.g);buf[k+2]=T.DataUtils.toHalfFloat(c.b);buf[k+3]=15360
  }
 }
 const t=new T.DataTexture(buf,W,H,T.RGBAFormat,T.HalfFloatType)
 t.mapping=T.EquirectangularReflectionMapping;t.needsUpdate=true;return t
}
export function shadow(scene,root){
 const m=canvasMap(256,512,(g,w,h)=>{
  // Bake the chassis penumbra and four contact patches into one draw per car.
  for(let j=0;j<48;j++){
   g.fillStyle='rgba(0,0,0,.045)'
   g.beginPath();g.roundRect(14+j*1.09,32+j*1.56,w-28-j*2.18,h-64-j*3.12,59);g.fill()
  }
  for(const wheel of root.children.filter(o=>/knuckle|carrier/.test(o.name))){
   g.save()
   g.translate(w*(.5+wheel.position.x/3.25),h*(.5+wheel.position.z/6.1))
   g.scale(24,39)
   const contact=g.createRadialGradient(0,0,0,0,0,1)
   contact.addColorStop(0,'#000');contact.addColorStop(.33,'#000e');contact.addColorStop(1,'#0000')
   g.fillStyle=contact;g.fillRect(-1,-1,2,2);g.restore()
  }
 })
 const o=new T.Mesh(new T.PlaneGeometry(3.25,6.1),new T.MeshBasicMaterial({map:m,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}))
 o.rotation.x=-Math.PI/2;scene.add(o);return o
}
export function studio(quality){
 const scene=new T.Scene()
 scene.environment=probe(-1);scene.environmentIntensity=1.04
 scene.background=new T.Color(0x10151c);scene.fog=new T.FogExp2(0x1c2631,.036)
 scene.add(new T.HemisphereLight(0xe3f0ff,0x87939c,.47))
 const key=new T.DirectionalLight(0xfff2e1,1.68);key.position.set(5,8,5);scene.add(key)
 key.castShadow=quality>0
 key.shadow.mapSize.setScalar(quality===2?2048:1024)
 Object.assign(key.shadow.camera,{left:-3.5,right:3.5,top:3.5,bottom:-3.5,near:4,far:18})
 key.shadow.camera.updateProjectionMatrix()
 key.shadow.bias=-.00015;key.shadow.normalBias=.006
 const rim=new T.DirectionalLight(0xc3eaff,1.46);rim.position.set(-4,6,-6);scene.add(rim)
 const n=grain();n.repeat.set(12,12)
 const mirror=reflector({resolutionScale:.55,generateMipmaps:true,bounces:false})
 const wear=workshop(scene,canvasMap)
 const floor=new T.MeshStandardNodeMaterial({color:0x3a4653,map:wear,roughnessMap:wear,metalness:.26,roughness:.77,bumpMap:n,bumpScale:.012})
 const fresnel=normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().saturate().oneMinus().pow(5)
 floor.emissiveNode=mirror.level(2.65).rgb.mul(texture(n).r.mul(.11).add(.6)).mul(fresnel.mul(.55).add(.09))
 const slab=new T.Mesh(new T.PlaneGeometry(60,60),floor)
 slab.receiveShadow=true
 slab.rotation.x=-Math.PI/2;slab.add(mirror.target);scene.add(slab)
 const steel=new T.MeshStandardMaterial({color:0x17212b,metalness:.56,roughness:.4})
 const joint=new T.MeshStandardMaterial({color:0x0a121a,roughness:.47})
 const white=new T.MeshBasicMaterial({color:new T.Color(4,5,6)})
 const accent=new T.MeshBasicMaterial({color:0xdfff38})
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
   box(group,j*3,1.55,-9.04,.08,2.9,.06,white)
   box(group,j*3,.32,-9.02,.57,.21,.08,accent)
   }
  }
  for(let i=0;i<6;i++)box(group,0,3.1+i*.29,-9.88,18,.1,.08,joint)
  for(let j=-2;j<=2;j++){box(group,3*j,5.75,-6.8,2.8,.06,.22,white);box(group,3*j,5.75,-5.9,2.8,.06,.22,white)}
  for(let j=-5;j<=5;j++)box(group,j*.5,.003,-4.4,.2,.002,.5,steel).rotation.y=.5
  box(group,0,.003,-4,5.5,.002,.035,accent)
 }
 return scene
}
