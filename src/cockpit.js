import {driverOptics} from './driverOptics.js'
import {raceInterior} from './raceInterior.js'
import {tr} from './i18n.js'
import * as T from 'three/webgpu'

// In the Senna the instrument binnacle and the sloping centre stack share
// a material. Project each half of one atlas onto its original glass panel.
export function showSennaDisplays(root){
 const panel=root.getObjectByName('Display')
 if(!panel)return
 const {position,uv}=panel.geometry.attributes
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i)
  const dash=x<-.15
  // Separate the active display from the coplanar dashboard backing.
  if(dash)position.setZ(i,position.getZ(i)+.0015)
  uv.setXY(i,dash?(x+.38175)/.2186:.5+(x+.05566)/.2101,dash?(y-.7538)/.10061:(y-.6227)/.12035)
 }
 const atlas=document.createElement('canvas')
 atlas.width=768;atlas.height=384
 const ctx=atlas.getContext('2d')
 ctx.fillStyle='#040912';ctx.fillRect(0,0,768,384)
 ctx.translate(192,192)
 ctx.textAlign='center'
 for(let i=0;i<=45;i++){
  ctx.save()
  ctx.rotate(2.37+4.68*i/45)
  ctx.fillStyle=i<6?'#55f6da':i>36?'#ff5421':'#627583'
  ctx.fillRect(133,-3,i%5?12:25,6)
  ctx.restore()
 }
 function label(text,x,y,size,color='#e5faff'){
  ctx.font='italic 800 '+size+'px Fz Montserrat, sans-serif'
  ctx.fillStyle=color;ctx.fillText(text,x,y)
 }
 label('P',0,-41,62,'#ffa143')
 label('0',0,58,118)
 label('KM/H',0,92,28)
 ctx.translate(384,0)
 label('APEX RUSH',0,-118,39,'#50e1d8')
 for(const [i,text] of ['SENNA','V8   /   7 DCT','TRACK'].entries()){
  ctx.fillStyle=i===2?'#94340d':'#0e2132'
  ctx.fillRect(-143,-88+i*76,286,63)
  label(text,0,-44+i*76,34)
 }
 const map=new T.CanvasTexture(atlas)
 map.colorSpace=T.SRGBColorSpace
 panel.material.dispose()
 panel.material=new T.MeshBasicMaterial({map,toneMapped:false,side:T.DoubleSide})
}

// Eye and display are mounted to the sprung chassis. Use the existing HUD map
// so race positions and shortcut colours are identical on the centre screen.
export function cockpit(root,radar,spec,color,id,inTunnel){
 const cabin=root.getObjectByName('Passenger cell')
 if(!cabin)return raceInterior(root,radar,spec,color,id,inTunnel)
 const screen=document.createElement('canvas')
 screen.width=512;screen.height=400
 const ctx=screen.getContext('2d'),map=new T.CanvasTexture(screen)
 map.colorSpace=T.SRGBColorSpace
 const panel=new T.Mesh(new T.PlaneGeometry(.358,.199),new T.MeshBasicMaterial({map,toneMapped:false}))
 panel.position.set(-.011,1.003,-.556)
 panel.rotation.x=-Math.atan(.182)
 panel.visible=false
 cabin.add(panel)
 // The centre display falls outside a narrow portrait frustum. Reuse its
 // atlas for a compact driver binnacle mounted behind the wheel.
 const binnacle=new T.Mesh(new T.PlaneGeometry(.209,.055),panel.material)
 binnacle.name='EV driver display'
 binnacle.position.set(-.405,1.103,-.673)
 binnacle.rotation.x=-.23
 const surround=new T.Mesh(new T.BoxGeometry(.225,.07,.035),
  new T.MeshStandardMaterial({color:0x10151e,metalness:.25,roughness:.42}))
 surround.position.z=-.018
 binnacle.add(surround)
 binnacle.visible=false
 cabin.add(binnacle)
 for(const m of [panel,binnacle]){
  const uv=m.geometry.attributes.uv
  for(let i=0;i<uv.count;i++){
   const y=uv.getY(i)
   uv.setY(i,(m===panel?112+288*y:112*y)/400)
  }
 }
 const optics=driverOptics(root.getObjectByName('Race driver'),spec,id,inTunnel)
 map.generateMipmaps=false;map.minFilter=T.LinearFilter
 const glass=root.getObjectByName('Tinted canopy')
 let last=-1
 return function drive(camera,driver,active,time,shake,dt){
  panel.visible=binnacle.visible=active
  // Keep the forward view clear without darkening the course twice.
  if(glass)glass.material.opacity=active?.085:.38
  const light=optics(camera,driver,active,time,shake,dt)
  if(!active){last=-1;return}
  panel.material.color.setScalar(light)
  if(time-last<.066&&time>=last)return
  last=time
  ctx.fillStyle='#091927';ctx.fillRect(0,0,512,288)
  ctx.fillStyle='#32515e';ctx.fillRect(202,12,2,264)
  ctx.fillStyle='#102937';ctx.fillRect(215,12,285,264)
  ctx.drawImage(radar,215,42,285,204)
  ctx.fillStyle='#62dcff';ctx.fillRect(215,268,285*driver.boost,5)
  ctx.font='italic 800 19px "Fz Montserrat",sans-serif'
  ctx.textAlign='left';ctx.fillText('NITRO',226,35)
  ctx.textAlign='right';ctx.fillText(Math.round(driver.boost*100)+'%',490,35)
  ctx.textAlign='center'
  const gauge=(y,r,value,color,readout,label,aux,auxColor,name)=>{
   ctx.save();ctx.translate(108,y)
   const arc=(radius,start,span,amount,tint)=>{
    ctx.lineWidth=6;ctx.strokeStyle=tint
    ctx.beginPath();ctx.arc(0,0,radius,start,start+span*amount);ctx.stroke()
   }
   const t=Math.min(1,value)
   arc(r,2.37,4.68,1,'#344c5f');arc(r,2.37,4.68,t,color)
   for(let i=0;i<=20;i++){
    ctx.save();ctx.rotate(2.37+4.68*i/20);ctx.fillStyle='#fff'
    ctx.fillRect(r-11,-1,i%5===0?8:4,2);ctx.restore()
   }
   ctx.save();ctx.rotate(2.37+4.68*t);ctx.fillStyle=color;ctx.fillRect(r-16,-2,20,4);ctx.restore()
   arc(r,1,1.14,1,'#344c5f');arc(r,1,1.14,aux,auxColor)
   ctx.fillStyle='#fff';ctx.font='italic 800 '+Math.round(r*.76)+'px Fz Montserrat,sans-serif';ctx.fillText(readout,0,5,r*1.36)
   ctx.font='bold 13px Fz Montserrat,sans-serif';ctx.fillStyle='#c8d3df';ctx.fillText(label,0,21)
   ctx.fillStyle=auxColor;ctx.fillText(name,0,r-11)
   ctx.restore()
  }
  gauge(86,75,driver.speed*3.6/400,'#deff38',Math.round(driver.speed*3.6),'KM/H',driver.boost,'#62dcff','NITRO')
  gauge(221,55,driver.rpm/9000,'#ff5438','D','EV',driver.throttle,'#deff38',tr('GA'))
  ctx.fillStyle='#060c14';ctx.fillRect(0,288,512,112)
  ctx.fillStyle='#eaf7ff';ctx.font='italic 800 77px "Fz Montserrat",sans-serif'
  ctx.fillText(Math.round(driver.speed*3.6),121,365)
  ctx.fillStyle='#96aebd';ctx.font='bold 28px "Fz Montserrat",sans-serif'
  ctx.fillText('KM/H',256,362)
  ctx.fillStyle='#62dcff';ctx.fillText('NITRO',399,327)
  ctx.font='italic 800 42px "Fz Montserrat",sans-serif'
  ctx.fillText(Math.round(driver.boost*100)+'%',399,369)
  ctx.fillStyle='#2c3444';ctx.fillRect(28,380,456,9)
  ctx.fillStyle=driver.brakePressure?'#ff7658':'#7dffd8'
  ctx.fillRect(28,380,456*(driver.brakePressure||driver.throttle),9)
  map.needsUpdate=true
 }
}
