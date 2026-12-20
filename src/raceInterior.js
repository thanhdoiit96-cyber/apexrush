import * as T from 'three/webgpu'
import {parts} from './driver.js'

const dark=0x10151b,pad=0x222830,edge=0x4e575f,alloy=0xa5adb0
const v=(...a)=>new T.Vector3(...a)

// A single lightweight competition interior for cars with sealed shells.
// Everything is in the driver's sprung frame, including the existing hands.
export function raceInterior(root,radar,spec,color){
 const pilot=root.getObjectByName('Race driver')
 const grip=pilot.getObjectByName('Driver grip')
 const shell=pilot.parent
 const outside=[...root.children.filter(n=>n!==shell),...shell.children.filter(n=>n!==pilot&&n.userData.power===undefined)]
 const saved=new Map()
 const trim=color||spec.color
 const dash=parts(),wheel=parts(),leather=parts(),hood=parts()
 const node=new T.Group()
 node.name='Competition cockpit'
 pilot.add(node)
 const box=(part,tint,x,y,z,w,h,d,rx=0,rz=0,ry=0)=>part.add(
  new T.BoxGeometry(w,h,d).rotateX(rx).rotateZ(rz).rotateY(ry),tint,x,y,z)
 const mid=-pilot.position.x,half=spec.width*.48
 const dashZ=-.787
 // Sloping cowl, stitched brow, shoulder vents and inset dash trim.
 box(dash,pad,mid,-.481,dashZ,spec.width,.4,.38,-.13)
 box(dash,dark,mid,-.277,-.843,spec.width,.092,.465,-.073)
 dash.oval(pad,mid,-.242,-.933,half,.05,.164)
 for(const s of [-1,1]){
  const x=mid+half*s*.42
  dash.bar(dark,v(x-.255,-.192,-.99),v(x+.255,-.192,-1.041),.008)
  dash.bar(edge,v(x-.244,-.195,-.962),v(x,-.188,-1.015),.005)
  dash.bar(dark,v(x,-.197,-.96),v(x,-.187,-1.015),.011)
 }
 box(dash,edge,mid,-.336,-.585,spec.width,.006,.012)
 box(dash,dark,mid,-.334,-.632,spec.width,.058,.089)
 box(dash,trim,mid,-.344,-.583,spec.width,.009,.012)
 for(let k=-52;k<=72;k++)box(dash,alloy,k*.012,-.299,-.604,.006,.0015,.0035)
 const nose=Math.max(1.58,spec.length*.5+pilot.position.z)
 hood.oval(trim,mid,-.347,-(nose+.88)/2,half,.092,(nose-.64)*.56,-.084)
 for(const s of [-1,1]){
  const x=mid+half*s
  hood.oval(trim,mid+s*half*.77,-.34,-(nose+.92)/2,.146,.104,(nose-.8)*.51,-.095)
  dash.bar(dark,v(x*.89,-.395,-.99),v(x*.69,.29,-.197),.068,.054)
  dash.bar(pad,v(x*.89,-.39,-.95),v(x*.69,.29,-.157),.041,.033)
  dash.bar(trim,v(x*.92,-.37,-.99),v(x*.74,.27,-.197),.026,.018)
  box(dash,pad,x,-.382,-.386,.17,.31,1.03)
  box(dash,dark,x,-.222,-.386,.18,.043,1.03)
  box(dash,edge,x-s*.088,-.275,-.386,.008,.008,1.03)
  const vent=s*.296
  box(dash,edge,vent,-.388,-.543,.13,.075,.109)
  box(dash,dark,vent,-.388,-.485,.122,.068,.015)
  for(let i=-2;i<=2;i++)box(dash,pad,vent,-.388+i*.012,-.474,.116,.004,.016,-.24)
  // Aluminium paddle shifters stay on the column.
  box(dash,edge,.116*s,-.303,-.535,.042,.148,.014,-.25,-s*.08)
  box(dash,alloy,.116*s,-.26,-.509,.015,.002,.002)
  if(s>0)box(dash,alloy,.116,-.26,-.509,.002,.015,.002)
 }
 // Leather rim, alignment tape and machined hub mounted on the hand rig.
 const arc=(part,c,r,tube,a,length)=>part.add(new T.TorusGeometry(r,tube,12,72,length).rotateZ(a),c,0,0,.004)
 arc(leather,dark,.158,.019,0,Math.PI*2)
 arc(wheel,trim,.158,.0197,1.50,.14)
 for(const s of [-1,1]){
  arc(wheel,alloy,.158,.0196,1.562+s*.111,.017)
  box(wheel,pad,s*.082,0,.006,.131,.041,.027,0,.14*s)
  box(wheel,edge,s*.079,-.014,.023,.071,.003,.003,0,.14*s)
  box(wheel,edge,s*.028,-.093,.003,.023,.117,.015,0,-.16*s)
  for(let i=0;i<3;i++){
   wheel.oval([0xc03023,0x1363bf,0x9caa46][i],s*(.106-.02*i),.007,.022,.008,.008,.005)
  }
 }
 wheel.oval(dark,0,0,.018,.063,.046,.017)
 wheel.add(new T.TorusGeometry(.026,.0016,6,32),alloy,0,0,.034)
 for(let i=0;i<6;i++){
  const angle=Math.PI*i/3
  wheel.oval(alloy,.034*Math.cos(angle),.031*Math.sin(angle),.031,.003,.003,.003)
 }
 for(let i=-1;i<=1;i++)box(wheel,i?alloy:trim,.011*i,0,.036,.007,.015,.002,0,-.37)
 // Recessed digital cluster and the navigator share one texture upload.
 const lcd=document.createElement('canvas')
 lcd.width=1024;lcd.height=256
 const ctx=lcd.getContext('2d'),map=new T.CanvasTexture(lcd)
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter
 const screen=new T.MeshBasicMaterial({map,toneMapped:false})
 function panel(x,y,z,w,h,turn,i){
  box(dash,dark,x-.021*Math.sin(turn),y,z-.021*Math.cos(turn),w+.029,h+.023,.04,0,0,turn)
  const g=new T.PlaneGeometry(w,h),uv=g.attributes.uv
  for(let j=0;j<uv.count;j++)uv.setX(j,(i+uv.getX(j))*.5)
  const m=new T.Mesh(g,screen)
  m.position.set(x,y,z);m.rotation.y=turn;node.add(m)
 }
 panel(0,-.251,-.553,.236,.107,0,0)
 panel(.426,-.301,-.461,.235,.154,-.57,1)
 box(dash,pad,0,-.18,-.597,.278,.013,.112)
 const finish=(parent,batch,roughness,metalness)=>{
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,envMapIntensity:.36})
  return batch.mesh(parent,'Driver view',mat)
 }
 finish(node,dash,.68,.24)
 finish(node,hood,.22,.65)
 const rim=finish(grip,leather,.86,.02),centre=finish(grip,wheel,.41,.42)
 let last=-1,inside=false,lean=0
 const forward=v()
 node.visible=rim.visible=centre.visible=false
 return function drive(camera,driver,active,time,shake,dt){
  if(active!==inside){
   inside=active
   node.visible=rim.visible=centre.visible=active
   if(active){
    for(const obj of outside){saved.set(obj,obj.visible);obj.visible=false}
    last=-1;lean=0
   }else{
    for(const [obj,visible] of saved)obj.visible=visible
    saved.clear()
   }
  }
  if(!active)return
  pilot.updateWorldMatrix(true,false)
  const world=pilot.matrixWorld
  lean=T.MathUtils.damp(lean,T.MathUtils.clamp(driver.steer*.074+driver.yaw*.16,-.124,.124),8,dt)
  camera.position.set(-lean*.12,-.018+shake*.19,.065-driver.brakePressure*.014).applyMatrix4(world)
  camera.up.set(0,1,0).transformDirection(world)
  forward.set(lean,-.168,-1).transformDirection(world)
  camera.lookAt(forward.add(camera.position))
  if(time>=last&&time-last<.042)return
  last=time
  paint(ctx,radar,driver,spec)
  map.needsUpdate=true
 }
}

function paint(g,radar,c,spec){
 const mint='#54f6c9',white='#e6f4ff',blue='#4edfff'
 g.fillStyle='#071019';g.fillRect(0,0,1024,256)
 g.textAlign='center'
 function text(label,x,y,size,ink=white,width=505){
  g.font='italic 800 '+size+'px "Fz Montserrat",sans-serif'
  g.fillStyle=ink;g.fillText(label,x,y,width)
 }
 const rpm=c.rpm/8500
 for(let j=0;j<28;j++){
  g.fillStyle=j>=28*rpm?'#263444':j<19?mint:j<24?'#ffca40':'#ff4c32'
  g.fillRect(18+j*17,15,13,25)
 }
 text(Math.round(c.speed*3.6),203,153,122)
 text('KM/H',204,188,30,'#94a9bd')
 text(spec.type==='Electric'?'D':c.gear,375,148,100,c.shift?'#ffd448':mint)
 text('GEAR',375,186,26)
 g.fillStyle='#223747';g.fillRect(24,211,462,18)
 g.fillStyle=blue;g.fillRect(24,211,462*c.boost,18)
 g.fillStyle='#122634';g.fillRect(521,10,493,236)
 g.drawImage(radar,526,20,294,211)
 // Keep speed visible on the centre stack when a gloved hand crosses the cluster.
 text(Math.round(c.speed*3.6),899,66,60,white,170)
 text('KM/H',899,93,21,'#94a9bd')
 text('NITRO',899,149,26,blue)
 text(Math.round(c.boost*100)+'%',899,207,54,blue,176)
}
