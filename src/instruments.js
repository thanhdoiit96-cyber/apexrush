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
   <path id="${aux}" d="${bottom}" pathLength="1" stroke="${rpm?'#ddff31':'#58ecff'}" stroke-width="6"/>
  </g>
  <path id="${aux}Pointer" d="M-4 ${r-19} L0 ${r-5} L4 ${r-19}Z" fill="#fff" stroke="#080f18" stroke-width="1.2"/>
  ${scale}
  <g id="${id}Needle">
   <path d="M0 ${2-r} L4.5 ${16-r} L0 ${24-r} L-4.5 ${16-r}Z" fill="${accent}" stroke="#0e1118" stroke-width=".85"/>
   <path d="M0 ${6-r} v11" stroke="white" stroke-width="1.35"/>
  </g>
  ${content}
  <text id="${aux}Label" y="${r-27}" font-size="11" fill="${rpm?'#ddff31':'#60efff'}" letter-spacing=".8">${label}</text>`
}

export function instrumentsHUD(container){
 container.innerHTML=`<svg viewBox="0 0 380 224" role="img" aria-label="Tốc độ, vòng tua, số, ga và nitro">
  <defs><radialGradient id="face" cx=".46" cy=".35" r=".75">
   <stop stop-color="#223342" stop-opacity=".87"/><stop offset=".72" stop-color="#080f18" stop-opacity=".96"/><stop offset="1" stop-color="#192632"/>
  </radialGradient></defs>
  <g text-anchor="middle" fill="white" font-family="Barlow, sans-serif" font-weight="bold">
   <g transform="translate(81 139)">${dial('rpm',79,9,1,'#ff5438',
    '<text y="-23" font-size="10" fill="#c8d3df">RPM × 1000</text><text id="gear" y="17" font-size="49" font-style="italic">1</text><text id="gearMode" y="32" font-size="11" letter-spacing="1">AUTO</text>',
    'throttle','GA')}</g>
   <g transform="translate(269 111)">${dial('velocity',108,8,50,'#ddff31',
    '<text id="speed" x="-2" y="17" font-size="66" font-style="italic" letter-spacing="-1">0</text><text y="39" font-size="13" letter-spacing="2" fill="#d0dbe4">KM/H</text>',
    'fuel','ϟ NITRO')}</g>
  </g></svg>`
 const el=id=>container.querySelector('#'+id)
 const speed=el('speed'),gear=el('gear'),throttle=el('throttleLabel')
 function auxiliary(id){
  const arc=el(id),needle=el(id+'Pointer')
  return value=>{
   const t=Math.max(0,Math.min(1,value))
   arc.setAttribute('stroke-dasharray',t+' 1')
   needle.setAttribute('transform','rotate('+(-37+74*t)+')')
  }
 }
 const fuel=auxiliary('fuel'),gas=auxiliary('throttle')
 function pointer(id){
  const needle=el(id+'Needle'),arc=el(id+'Arc')
  return value=>{
   const t=Math.max(0,Math.min(1,value))
   needle.setAttribute('transform','rotate('+(-131+t*262)+')')
   arc.setAttribute('stroke-dasharray',t+' 1')
  }
 }
 const velocity=pointer('velocity'),rpm=pointer('rpm')
 const mode=el('gearMode')
 return (car,spec)=>{
  const kph=car.speed*3.6
  speed.textContent=Math.round(kph)
  gear.textContent=car.wreck?'N':spec.electric?'D':car.gear
  mode.textContent=car.wreck?'':spec.electric?'EV':car.shift>0?(car.shiftDirection>0?'▲ UP':'▼ DOWN'):'AUTO'
  gear.classList.toggle('shift',car.shift>.25)
  velocity(kph/400)
  rpm(car.rpm/9000)
  gas(car.throttle)
  throttle.textContent='GA '+Math.round(car.throttle*100)+'%'
  fuel(car.boost)
 }
}
