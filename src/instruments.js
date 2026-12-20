import {tr} from './i18n.js'
import {launchWindow,shiftStart} from './vehicleDynamics.js'

const polar=(r,degrees)=>{
 const a=degrees*Math.PI/180
 return [r*Math.sin(a),-r*Math.cos(a)]
}
const arc=(r,a,b)=>'M'+polar(r,a)+' A'+r+' '+r+' 0 '+(b-a>180?1:0)+' 1 '+polar(r,b)

// Use dial-local coordinates. Only the two pointers, four arcs and readouts
// change during a frame, even when the canvas resolution adapts.
function dial(id,r,count,step,accent,content,aux,label){
 const rpm=id==='rpm',start=-131,sweep=262
 let scale=''
 for(let i=0;i<=count*5;i++){
  const angle=start+sweep*i/(count*5),major=i%5===0
  const color=rpm&&i>=35?'#ff5449':major?'#f6faff':'#97a6b6'
  scale+='<path d="M'+polar(r-9,angle)+' L'+polar(r-(major?20:14),angle)+'" stroke="'+color+'" stroke-width="'+(major?2.8:1.2)+'"/>'
  if(major){
   const [x,y]=polar(r-(rpm?31:34),angle)
   scale+='<text x="'+x+'" y="'+(y+4)+'" fill="'+color+'" font-size="'+(rpm?12:13)+'">'+i/5*step+'</text>'
  }
 }
 const gauge=arc(r-5,start,-start),bottom=arc(r-10,143,217)
 return `<circle r="${r}" fill="url(#face)" stroke="#adbdc9" stroke-opacity=".66" stroke-width="1.4"/>
  <circle r="${r-2}" fill="none" stroke="#040810" stroke-width="3"/>
  <g fill="none" stroke-linecap="butt">
   <path d="${gauge}" stroke="#637484" stroke-width="4"/>
   ${rpm?'<path d="'+arc(r-5,start+sweep*7/9,131)+'" stroke="#b12626" stroke-width="5"/>':''}
   <path id="${id}Arc" d="${gauge}" pathLength="1" stroke="${accent}" stroke-width="4"/>
   <path d="${bottom}" stroke="#454e57" stroke-width="6"/>
   <path id="${aux}" d="${bottom}" pathLength="1" stroke="${rpm?'#58f3cc':'#65c7ff'}" stroke-width="6"/>
   ${rpm?'<path id="zone" stroke="#4affa9" stroke-width="5"/>':''}
  </g>
  <path id="${aux}Pointer" d="M-4 ${r-19} L0 ${r-5} L4 ${r-19}Z" fill="#fff" stroke="#080f18" stroke-width="1.2"/>
  ${scale}
  <g id="${id}Needle">
   <path d="M0 ${2-r} L4.5 ${16-r} L0 ${24-r} L-4.5 ${16-r}Z" fill="${accent}" stroke="#0e1118" stroke-width=".85"/>
   <path d="M0 ${6-r} v11" stroke="white" stroke-width="1.35"/>
  </g>
  ${content}
  <text id="${aux}Label" y="${r-27}" font-size="11" fill="${rpm?'#58f3cc':'#60efff'}" letter-spacing=".8">${label}</text>`
}

function twinDials(){
 return `<svg viewBox="0 0 380 224" role="img" aria-label="${gaugeLabel()}">
  <defs><radialGradient id="face" cx=".46" cy=".35" r=".75">
   <stop stop-color="#223342" stop-opacity=".87"/><stop offset=".72" stop-color="#080f18" stop-opacity=".96"/><stop offset="1" stop-color="#192632"/>
  </radialGradient></defs>
  <g text-anchor="middle" fill="white" font-family="Fz Montserrat, sans-serif" font-weight="bold">
   <g transform="translate(81 139)">${dial('rpm',79,9,1,'#ff5438',
    '<text y="-23" font-size="9" fill="#c8d3df">RPM × 1000</text><text id="gear" y="17" font-size="49" font-style="italic">1</text><text id="gearMode" y="32" font-size="11" letter-spacing="1">AUTO</text>',
    'throttle',tr('GA'))}</g>
   <g transform="translate(269 111)">${dial('velocity',108,8,50,'#58f3cc',
    '<text id="speed" x="-4" y="17" font-size="51" font-style="italic" letter-spacing="-1">0</text><text y="39" font-size="13" letter-spacing="2" fill="#d0dbe4">KM/H</text>',
    'fuel','ϟ NITRO')}</g>
  </g></svg>`
}

// Both alternatives share the same shift, launch and pedal data as the twin
// dials. The compact face uses radial RPM, the digital dash uses a shift strip.
export const hudStyles=['classic','compact','digital']
export const hudStyle=value=>hudStyles.includes(value)?value:'classic'
const gaugeLabel=()=>tr('Tốc độ, vòng tua, số, ga và nitro')
const mint='#58f3cc',blue='#65c7ff'
function raceDash(compact){
 const scale=compact?arc(105,-134,134):'M24 40 H336'
 const face=compact?
  '<circle r="117" fill="#081422" fill-opacity=".94" stroke="#899db3" stroke-width="1.25"/>':
  '<rect x="2" y="2" width="356" height="187" rx="16" fill="#081422" fill-opacity=".94" stroke="#778da8"/>'
 let ticks=''
 for(let i=0;i<=45;i++){
  const big=i%5===0,a=-134+268*i/45
  const color=i>=35?'#ff6c58':big?'white':'#8da6bd'
  if(compact){
   ticks+='<path stroke="'+color+'" stroke-width="'+(big?2.3:1)+'" d="M'+polar(97,a)+' L'+polar(big?87:92,a)+'"/>'
   if(big){
    const [x,y]=polar(76,a)
    ticks+='<text x="'+x+'" y="'+(y+4)+'" font-size="12" fill="'+color+'">'+i/5+'</text>'
   }
  }else if(big)ticks+='<text x="'+(24+i/45*312)+'" y="24" font-size="13" fill="'+color+'">'+i/5+'</text>'
 }
 const track=(id,d,color,width)=>'<path fill="none" d="'+d+'" stroke="#304154" stroke-width="'+width+'"/>'+
  '<path fill="none" id="'+id+'" d="'+d+'" pathLength="1" stroke="'+color+'" stroke-width="'+width+'"/>'
 const aux=(id,x,w,label,color)=>'<g transform="translate('+x+' 0)">'+
  '<text id="'+id+'Label" x="'+w/2+'" y="0" font-size="13" fill="'+color+'">'+label+'</text>'+
  track(id,'M0 11 h'+w,color,6)+'</g>'
 let separators=''
 if(!compact)for(let i=1;i<36;i++)separators+='<path stroke="#081422" stroke-width="2" d="M'+(24+312*i/36)+' 32v16"/>'
 return `<svg viewBox="${compact?'0 0 244 278':'0 0 360 192'}" role="img" aria-label="${gaugeLabel()}">
 <g transform="${compact?'translate(122 120)':'translate(0 0)'}" text-anchor="middle" font-family="Fz Montserrat,sans-serif" font-weight="700" fill="white">
  ${face}${ticks}
  ${track('rpmArc',scale,mint,compact?7:14)}
  ${separators}
  <path id="zone" fill="none" stroke="#ffcc58" stroke-width="4"/>
  <text x="${compact?0:277}" y="${compact?-48:68}" font-size="12" letter-spacing="1" fill="#b3c6db">RPM × 1000</text>
  <text id="speed" x="${compact?-4:98}" y="${compact?15:124}" font-size="${compact?59:76}" font-style="italic">0</text>
  <text x="${compact?0:215}" y="${compact?32:123}" font-size="14" letter-spacing="1" fill="#b3c6db">KM/H</text>
  <g transform="translate(${compact?'0 63':'280 101'})">
   <rect x="-30" y="-24" width="60" height="48" rx="9" fill="#182e40" stroke="#426372"/>
   <text id="gear" y="14" font-size="41" font-style="italic">1</text>
   <text id="gearMode" y="39" font-size="12" letter-spacing="1" fill="${mint}">AUTO</text>
  </g>
  <g transform="translate(0 ${compact?135:157})">
   ${compact?'<rect x="-113" y="-17" width="226" height="37" rx="9" fill="#071323" fill-opacity=".94"/>':''}
   ${aux('throttle',compact?-100:24,compact?90:144,tr('GA'),mint)}
   ${aux('fuel',compact?10:192,compact?90:144,'ϟ NITRO',blue)}
  </g>
 </g></svg>`
}
export function instrumentsHUD(container,style='classic',preview=false){
 style=hudStyle(style)
 const classic=style==='classic',compact=style==='compact'
 container.dataset.hud=style
 const prefix=preview?'preview-'+style+'-':''
 const svg=classic?twinDials():raceDash(compact)
 container.innerHTML=svg.replaceAll('id="','id="'+prefix).replaceAll('url(#','url(#'+prefix)
 const el=id=>container.querySelector('#'+prefix+id)
 const speed=el('speed'),gear=el('gear'),throttle=el('throttleLabel'),mode=el('gearMode'),zone=el('zone')
 function indicator(id,aux=false){
  const path=el(aux?id:id+'Arc'),needle=el(id+(aux?'Pointer':'Needle'))
  if(!path)return
  return value=>{
   const t=Math.max(0,Math.min(1,value))
   path.setAttribute('stroke-dasharray',t+' 1')
   if(needle)needle.setAttribute('transform','rotate('+(aux?-37+74*t:-131+t*262)+')')
  }
 }
 const velocity=indicator('velocity'),rpm=indicator('rpm'),fuel=indicator('fuel',true),gas=indicator('throttle',true)
 const rpmBar=el('rpmArc')
 const band=(a,b)=>classic?arc(74,-131+262*a,-131+262*b):compact?arc(112,-134+268*a,-134+268*b):
  'M'+(24+a*312)+' 53 H'+(24+b*312)
 const launch=band(...launchWindow.map(n=>(900+n*3430)/9000))
 const electricLaunch=classic?arc(69,...launchWindow.map(n=>143+74*n)):
  'M'+((compact?-100:24)+(compact?90:144)*launchWindow[0])+' '+(compact?152:175)+' h'+(compact?90:144)*(launchWindow[1]-launchWindow[0])
 const upshift=band(shiftStart*.9,.96*.9)
 return (car,spec,countdown)=>{
  const target=countdown?(spec.electric?electricLaunch:launch):
   !spec.electric&&!car.jump&&!car.wreck&&car.gear<spec.gears.length-1?upshift:''
  if(zone.getAttribute('d')!==target)zone.setAttribute('d',target)
  const kph=car.speed*3.6
  speed.textContent=Math.round(kph)
  gear.textContent=car.wreck?'N':spec.electric?'D':car.gear
  mode.textContent=car.wreck?'':spec.electric?'EV':car.shift>0?(car.shiftDirection>0?'▲ UP':'▼ DOWN'):'AUTO'
  gear.classList.toggle('shift',car.shift>.25)
  velocity?.(kph/400)
  rpm(car.rpm/9000)
  if(!classic)rpmBar.setAttribute('stroke',!spec.electric&&car.rpm>=7000?'#ff614d':mint)
  gas(car.throttle)
  throttle.textContent=tr('GA')+' '+Math.round(car.throttle*100)+'%'
  fuel(car.boost)
 }
}
