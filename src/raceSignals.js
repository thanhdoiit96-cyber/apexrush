import {tr,decimal} from './i18n.js'
import {approaching,gapTo} from './traffic.js'
import {shiftCue} from './vehicleDynamics.js'

const seconds=n=>decimal(Math.max(0,n).toFixed(1))+' s'
const warningTime=1.65

// Choose a single banner before touching the DOM. An imminent collision
// outranks points, routing and gear prompts, even across the lap seam.
export function raceSignal(race,mode,kills=0,mobile=null,gasKeys){
 const p=race.cars[0],t=race.track
 if(p.finished)return null
 if(p.wreck){
  const left=p.wreck.duration-p.wreck.age
  return {kind:'wreck',title:tr(!race.online&&p.speed>1?'MẤT KIỂM SOÁT':'HỒI SINH'),value:seconds(left),fill:left/p.wreck.duration}
 }
 if(!p.branch&&!p.jump&&!p.recovery&&race.time>0){
  let nearest=Infinity,eta
  for(const other of race.traffic){
   if(p.contact===other)continue
   const lane=approaching(t,p,other,warningTime)
   if(lane===null||Math.abs(lane-p.offset)>=2.5)continue
   const gap=gapTo(p,other,t.length)
   if(gap<nearest){nearest=gap;eta=gap/(p.speed+other.speed)}
  }
  if(nearest<Infinity)return {kind:'hazard',title:tr('XE NGƯỢC CHIỀU'),value:Math.ceil(nearest)+' m',fill:1-eta/warningTime,urgent:eta<.65}
 }
 if(p.recovery>1.1)return {kind:'recover',title:tr('ĐÃ HỒI SINH')}
 if(kills)return {kind:'kill',title:tr('PHÁ XE'),value:'× '+kills}
 if(p.jump)return {kind:'air',title:p.rotation?'BARREL ROLL':'AIR TIME',value:seconds(p.airTime)}
 if(p.drift)return {kind:'drift',title:'DRIFT',value:seconds(p.driftTime),boost:p.nitro}
 if(p.branch){
  if(p.fork?.type!=='charge')return {kind:'cut',title:tr('ĐƯỜNG TẮT')}
  return {kind:'charge',title:tr(p.speed<=3?'TĂNG GA ĐỂ NẠP':p.boost>=.999?'NITRO ĐẦY':'NẠP NITRO'),fill:p.boost}
 }
 const d=p.distance%t.length
 if(mode==='race'){
  const f=t.forks.find(f=>f.start-d<90&&d<f.entry)
  if(f)return {kind:'route',title:tr(f.type==='charge'?'NẠP NITRO':'LỐI TẮT'),side:f.side}
  const ramp=t.ramps.find(r=>r.start-d<70&&d<r.start)
  if(ramp)return {kind:'route',title:tr('DỐC NHẢY'),side:Math.sign(ramp.offset)}
 }
 if(mobile?.autoGas&&mode==='count')return {kind:'shift',title:tr('GA TỰ ĐỘNG')}
 const cue=!mobile?.autoGas&&shiftCue(p,race.specs[0],mode==='count',!!mobile,gasKeys)
 if(cue&&(mode==='count'||mode==='race'))return {kind:'shift',title:cue,boost:p.nitro}
 if(p.nitro)return {kind:'nitro',title:'NITRO',value:Math.ceil(p.boost*100)+'%',fill:p.boost}
 if(p.draft)return {kind:'draft',title:tr('NÚP GIÓ')}
 return null
}

const bolt='M14 2 4 14h7l-1 8 10-13h-7z'
const icons={
 hazard:'M10.7 4a1.5 1.5 0 0 1 2.6 0l9 15a1.5 1.5 0 0 1-1.3 2H3a1.5 1.5 0 0 1-1.3-2z M12 9v5m0 3v.3',
 drift:'M4 6 16 3l4 7-13 4z M7 14c-6 5 8 3 1 8m8-10c-6 5 9 4 3 9 M5 9l-2 .6m16-4 2-.5',
 nitro:bolt,charge:bolt,
 air:'M2 18h20L3 12m6-4 6-5 6 5m-6-5v9',
 route:'m5 5 7 7-7 7m8-14 7 7-7 7',
 cut:'M12 21V8m-6 4 6-7 6 7M3 20v-6m18 6v-6',
 draft:'M2 6h15l-4-4m4 4-4 4M5 13h17l-4-4m4 4-4 4M2 20h11',
 shift:'M3 18a10 10 0 1 1 18 0M8 18h8m-4-3 5-7M5 11l2 1m1-5 1 2m3-3v2',
 kill:'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0M10 12h4',
 wreck:'M13 2 9 8 3 6l3 7-4 4 8 1 3 4 2-6 7-2-5-4 2-6-6 3z',
 recover:'M4 4v6h6M4 10a8 8 0 1 1 1 7M9 13l2 2 5-5'
}

export function signalDisplay(root){
 root.innerHTML='<div class="signalBand"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg>'+
  '<span></span><b></b><i>NITRO</i><em></em></div>'
 const band=root.firstElementChild
 const [icon,title,value,boost,meter]=band.children
 const motion=matchMedia('(prefers-reduced-motion: no-preference)')
 let current='',entry
 return signal=>{
  if(!signal){
   if(current){root.hidden=true;current=''}
   return
  }
  const {kind,side,fill}=signal
  if(current!==kind){
   current=kind
   root.hidden=false
   root.dataset.kind=kind
   icon.firstElementChild.setAttribute('d',icons[kind])
   entry?.cancel()
   if(motion.matches)entry=band.animate([
    {opacity:.45,transform:'translateY(-.28em) scale(.91)'},{opacity:1,transform:'none'}
   ],{duration:145,easing:'cubic-bezier(.16,.9,.3,1)'})
  }
  root.classList.toggle('urgent',!!signal.urgent)
  band.classList.toggle('left',side<0)
  if(title.textContent!==signal.title)title.textContent=signal.title
  if(value.textContent!==(signal.value??''))value.textContent=signal.value??''
  const hideBoost=!signal.boost,hideMeter=fill==null
  if(boost.hidden!==hideBoost)boost.hidden=hideBoost
  if(meter.hidden!==hideMeter)meter.hidden=hideMeter
  if(fill!=null)meter.style.transform='scaleX('+Math.max(0,Math.min(1,fill)).toFixed(2)+')'
 }
}
