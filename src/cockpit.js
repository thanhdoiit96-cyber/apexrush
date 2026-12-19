import * as T from 'three/webgpu'

// Eye and display are mounted to the sprung chassis. Use the existing HUD map
// so race positions and shortcut colours are identical on the centre screen.
export function cockpit(root,radar){
 const cabin=root.getObjectByName('Passenger cell')
 if(!cabin)return
 const screen=document.createElement('canvas')
 screen.width=512;screen.height=288
 const ctx=screen.getContext('2d'),map=new T.CanvasTexture(screen)
 map.colorSpace=T.SRGBColorSpace
 const panel=new T.Mesh(new T.PlaneGeometry(.358,.199),new T.MeshBasicMaterial({map,toneMapped:false}))
 panel.position.set(-.011,1.003,-.556)
 panel.rotation.x=-Math.atan(.182)
 panel.visible=false
 cabin.add(panel)
 const forward=new T.Vector3()
 const glass=root.getObjectByName('Tinted canopy')
 let last=-1
 return function drive(camera,driver,active,time,shake){
  panel.visible=active
  // Keep the forward view clear without darkening the course twice.
  if(glass)glass.material.opacity=active?.085:.38
  if(!active)return
  cabin.updateWorldMatrix(true,false)
  const world=cabin.matrixWorld
  camera.position.set(-.355,1.302+shake*.23,-.098).applyMatrix4(world)
  camera.up.set(0,1,0).transformDirection(world)
  forward.set(.07+T.MathUtils.clamp(driver.steer*.12,-.12,.12),-.133,-1).transformDirection(world)
  camera.lookAt(forward.add(camera.position))
  if(time-last<.066&&time>=last)return
  last=time
  ctx.fillStyle='#091927';ctx.fillRect(0,0,512,288)
  ctx.fillStyle='#102937';ctx.fillRect(215,12,285,264)
  ctx.drawImage(radar,215,42,285,204)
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
   ctx.fillStyle='#fff';ctx.font='italic 800 '+Math.round(r*.76)+'px "Barlow Condensed",sans-serif';ctx.fillText(readout,0,5)
   ctx.font='bold 13px Barlow,sans-serif';ctx.fillStyle='#c8d3df';ctx.fillText(label,0,21)
   ctx.fillStyle=auxColor;ctx.fillText(name,0,r-11)
   ctx.restore()
  }
  gauge(86,75,driver.speed*3.6/400,'#deff38',Math.round(driver.speed*3.6),'KM/H',driver.boost,'#62dcff','NITRO')
  gauge(221,55,driver.rpm/9000,'#ff5438','D','EV · RPM',driver.throttle,'#deff38','GA')
  map.needsUpdate=true
 }
}
