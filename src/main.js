import {prepareCityPasses,cityCar,primeCity} from './saigonPasses.js'
import {tr,decimal,lapCount} from './i18n.js'
import * as T from 'three/webgpu'
import {raceSignal,signalDisplay} from './raceSignals.js'
import './raceSignals.css'
import {flightPose} from './flight.js'
import {cockpit,showSennaDisplays} from './cockpit.js'
import {raceDriver} from './driver.js'
import {compactWheels} from './wheelSurfaces.js'
import {instrumentsHUD} from './instruments.js'
import './career.css'
import './online.css'
import './menu.css'
import './garage.css'
import './interface.css'
import './milestones.css'
import './social.css'
import './mobile.css'
import {mobileControls,touchHelp} from './mobileControls.js'
import {prepareVerge} from './verge.js'
import {trophyCase} from './trophyCase.js'
import {setupOnline} from './online.js'
import {events,studio,shadow} from './lighting.js'
import {lights} from './sky.js'
import {carReflections} from './carReflections.js'
import {cars,createCar,installEngine} from './cars.js'
import {prepareCar} from './fleet.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {cinema} from './cinema.js'
import {collisionLens} from './impactGlass.js'
import {framePacer,performanceHint,pixelRatio,recommendFPS,cityResolution,gridScale,ultraLow,detailLevel} from './framePacing.js'
import {finishLoadFrame,drawStandby} from './renderPrep.js'
import {createWorld} from './world.js'
import {createRoad,preparePaving} from './road.js'
import {createFX} from './fx.js'
import {trackLife} from './trackLife.js'
import {AudioEngine} from './audio.js'
import {loadingMusic} from './loadingMusic.js'
import {Race} from './race.js'
import {selectRivals} from './opponents.js'
import {createTraffic} from './traffic.js'
import {prepareTraffic,trafficView} from './trafficView.js'
import {$,menu,courses,mapPainter,modal,format,selectedCarLocked,settings as s,save} from './ui.js'
import {restorePlayer} from './player.js'
import {bindingLabel,drivingHelp} from './preferences.js'
import {LM} from './career.js'
import {resetDisplay,showProgress,crossLine,dolly,showResults} from './raceDisplay.js'
const params=new URLSearchParams(location.search)
const audio=new AudioEngine(),keys=new Set()
const displaySignal=signalDisplay($('message'))
const loadingScore=loadingMusic(audio,s,$('loadMusic'))
const camera=new T.PerspectiveCamera(35,innerWidth/innerHeight,.08,2600)
// cinema() owns AA for the higher presets. Keep direct rendering single-sampled.
const renderer=new T.WebGPURenderer({canvas:$('view'),antialias:false,forceWebGL:params.has('gl'),powerPreference:'high-performance'})
// Each milestone corresponds to completed work. Yield between synchronous mesh
// builds so the browser can composite the loading screen even on a slow CPU.
async function loading(percent,label){
 $('loadStatus').textContent=label
 $('loadProgress').value=percent
 $('loadPct').textContent=percent+'%'
 if(!document.hidden)await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
}
$('loadRetry').onclick=()=>location.reload()
const showError=e=>{
 loadingScore.stop()
 console.error(e)
 $('boot').hidden=false
 $('loadStatus').textContent=tr('Không tải được cảnh')+' • '+(e?.message||e)
 $('loadProgress').hidden=$('loadPct').hidden=true
 $('loadRetry').hidden=false
}
let showroom,trophies,model,world,road,fx,life,lighting,race,scene,vehicles,radar,ui,backend,reflections
let mode='loading',time=0,angle=-2.19,dragX=null,camIndex=0,remaining=3,prev=0,lastBeat=4,acc=0
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let frozen='race',snap=true
const pacer=framePacer()
let suggestedFPS=60,observeFPS=performanceHint()
const measuredFPS=new Map()
function recommendedFPS(quality,track=s.track){
 return measuredFPS.get(track*4+quality)??recommendFPS(quality,{
  width:innerWidth,height:innerHeight,dpr:devicePixelRatio,
  cores:navigator.hardwareConcurrency,memory:navigator.deviceMemory,
  software:renderer.backend.device?.adapterInfo?.isFallbackAdapter
 })
}
let online,match,stream,goAt,rivals,mobile
let drawTraffic
let display,film,inspect=false,inspectAngle=.18,light,look=0,sway=0,heave=0,bank=0,forkSlope=0
let camDistance=6.22,camHeight=2.22,inspectMix=0,lastMenuTime=0
const lens=collisionLens()
let displayInstruments
const dir=new T.Vector3(),target=new T.Vector3(),aim=new T.Vector3(),up=new T.Vector3(0,1,0)
// Adapt only the race canvas. The garage and HUD keep their own resolution.
let cityScale=cityResolution()
let renderScale=1,seconds=0,frames=0
function adaptResolution(dt,p){
 if(dt<=0||document.hidden)return
 // A camera cut, a wreck or a checkpoint jump is a transient cost. Avoid
 // reallocating all render targets on top of that spike.
 if(mode!=='race'||p.hit>.07||p.wreck||p.recovery>0){
  seconds=frames=0
  return
 }
 seconds+=dt;frames++
 if(seconds<1.15||frames<12)return
 const ms=seconds*1000/frames
 seconds=frames=0
 const cap=s.fpsLimit===-1?suggestedFPS:s.fpsLimit
 if(race.track.id===0||s.quality===ultraLow||s.quality===1&&cap>0&&cap<60){
  const next=cityScale(ms,cap,s.quality,renderScale)
  if(Math.abs(next-renderScale)>.01){renderScale=next;resize()}
  return
 }
 const hint=observeFPS(ms,cap)
 if(hint){
  measuredFPS.set(race.track.id*4+s.quality,hint)
  suggestedFPS=hint
 }
 if(s.quality!==1)return
 const next=ms>40?Math.max(.72,renderScale-.14):ms<23?Math.min(1,renderScale+.14):renderScale
 if(Math.abs(next-renderScale)>.01){renderScale=next;resize()}
}
function resize(){
 suggestedFPS=recommendedFPS(s.quality,race?.track.id)
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
 renderer.setPixelRatio(pixelRatio(s.quality,innerWidth,devicePixelRatio,innerHeight)*renderScale)
 renderer.setSize(innerWidth,innerHeight,false)
}
function dispose(group){
 const resources=new Set()
 group.traverse(o=>{
  if(o.geometry)resources.add(o.geometry)
  if(o.isInstancedMesh)resources.add(o)
  if(o.shadow)resources.add(o.shadow)
  for(const m of [].concat(o.material||[])){
   resources.add(m);for(const t of Object.values(m))if(t?.isTexture)resources.add(t)
  }
 })
 group.environment?.dispose()
 resources.forEach(o=>o.dispose?.())
}
let studioShadow,revision=0,detailEnd=0,detailAngle=.24
function setEnd(end){
 detailEnd=end;detailAngle=.24
 for(const b of document.querySelectorAll('#views button'))b.setAttribute('aria-pressed',+b.dataset.end===end)
 if(end)inspect=false
}
async function changeCar(){
 const ticket=++revision
 await prepareCar(cars[s.car])
 if(ticket!==revision)return
 inspect=false;inspectMix=0
 if(model){showroom.remove(model.root,studioShadow);dispose(model.root);dispose(studioShadow)}
 model=createCar(s.car,s.tune);showroom.add(model.root)
 if(cars[s.car].key==='senna')showSennaDisplays(model.root)
 studioShadow=shadow(showroom,model.root,cars[s.car]);studioShadow.position.y=.012
 $('inspect').hidden=s.car!==LM&&!model.openDoors&&!cars[s.car].suv&&!cars[s.car].interior
}
function drawMenu(){
 if($('awards').open){
  camera.up.copy(up)
  trophies.frame(camera,$('prizeGrid'))
  display.draw()
  return
 }
 camera.up.copy(up)
 camera.clearViewOffset()
 const wide=camera.aspect>1
 if(detailEnd&&$('tuning').hidden)setEnd(0)
 const solo=$('home').classList.contains('show-car')
 const expanded=!solo&&$('quick').hidden
 const {suv,interior}=cars[s.car],inside=suv||interior
 $('home').classList.toggle('in-cabin',!!inside&&inspect)
 // Limit the orbit to the inside of the posts. Fit narrower displays by
 // opening the lens so the camera never retreats through a workshop wall.
 const span=wide?(solo?10.5:expanded?15.8:14.05):10.25
 const framing=(suv?1.08:1)*Math.max(6.95,span/camera.aspect)
 const sx=solo||!wide?0:expanded?(innerWidth<=930?.2:.18):.146
 const sy=solo?0:wide?.014:expanded?.17:.105
 const range=Math.min(7.25,framing)
 const theta=angle+Math.sin(time*.21)*.062
 camera.fov=2*Math.atan(Math.tan(17*Math.PI/180)*framing/range)*180/Math.PI
 camera.position.set(range*Math.sin(theta),(suv?1.92:1.52)+Math.sin(time*.31)*.047,range*Math.cos(theta))
 camera.lookAt(0,suv?.88:.68,0);camera.setViewOffset(innerWidth,innerHeight,-innerWidth*sx,-innerHeight*sy,innerWidth,innerHeight)
 const dt=Math.min(.08,time-lastMenuTime);lastMenuTime=time
 inspectMix=T.MathUtils.damp(inspectMix,inspect?1:0,9.6,dt)
 const lid=model.root.getObjectByName('Inspection canopy')
 if(lid)lid.visible=!inspect
 model.openDoors?.(inspectMix)
 light.intensity=(inside?.18:1.37)*inspectMix
 if(inside)light.position.set(.06,1.49,-.12)
 else light.position.set(.32,1.84,1.5)
 $('inspect').textContent=inside?(inspect?tr('Xem ngoại thất'):tr('Xem nội thất')):model.openDoors?(inspect?tr('Đóng cửa'):tr('Mở cửa cánh bướm')):(inspect?tr('Đóng khoang V10'):tr('Mở khoang V10'))
 if(detailEnd){
  const z=detailEnd*cars[s.car].length*.5
  const distance=Math.max(2.53,(wide?6.85:4.2)/camera.aspect)
  const radius=Math.min(4.35,distance)
  camera.fov=2*Math.atan(distance*Math.tan(17*Math.PI/180)/radius)*180/Math.PI
  camera.position.set(radius*Math.sin(detailAngle),suv?1.13:.94,z+detailEnd*radius*Math.cos(detailAngle))
  camera.lookAt(0,suv?.86:.54,z)
  camera.setViewOffset(innerWidth,innerHeight,-innerWidth*sx,-innerHeight*sy,innerWidth,innerHeight)
 }else if(inside&&inspect){
  camera.fov=wide?66:83
  const [x,y,z,targetY]=cars[s.car].cabinView??(interior?[-.29,.963,-.032,.71]:[.009,1.282,.297,.993])
  camera.position.set(x,y,z)
  camera.lookAt(x+Math.sin(inspectAngle),targetY,z-Math.cos(inspectAngle))
  camera.clearViewOffset()
 }else if(!suv&&!model.openDoors&&inspectMix>.0001){
  const r=Math.max(1,1.5/camera.aspect)
  const t=inspectMix*inspectMix*(3-2*inspectMix)
  const turn=Math.atan2(Math.sin(inspectAngle-theta),Math.cos(inspectAngle-theta))
  const phi=theta+turn*t,dist=T.MathUtils.lerp(range,r*.64,t)
  camera.position.set(dist*Math.sin(phi),T.MathUtils.lerp(camera.position.y,.79+r*1.82,t)+.5*Math.sin(Math.PI*t),1.27*t+dist*Math.cos(phi))
  camera.lookAt(0,.62+.19*t,1.27*t)
 }
 display.draw()
}
function initRace(){
 seconds=frames=0
 observeFPS=performanceHint()
 cityScale=cityResolution()
 suggestedFPS=recommendedFPS(s.quality,match?.track)
 pacer.reset()
 displayInstruments=instrumentsHUD($('meter'),s.hud)
 race=new Race(courses[match?.track??s.track],{...cars[s.car],index:s.car},match?.laps??s.laps,s.difficulty,match||s.stockCar===s.car?{}:s.career.upgrades[s.car],rivals.map(i=>cars[i]))
 race.traffic=createTraffic(race.track,match?.match??match?.code??Math.random())
 if(match){
  race.multiplayer(match.players,match.me,cars)
  stream.attach(race)
 }
 resetDisplay()
 $('guide').textContent=drivingHelp(s.bindings)
 $('pos').querySelector('i').textContent='/'+race.cars.length
 const pauseButton=$('pause')
 pauseButton.querySelector('svg').toggleAttribute('hidden',!!match)
 pauseButton.querySelector('span').hidden=!match
 pauseButton.title=match?tr('Rời cuộc đua'):tr('Tạm dừng')
 pauseButton.setAttribute('aria-label',pauseButton.title)
 radar=mapPainter($('radar'),race.track)
 remaining=3;acc=0;snap=true;lastBeat=4
 lens(0,null,false)
 $('count').textContent='3';$('hud').hidden=false;$('home').hidden=true
 camIndex=0
 camera.clearViewOffset();mode='count';prev=performance.now()
}
async function start(room=null,network=null){
 if(mode!=='home')return
 if(selectedCarLocked())return ui.unlock()
 try{
  mobile?.start()
  await loadRace(room,network)
 }catch(error){
  // The lobby owns network cleanup and the ready handshake.
  if(room)throw error
  const stage=$('loadStatus').textContent
  console.error('Race load failed',s.track,stage,error)
  home()
  modal('<h3>'+tr('Không tải được cảnh')+'</h3><p id="loadDetail"></p>',[
   [tr('Thử lại'),()=>start(),'primary'],[tr('Chọn đường đua'),()=>ui.tab(2)],[tr('Về garage'),()=>{}]
  ])
  $('loadDetail').textContent=events[s.track][0]+' · '+stage+' — '+(error?.message||error)
 }
}
async function loadRace(room,network){
 match=room;stream=network
 const index=room?.track??s.track
 mode='loading';releaseInputs();$('boot').hidden=false
 const t=courses[index],q=detailLevel(s.quality),ultra=s.quality===ultraLow
 $('boot').classList.add('race-load')
 $('loadRound').textContent=tr('Chặng')+' '+String(index+1).padStart(2,'0')+'  /  '+courses.length
 $('loadName').textContent=events[index][0]
 $('loadSub').textContent=events[index][1]
 $('loadInfo').textContent=decimal((t.length/1000).toFixed(2))+' km  ·  '+lapCount(room?.laps??s.laps)+'  ·  '+tr(events[index][2])
 // Multiplayer uses the same grid order as Race.multiplayer, with the local car first.
 rivals=room?room.players.filter(p=>p.id!==room.me).map(p=>p.car):
  selectRivals(cars,s.car,s.stockCar===s.car?{}:s.career.upgrades[s.car])
 loadingScore.start()
 const paving=preparePaving(t.id,q)
 await loading(8,tr('Chuẩn bị xe')+' • '+cars[s.car].name)
 await Promise.all([prepareVerge(),prepareTraffic(),prepareCar(cars[s.car]),...rivals.map(i=>prepareCar(cars[i],true))])
 await loading(26,tr('Dựng địa hình và ánh sáng'))
 scene=new T.Scene()
 lighting=lights(scene,t.id,q,renderer.backend.isWebGPUBackend,t)
 await loading(34,tr('Dựng địa hình và ánh sáng'))
 world=createWorld(scene,t,q,ultra)
 await loading(51,tr('Dựng đường đua'))
 road=await createRoad(scene,t,q,world.inTunnel,paving,ultra)
 await loading(72,tr('Chuẩn bị đội hình xuất phát'))
 fx=createFX(scene,t,q,world.inTunnel,ultra)
 life=trackLife(scene,t)
 await loading(78,tr('Chuẩn bị đội hình xuất phát'))
 const paint=['#ff6a10','#27b7ff','#fff5e9','#df2748','#96d839','#773fc7']
 initRace()
 drawTraffic=trafficView(scene,t,q,world.inTunnel)
 if(t.id===0&&q)prepareCityPasses(scene,camera)
 const rivalWheel=q<2?compactWheels():null
 vehicles=race.cars.map(({id:i,player})=>{
  const driver=room?.players.find(p=>p.id===player)
  const index=i?rivals[i-1]:s.car,spec=cars[index]
  const tune=i?{
   color:driver?.color??spec.color??paint[i],
   spoiler:spec.spoiler??false,
   livery:spec.livery??false
  }:s.tune
  const v=createCar(index,tune,!!i,t.id,i?rivalWheel:null)
  if(t.id===0&&q)cityCar(v.root,spec,tune.color)
  // The honeycomb cells are smaller than a texel in the sun shadow map.
  // Their opaque radiator backing already casts the same shadow.
  v.root.traverse(o=>{if(o.material?.name==='Anodised graphite')o.castShadow=false})
  const group=new T.Group();group.add(v.root);scene.add(group)
  return {...v,group,shadow:shadow(scene,v.root,spec),pilot:!i?raceDriver(v.root,spec):null,
   drive:!i?cockpit(v.root,$('radar'),spec,tune.color,t.id,world.inTunnel):null}
 })
 reflections=carReflections(renderer,scene,vehicles[0].root,q,t.id)
 film=cinema(renderer,scene,camera,t.id,q)
 mode='loading'
 await loading(91,tr('Khởi tạo hiệu ứng hình ảnh'))
 audio.mute(true)
 audio.start(index,s.car,rivals)
 if(s.crackedGlass)lens.mount(vehicles[0].root.getObjectByName('Windshield'),scene,camera,renderer,index)
 // Prime both sides of the camera cut before releasing the grid.
 drawRace(0,'chase')
 await finishLoadFrame(renderer)
 if(s.quality===1||s.quality===ultraLow||t.id===0&&q===2){
  const samples=[]
  for(let i=0;i<2;i++){
   const before=performance.now()
   drawRace(0,'benchmark')
   await finishLoadFrame(renderer,false)
   samples.push(performance.now()-before)
  }
  renderScale=gridScale(s.quality,s.fpsLimit===-1?suggestedFPS:s.fpsLimit,samples)
  if(renderScale!==1)resize()
 }
 await loading(97,tr('Khởi tạo hiệu ứng hình ảnh'))
 // Prime the city materials used beyond the bridge before releasing the grid.
 if(t.id===0){
  drawRace(0,'gridEnd')
  await finishLoadFrame(renderer)
 }
 drawRace(0,'grid')
 await finishLoadFrame(renderer)
 await loading(100,tr('Sẵn sàng xuất phát'))
 $('boot').hidden=true;prev=performance.now()
 mode='count'
 mobile?.ready()
 if(room)mode='grid'
 else{loadingScore.stop();audio.mute(s.muted)}
}
function home(){
 mobile?.stop()
 lens.unmount()
 loadingScore.stop()
 drawTraffic=null
 match=stream=goAt=null
 $('boot').hidden=true
 audio.stop();releaseInputs();mode='home'
 $('hud').hidden=true;$('home').hidden=false;$('overlay').hidden=true
 if(scene){reflections?.dispose();reflections=null;film?.dispose();film=null;road?.dispose();dispose(scene);scene=world=road=fx=life=vehicles=lighting=race=radar=null}
 seconds=frames=0
 suggestedFPS=recommendedFPS(s.quality)
 if(renderScale!==1){renderScale=1;resize()}
 ui.tab(0);drawMenu()
}
function restart(){
 releaseInputs()
 audio.stop();audio.start(s.track,s.car,rivals)
 audio.mute(s.muted)
 // The effect pool clears when its race clock rolls back.
 initRace()
 mobile?.ready()
}
function resume(){
 pacer.reset()
 mode=frozen;prev=performance.now();releaseInputs();audio.pause(false);audio.mute(s.muted);$('overlay').hidden=true
}
function pause(){
 if(match){releaseInputs();online.confirmExit();return}
 if(mode==='paused')return resume()
 if(!['race','count','coast'].includes(mode))return
 audio.pause(true)
 frozen=mode;mode='paused';releaseInputs();audio.mute(true)
 modal('<h3>'+tr('Tạm dừng')+'</h3><p>'+events[s.track][0]+' · '+format(race.time)+'</p><p>'+(mobile?tr(touchHelp):drivingHelp(s.bindings))+'</p>',[[tr('Tiếp tục'),resume,'primary'],[tr('Đua lại'),restart],[tr('Về garage'),home]])
 ui.attachMixer()
}
function finish(){
 mode='done';audio.stop();releaseInputs()
 showResults(race,[[tr('Chặng tiếp theo'),()=>{s.track=(race.track.id+1)%courses.length;home();start()},'primary'],[tr('Nâng cấp'),()=>{home();ui.shop()}],[tr('Đua lại'),restart],[tr('Về garage'),home]])
}
function updateHUD(p){
 const counting=mode==='count'||mode==='loading'||mode==='grid'
 $('rank').textContent=p.rank;$('lap').textContent=tr('VÒNG')+' '+p.lap+' / '+race.laps+'　•　'+events[race.track.id][0]
 displayInstruments(p,race.specs[0],counting)
 $('timer').textContent=format(match&&goAt?Math.max(0,(performance.now()-goAt)/1000):race.time)
 $('guide').hidden=race.time>6
 $('count').textContent=counting?Math.ceil(remaining):race.time<.75?'GO!':''
 if(match)online.standings(race)
 const kills=match?0:showProgress(race,p)
 displaySignal(raceSignal(race,mode,kills,mobile?s:null,counting?bindingLabel(s.bindings.gas):undefined))
}
function drawRace(dt,preview){
 const t=race.track,p=race.cars[0],here=t.sample(p.distance,p.offset)
 const pose=flightPose(p)
 const reveal=(mode==='count'||preview==='grid'||preview==='gridEnd')&&remaining>1.55&&camIndex===0&&!reducedMotion.matches
 const launch=!reveal&&preview!=='chase'&&race.time<5&&mode!=='coast'&&!p.wreck
 for(const c of race.cars){
  const v=vehicles[c.id],o=v.group,sh=v.shadow
  // The chase camera sits at most 11 m behind the driver. Keep nearby
  // shadows, and restore the full field for reverse shots and overtakes.
  if(launch&&c.distance<p.distance-18){o.visible=sh.visible=false;continue}
  const a=c.id?t.sample(c.distance,c.offset):here
  o.visible=sh.visible=!c.retired&&a.pos.distanceToSquared(here.pos)<300**2
  if(!o.visible)continue
  const heading=Math.atan2(-a.forward.x,-a.forward.z),grade=Math.asin(a.forward.y)
  const visual=c.id?c:pose
  o.position.copy(a.pos);o.position.y+=visual.height+.022
  // Drift around the road normal. Otherwise yaw on a steep incline lifts
  // one side of the chassis and slices its tyre shadows through the road.
  o.rotation.set(grade,heading,0,'YXZ')
  o.rotateY(c.spin-c.yaw)
  sh.quaternion.copy(o.quaternion)
  sh.rotateX(-Math.PI/2+(c.ramp?c.pitch:0))
  o.rotateX(c.pitch)
  o.rotateZ(visual.roll+c.wreckRoll)
  // Rotate around the center of mass during a roll, keeping wheels on the road at rest.
  v.root.position.y=-.52
  o.position.y+=.52
  v.update(dt,{...c,time,wheelRate:c.id?1:1-.8*pose.slow,night:t.id===0||t.id===2,tunnel:world.inTunnel(c.distance)})
  sh.position.copy(a.pos);sh.position.y+=.025+(c.ramp?c.height:0)
  const lift=c.ramp?0:Math.max(0,c.height)
  sh.material.opacity=(1-.4*Math.abs(Math.sin(visual.roll+c.wreckRoll)))/(1+lift*1.8)
  sh.scale.set(1+Math.min(.52,lift*.13),1+Math.min(.22,lift*.08),1)
 }
 const ahead=t.sample(p.distance+Math.max(7,p.speed*.19),p.offset)
 dir.copy(here.forward).lerp(ahead.forward,.22).normalize()
 const follow=(a,b,speed)=>snap?b:T.MathUtils.damp(a,b,speed,dt)
 const f=p.fork,d=p.distance%t.length
 forkSlope=follow(forkSlope,f?(f.offset(d+6)-f.offset(d-6))/12:0,10)
 dir.addScaledVector(here.right,forkSlope*.78).normalize()
 sway=follow(sway,-p.steer*.32-p.yaw*1.25,6)
 heave=follow(heave,pose.height*.71-p.landing*.32,13)
 bank=follow(bank,p.steer*.023+T.MathUtils.clamp((p.loadX||0)*.012,-.034,.034),5)
 look=follow(look,p.steer*.43+ahead.forward.dot(here.right)*2.25,9)
 if(p.recovery>1.64)snap=true
 const chase=camIndex===3?0:camIndex
 const driving=camIndex===3&&!p.wreck&&mode!=='coast'
 const heightDelta=Math.max(0,cars[s.car].roof-1.36)
 camDistance=follow(camDistance,p.wreck?9.55:[6.22,8.9,5.36][chase]+heightDelta*1.45+(p.nitro?[1.08,.64,1.18][chase]:0),p.wreck?5:9)
 camHeight=follow(camHeight,p.wreck?3.85:[2.22,3.55,1.61][chase]+heightDelta*1.9,p.wreck?5:9)
 target.copy(here.pos).addScaledVector(dir,-camDistance).addScaledVector(here.right,sway+pose.slow*1.48)
 // Check the cross section at the camera, not just at the rear axle.
 // On tight bends an outside chevron can otherwise pass through the lens.
 if(!driving&&!p.wreck&&!p.jump&&Math.abs(p.offset)>(f?.width??t.width)*.5-4){
  const back=d-camDistance,axis=t.sample(back,f?f.offset(back):0)
  const lateral=(target.x-axis.pos.x)*axis.right.x+(target.z-axis.pos.z)*axis.right.z
  const safe=(f?.width??t.width)*.5-1.63
  target.addScaledVector(axis.right,T.MathUtils.clamp(lateral,-safe,safe)-lateral)
 }
 target.y+=camHeight+heave
 const shake=(p.hit*.085+(p.nitro?.018:0))*Math.sin(time*103)
 target.y+=shake
 camera.position.copy(target)
 aim.copy(here.pos).addScaledVector(dir,11).addScaledVector(here.right,look)
 // Let the road rise into view on climbs. Look beyond a crest without
 // pitching the chase camera through the full slope of the chassis.
 const gradeLook=t.grade(d+Math.min(42,10+p.speed*.39))
 aim.y+=.84+pose.height*.9-5.4*here.forward.y+2.6*(gradeLook-here.forward.y)
 if(p.wreck)aim.addScaledVector(dir,-9*T.MathUtils.smoothstep(p.wreck.age,0,.58))
 camera.up.copy(up).addScaledVector(here.right,bank);camera.lookAt(aim)
 $('hud').classList.toggle('in-cabin',driving)
 radar(race.cars)
 vehicles[0].pilot(p,driving)
 vehicles[0].drive(camera,p,driving,time,shake,dt)
 drawTraffic(race.traffic,p)
 const fov=mode==='coast'?dolly(race,camera,aim,here,p):driving?69+Math.min(6,p.speed*.07):[55,56,60][chase]+p.speed*.105+(p.nitro?6:0)-pose.slow*7
 // Frame the driver on the grid and cut back in time to judge the launch.
 // Keep the race clock, chosen camera and online grid timing untouched.
 $('hud').classList.toggle('grid-shot',reveal)
 if(t.id===9&&(reveal||preview==='gorge')){
  // Establish the river below the pass during the existing grid cut.
  const u=preview==='gorge'?.47:T.MathUtils.clamp((3-remaining)/1.45,0,1)
  camera.position.set(74+16*u,85-13*u,96-24*u)
  camera.up.copy(up)
  camera.lookAt(96,1,-113)
  camera.fov=camera.aspect<1?72:54
 }else if(reveal){
  const car=vehicles[0].root,roof=cars[s.car].roof
  const u=preview==='gridEnd'?1:T.MathUtils.clamp((3-remaining)/1.45,0,1)
  car.localToWorld(camera.position.set(-.61-.41*u,roof-.06,-2.23-.52*u))
  car.localToWorld(aim.set(-.24,roof-.34,-.12))
  camera.lookAt(aim)
  camera.fov=camera.aspect<1?52:32
 }else camera.fov=snap?fov:T.MathUtils.damp(camera.fov,fov,6,dt)
 snap=reveal
 camera.updateProjectionMatrix()
 const tunnel=world.inTunnel(p.distance)
 lighting(time,camera,here,p,tunnel,vehicles,race.cars,mode==='count',road.pools)
 world.update(dt,time,p.distance,camera,race.time);road.update(dt,time,p.distance);fx.update(dt,time,race,camera,vehicles,pose.slow)
 life(dt,race)
 const cracks=lens(dt,p,s.crackedGlass,driving,tunnel,!!preview)
 if(!scene.matrixWorldAutoUpdate)scene.updateMatrixWorld()
 reflections?.update(vehicles[0].group.position,p.speed,tunnel,dt)
 if(!preview)audio.update(dt,race,tunnel)
 updateHUD(p)
 const jets=driving?null:vehicles[0].outlets
 if(preview==='gridEnd')primeCity(world.group,road.group,()=>film.draw(p,tunnel,here.pos.y,jets,time,pose.slow))
 else if(preview==='chase')drawStandby(scene,()=>film.draw(p,tunnel,here.pos.y,jets,time,pose.slow))
 else film.draw(p,tunnel,here.pos.y,jets,time,pose.slow,cracks,mode==='coast'?null:here)
}
const held=action=>s.bindings[action].some(code=>keys.has(code))
function frame(now){
 const dt=Math.max(0,Math.min(.1,(now-prev)/1000));prev=now
 if(mode==='loading'||mode==='grid'||mode==='paused'||mode==='done')return
 time+=dt
 const visualDt=pacer.sample(now,dt,s.fpsLimit===-1?suggestedFPS:s.fpsLimit)
 if(mode==='home'){if(visualDt!==null)drawMenu();return}
 if(mode==='count'){
  race.rev(dt,held('gas')||(mobile?.rev()??false))
  remaining=match?(goAt-performance.now())/1000:remaining-dt
  const beat=Math.max(0,Math.ceil(remaining))
  if(beat<lastBeat){audio.beep(beat);lastBeat=beat}
  if(remaining<=0)mode='race'
 }
 if(mode==='race'){
  stream?.tick(dt)
  const cmd={gas:held('gas'),brake:held('brake'),steer:+held('right')-held('left'),drift:held('drift'),nitro:held('nitro')}
  if(mobile&&!document.hidden&&!$('online').open){
   const touch=mobile.sample(dt,race.cars[0])
   cmd.steer||=touch.steer
   cmd.gas||=touch.gas
   cmd.brake||=touch.brake
   cmd.drift||=touch.drift
   cmd.nitro||=touch.nitro
  }
  acc+=dt
  // Anchor traffic to the shared start even when a slow frame caps dt.
  if(match)race.trafficOffset=Math.max(0,(performance.now()-goAt)/1000-acc-race.time)
  while(acc>=1/120){race.step(1/120,cmd);acc-=1/120}
  if(race.finished){
   if(match){
    mode='done';releaseInputs()
    audio.finish(race.cars[0].rank,true)
    online.finish();return
   }
   mode='coast';releaseInputs()
   crossLine(race);audio.finish(race.cars[0].rank)
  }
 }else if(mode==='coast')race.coast(dt)
 if(visualDt===null)return
 adaptResolution(visualDt,race.cars[0])
 drawRace(visualDt)
 if(mode==='coast'&&race.coastTime>=3.5)finish()
}
function releaseInputs(){
 keys.clear()
 mobile?.clear()
}
function cycleView(){
 if(mode!=='race'&&mode!=='count')return
 camIndex=[3,2,0,1][camIndex]
 snap=true
}
function recoverCar(){
 if(mode!=='race'||race.cars[0].wreck)return
 race.respawn()
 snap=true
 mobile?.clear()
}
function bind(){
 mobile=mobileControls(s,{save,camera:cycleView,recover:recoverCar,playing:()=>mode==='race'||mode==='count'})
 addEventListener('resize',()=>{
  measuredFPS.clear()
  observeFPS=performanceHint()
  cityScale=cityResolution()
  seconds=frames=0
  resize()
 })
 $('view').onpointerdown=e=>{if(mode==='home'){dragX=e.clientX;e.target.setPointerCapture(e.pointerId)}}
 $('view').onpointermove=e=>{if(dragX!==null){const delta=(e.clientX-dragX)*.008;if(detailEnd)detailAngle=T.MathUtils.clamp(detailAngle-delta*detailEnd,-1,1);else if(inspect&&!model.openDoors)inspectAngle=(cars[s.car].suv||cars[s.car].interior)?T.MathUtils.clamp(inspectAngle+delta,-1,1):inspectAngle-delta;else angle-=delta;dragX=e.clientX}}
 $('views').onclick=e=>{
  const button=e.target.closest('button')
  if(button){setEnd(+button.dataset.end);drawMenu()}
 }
 $('home').addEventListener('click',e=>{
  if(inspect&&(cars[s.car].suv||cars[s.car].interior)&&e.target.closest('nav,#wallet,#carselect')){inspect=false;drawMenu()}
 },true)
 $('inspect').onclick=()=>{setEnd(0);inspect=!inspect;inspectAngle=(cars[s.car].suv||cars[s.car].interior)?-.045:.18;drawMenu()}
 $('view').onlostpointercapture=()=>dragX=null
 online=setupOnline({load:start,home,refreshPlayer:ui.refreshPlayer,begin(at){
  loadingScore.stop()
  goAt=at;mode='count';prev=performance.now();audio.mute(s.muted)
 }})
 $('go').onclick=()=>start();$('pause').onclick=pause
 addEventListener('keydown',e=>{
  if($('online').open||$('collection').open||$('awards').open)return
  if(e.code==='Escape'){
   e.preventDefault()
   if(mode!=='home')pause()
   else if(!$('overlay').hidden){
    if($('cancelSettings'))$('cancelSettings').click()
    else{loadingScore.stop();$('overlay').hidden=true}
   }
   else ui.focusCar(false)
   return
  }
  if(!$('overlay').hidden){
   if(e.code==='Enter'&&e.repeat)e.preventDefault()
   if(mode==='paused'&&s.bindings.mute.includes(e.code)&&!e.repeat){e.preventDefault();$('sound')?.click()}
   return
  }
  if(mode==='home'){
   if($('home').classList.contains('show-car'))return
   if(e.code==='KeyG'&&!e.repeat){ui.pickCar();return}
   if(e.code==='Enter'&&e.target.closest('button:not(#go)'))return
   if(e.code==='Enter'){e.preventDefault();if(!e.repeat)start()}
   if(e.code==='ArrowLeft'||e.code==='ArrowRight')ui.next(e.code==='ArrowLeft'?-1:1)
   return
  }
  if(mode==='loading'){keys.add(e.code);return}
  if(['race','count','coast'].includes(mode)&&!e.repeat&&s.bindings.mute.includes(e.code))ui.toggleMute()
  if(mode!=='race'&&mode!=='count')return
  if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault()
  if(!e.repeat&&s.bindings.camera.includes(e.code))cycleView()
  if(!e.repeat&&s.bindings.recover.includes(e.code))recoverCar()
  keys.add(e.code)
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',()=>{releaseInputs();if(!match&&['race','count','coast'].includes(mode))pause()})
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&!match&&['race','count','coast'].includes(mode))pause()
 })
}
async function init(){
 loadingScore.start()
 const restored=restorePlayer(s)
 // Canvas textures capture glyphs once. Load the variable face before drawing.
 const typeReady=document.fonts.load('600 16px "Fz Montserrat"').catch(console.warn)
 await loading(6,tr('Khởi tạo đồ họa'))
 await renderer.init()
 backend=renderer.backend.isWebGPUBackend?'WebGPU':'WebGL 2'
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
 await loading(27,tr('Tải mô hình và vật liệu'))
 installEngine((await new GLTFLoader().loadAsync('/vesper.glb')).scene)
 await loading(52,tr('Chuẩn bị garage'))
 await Promise.all([restored,typeReady,document.fonts.ready])
 resize();showroom=studio(detailLevel(s.quality))
 await loading(66,tr('Chuẩn bị garage'))
 trophies=trophyCase(showroom,s.career)
 trophies.refresh(s.career)
 $('home').addEventListener('careerchange',()=>trophies.refresh(s.career))
 await changeCar()
 light=new T.PointLight(0xffefdd,0,3);light.position.set(.32,1.84,1.5);showroom.add(light)
 display=cinema(renderer,showroom,camera,-1,detailLevel(s.quality))
 ui=menu(changeCar,()=>{resize();showroom.children.find(o=>o.isDirectionalLight).castShadow=s.quality>0;display.dispose();display=cinema(renderer,showroom,camera,-1,detailLevel(s.quality))},audio,backend,loadingScore,recommendedFPS);bind()
 await loading(83,tr('Hoàn thiện ánh sáng và phản xạ'))
 drawMenu()
 await finishLoadFrame(renderer)
 // Resolve the first normal post-processing frame once the garage
 // environment and its reflection targets are resident.
 drawMenu()
 await finishLoadFrame(renderer)
 await loading(100,tr('Sẵn sàng'))
 loadingScore.stop()
 mode='home';$('boot').hidden=true
 if(params.has('qa')&&(import.meta.env.DEV||!import.meta.env.VITE_APEX_API_URL))window.qa={get mode(){return mode},get glass(){return lens.panes()},get race(){return race},get model(){return model},get stats(){return {...renderer.info.render,backend,renderScale}},get canopy(){return model.root.getObjectByName('Inspection canopy')?.visible},get tunnel(){return world?.inTunnel},start,home,drawRace,settings:s,frame}
 renderer.setAnimationLoop(frame)
 await online.joinInvitation(params.get('room'))
}
init().catch(showError)
