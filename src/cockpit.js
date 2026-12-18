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
  ctx.lineWidth=9;ctx.lineCap='round'
  for(const [color,value] of [['#224051',1],['#62dcff',Math.min(1,driver.speed*.012)]]){
   ctx.strokeStyle=color;ctx.beginPath();ctx.arc(111,148,84,2.25,2.25+4.92*value);ctx.stroke()
  }
  ctx.textAlign='center'
  ctx.fillStyle='#fff';ctx.font='bold 66px Arial';ctx.fillText(Math.round(driver.speed*3.6),111,162)
  ctx.font='bold 19px Arial';ctx.fillStyle='#8cdff7';ctx.fillText('KM/H',111,192)
  ctx.fillStyle='#deff38';ctx.fillRect(46,246,130*driver.boost,6)
  ctx.font='bold 15px Arial';ctx.fillText('NITRO',111,272)
  map.needsUpdate=true
 }
}
