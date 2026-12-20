import {tr} from './i18n.js'

export const touchDevice=()=>matchMedia('(pointer: coarse)').matches||
 (navigator.maxTouchPoints>0&&matchMedia('(hover: none)').matches)

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
export function screenTilt(beta,gamma,angle){
 if(!Number.isFinite(beta)||!Number.isFinite(gamma)||!Number.isFinite(angle))return null
 // Project gravity on the screen's right axis, including reverse landscape.
 const rad=Math.PI/180
 const right=Math.sin(beta*rad)*Math.sin(angle*rad)+Math.sin(gamma*rad)*Math.cos(beta*rad)*Math.cos(angle*rad)
 return Math.asin(clamp(right,-1,1))/rad
}

export function steeringAxis(degrees,sensitivity){
 const range=[37,27,18][sensitivity]??27
 const t=clamp((Math.abs(degrees)-2.5)/(range-2.5),0,1)
 return Math.sign(degrees)*t*(.68+.32*t)
}

// Touches have separate owners. Lifting one thumb never releases another
// thumb or a hardware key. A brake tap starts a slide until the car straightens.
export function drivingPad(){
 const held=new Map()
 let boost=false,pendingBrake=false,brakeAge=0,sliding=false,straight=0
 const down=key=>{for(const value of held.values())if(value===key)return true;return false}
 function press(id,key){
  if(key==='boost'&&!down(key)&&!down('brake')&&!pendingBrake)boost=!boost
  if(key==='brake'){
   if(!down(key))brakeAge=0
   pendingBrake=true
   boost=false
  }
  held.set(id,key)
 }
 function clear(){
  held.clear()
  boost=sliding=pendingBrake=false
  brakeAge=straight=0
 }
 function sample(dt,car,axis,auto){
  const steer=Number(down('right'))-Number(down('left'))||axis
  const brake=down('brake')||pendingBrake
  pendingBrake=false
  if(brake)brakeAge+=dt
  if(car.wreck||car.boost<=(car.nitro?0:.085))boost=false
  if(brake&&brakeAge<.27&&Math.abs(steer)>.16&&car.speed>16)sliding=true
  straight=Math.abs(steer)<.1?straight+dt:0
  if(straight>.16||brakeAge>=.27||boost||car.speed<=16||car.wreck||car.jump)sliding=false
  const braking=brake&&!sliding
  return {steer,brake:braking,gas:!braking&&(auto||down('gas')),drift:sliding,nitro:boost}
 }
 return {press,release:id=>held.delete(id),held,down,clear,sample}
}

export const touchHelp='Chạm Nitro để bật hoặc tắt. Chạm phanh khi cua để drift, giữ để giảm tốc.'
const noTilt='Không nhận được cảm biến. Dùng nút trái và phải để lái.'
const homeTip='Trong Safari, chọn Chia sẻ → Thêm vào Màn hình chính → Mở dưới dạng ứng dụng web.'
const appleDevice=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
export function installHint(){
 return appleDevice()&&!navigator.standalone&&!document.fullscreenEnabled&&!document.webkitFullscreenEnabled?tr(homeTip):''
}
const fullTip='Trình duyệt chưa cho phép toàn màn hình. Hãy xoay ngang máy.'

export function mobileControls(settings,{save,camera,recover,playing}){
 if(!touchDevice())return null
 const get=id=>document.getElementById(id)
 const pad=drivingPad(),root=document.documentElement,panel=get('touch')
 const tilt=get('tiltMode'),gauge=get('tiltGauge'),full=get('raceFull'),hint=get('mobileHint')
 const pads=[...panel.querySelectorAll('[data-drive]')]
 const boostButton=panel.querySelector('[data-drive=boost]')
 const ios=appleDevice()
 const standalone=()=>navigator.standalone||matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
 const fullscreen=()=>document.fullscreenElement||document.webkitFullscreenElement
 const angle=()=>screen.orientation?.angle??window.orientation??0
 let timer,owned=false,active=false,sensor=false,neutral=null,axis=0,smooth=0,lastAngle
 let version=0,sensorTimer,notice='',lastSample=0
 root.classList.add('touch-device')
 function say(text,ms=3200){
  clearTimeout(timer)
  hint.textContent=tr(text)
  hint.hidden=false
  timer=setTimeout(()=>hint.hidden=true,ms)
 }
 function updateScreen(){
  full.setAttribute('aria-pressed',!!fullscreen()||!!standalone())
  full.hidden=!!standalone()&&!fullscreen()
  if(!fullscreen()&&owned){owned=false;unlock()}
 }
 async function enterScreen(){
  try{
   if(!fullscreen()&&!standalone()){
    const request=root.requestFullscreen||root.webkitRequestFullscreen
    if(!request)throw Error()
    await request.call(root)
    owned=true
   }
   updateScreen()
  }catch{
   if(playing())say(ios?homeTip:fullTip,6000)
   else if(!ios&&root.requestFullscreen)notice=fullTip
   return
  }
  try{await screen.orientation?.lock?.('landscape')}catch{/* Rotation is optional. */}
 }
 function unlock(){
  try{screen.orientation?.unlock?.()}catch{/* Optional in embedded browsers. */}
 }
 async function exitScreen(){
  unlock()
  try{
   if(fullscreen())await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
  }catch{/* The browser may already have left fullscreen. */}
  owned=false
  updateScreen()
 }
 full.onclick=()=>fullscreen()?exitScreen():enterScreen()
 for(const type of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(type,updateScreen)
 updateScreen()
 function redraw(){
  for(const b of pads)b.classList.toggle('pressed',pad.down(b.dataset.drive))
 }
 function clear(){
  pad.clear()
  gauge.style.removeProperty('--turn')
  redraw()
  panel.classList.remove('boosting','sliding')
  boostButton.setAttribute('aria-pressed','false')
  axis=smooth=0
  neutral=null
  lastSample=performance.now()
 }
 function reading(e){
  const rotation=angle(),degrees=screenTilt(e.beta,e.gamma,rotation)
  if(degrees===null)return
  clearTimeout(sensorTimer)
  if(neutral===null||lastAngle!==rotation){
   lastAngle=rotation
   neutral=clamp(degrees,-8,8)
   smooth=0
  }
  lastSample=performance.now()
  axis=steeringAxis(degrees-neutral,settings.tiltSensitivity)
  if(!sensor){
   // Release steering arrows without dropping a held pedal.
   for(const [id,key] of pad.held)if(key==='left'||key==='right')pad.release(id)
   redraw()
   sensor=true
   panel.classList.add('tilting')
   tilt.setAttribute('aria-pressed','true')
   say('Nghiêng máy để lái')
  }
 }
 function stopSensor(){
  version++
  clearTimeout(sensorTimer)
  removeEventListener('deviceorientation',reading)
  sensor=false
  tilt.setAttribute('aria-pressed','false')
  panel.classList.remove('tilting')
  clear()
 }
 function unavailable(){
  stopSensor()
  if(playing())say(noTilt)
  else notice=noTilt
 }
 async function enableSensor(){
  const token=++version
  try{
   const api=window.DeviceOrientationEvent
   if(!api||!window.isSecureContext)throw Error()
   if(api.requestPermission&&await api.requestPermission()!=='granted')throw Error()
   if(token!==version||!active)return
   addEventListener('deviceorientation',reading)
   sensorTimer=setTimeout(unavailable,2600)
  }catch{if(token===version)unavailable()}
 }
 tilt.onclick=()=>{
  if(!playing())return
  if(sensor){
   settings.tiltSteering=0
   stopSensor()
   say('Chạm trái hoặc phải để lái')
  }else{
   settings.tiltSteering=1
   enableSensor()
  }
  save()
 }
 get('raceCamera').onclick=camera
 get('raceRecover').onclick=recover
 panel.oncontextmenu=e=>e.preventDefault()
 for(const b of pads){
  b.onpointerdown=e=>{
   if(!playing()||e.button!==0)return
   e.preventDefault()
   b.setPointerCapture(e.pointerId)
   pad.press(e.pointerId,b.dataset.drive)
   redraw()
  }
  b.onpointermove=e=>{
   if(!pad.held.has(e.pointerId)||b.parentElement.id!=='steering')return
   const box=b.parentElement.getBoundingClientRect()
   pad.press(e.pointerId,e.clientX<box.left+box.width*.5?'left':'right')
   redraw()
  }
  b.onpointerup=b.onlostpointercapture=e=>{pad.release(e.pointerId);redraw()}
  b.onpointercancel=clear
 }
 screen.orientation?.addEventListener?.('change',clear)
 addEventListener('orientationchange',clear)
 document.addEventListener('visibilitychange',clear)
 function sample(dt,car){
  if(sensor&&performance.now()-lastSample>4000)unavailable()
  smooth+=(axis-smooth)*(1-Math.exp(-dt*19))
  if(sensor)gauge.style.setProperty('--turn',(smooth*45).toFixed(1)+'%')
  const cmd=pad.sample(dt,car,Math.abs(smooth)<.01?0:smooth,!!settings.autoGas)
  if(panel.classList.contains('boosting')!==cmd.nitro){
   panel.classList.toggle('boosting',cmd.nitro)
   boostButton.setAttribute('aria-pressed',cmd.nitro)
  }
  panel.classList.toggle('sliding',cmd.drift)
  return cmd
 }
 return {
  clear,sample,
  rev:()=>settings.autoGas?(pad.down('brake')?0:.4):pad.down('gas'),
  start(){
   active=true
   notice=''
   panel.classList.toggle('manual',!settings.autoGas)
   // Permission and fullscreen both need the initiating tap on some browsers.
   if(settings.tiltSteering)enableSensor()
   if(settings.autoFullscreen&&(standalone()||navigator.userActivation?.isActive!==false))enterScreen()
  },
  ready(){
   clear()
   say(notice||(sensor?'Nghiêng máy để lái':touchHelp),4000)
   notice=''
  },
  stop(){
   active=false
   stopSensor()
   clearTimeout(timer)
   hint.hidden=true
   if(owned)exitScreen()
   else if(standalone())unlock()
  }
 }
}
