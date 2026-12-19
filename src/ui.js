import {currentFinishes} from './profile.js'
import {savePlayer,playerStatus} from './player.js'
import {events} from './lighting.js'
import {cars} from './cars.js'
import {createTrack} from './tracks.js'
import {career,credits,prices,carLocked,missions,parts,offer,purchase} from './career.js'
export const $=id=>document.getElementById(id)
const pad=n=>String(n).padStart(2,'0')
export const format=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t)%60)+'.'+pad(Math.floor(t*100)%100)
export const courses=events.map((_,i)=>createTrack(i))
const palette=['#ff5609','#e82238','#eafa3a','#0ac4bd','#2877ff','#d2d9df','#20232a']
export const settings={track:0,car:0,quality:1,laps:1,difficulty:1,muted:false,best:{},tune:{color:palette[0],finish:'metallic',livery:false,spoiler:true,caliper:'#e82238',flame:'#00ddff',wheels:0}}
settings.blood=1
try{
 const raw=JSON.parse(localStorage.getItem('apex-v2')||localStorage.getItem('apex-v1'))
 if(raw&&!localStorage.getItem('apex-v2'))raw.best={}
 if(raw&&courses[raw.track]&&cars[raw.car]&&raw.tune&&raw.best&&[1,2,3].includes(raw.laps))Object.assign(settings,raw)
}catch{}
settings.career=career(settings.career)
settings.finishes=currentFinishes(settings.finishes)
const soundChannels={masterVolume:'Âm thanh tổng',musicVolume:'Nhạc nền',effectsVolume:'Hiệu ứng'}
for(const key of Object.keys(soundChannels)){
 const value=settings[key]
 settings[key]=Number.isFinite(value)?Math.max(0,Math.min(100,Math.round(value))):key==='musicVolume'?60:100
}
export const selectedCarLocked=()=>carLocked(settings.career,settings.car)
export function save(){
 return savePlayer(settings)
}
export function mapPainter(canvas,t){
 const {width:w,height:h}=canvas,ctx=canvas.getContext('2d')
 const path=Array.from({length:501},(_,i)=>t.sample(t.length*i/500).pos)
 const xs=path.map(p=>p.x),zs=path.map(p=>p.z)
 const x=Math.min(...xs),z=Math.min(...zs),dx=Math.max(...xs)-x,dz=Math.max(...zs)-z
 const k=Math.min((w-40)/dx,(h-36)/dz)
 const pt=p=>[(p.x-x-dx/2)*k+w/2,(p.z-z-dz/2)*k+h/2]
 const base=document.createElement('canvas');base.width=w;base.height=h
 const g=base.getContext('2d')
 g.lineJoin=g.lineCap='round'
 function curve(points,col,width){
  g.beginPath();for(const p of points)g.lineTo(...pt(p));g.strokeStyle=col;g.lineWidth=width;g.stroke()
 }
 curve(path,'#08101be0',15);curve(path,'#e8f1fa',6)
 for(const f of t.forks)curve(Array.from({length:61},(_,i)=>{const d=f.start+(f.end-f.start)*i/60;return t.sample(d,f.offset(d)).pos}),f.type==='charge'?'#26f4ff':canvas.id==='map'?'#ff916f':'#bce929',4)
 const dot=(p,c,r)=>{ctx.beginPath();ctx.arc(...pt(p),r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#101623';ctx.lineWidth=3;ctx.stroke()}
 return racers=>{
  ctx.clearRect(0,0,w,h);ctx.drawImage(base,0,0)
  if(!racers){dot(path[0],'#ff855d',11);return}
  for(const c of [...racers].reverse())if(!c.retired)dot(t.sample(c.distance,c.offset).pos,c.id?'#ff8057':'#e2ff2d',c.id?6:11)
 }
}
export function modal(html,buttons,close){
 $('overlay').hidden=false
 $('dialog').innerHTML=html
 for(const [label,action,cls='secondary'] of buttons){
  const b=document.createElement('button');b.className=cls;b.textContent=label
  b.onclick=()=>{$('overlay').hidden=true;action()};$('dialog').append(b)
 }
 $('dialog').scrollTop=0
 $('dialog').querySelector('button')?.focus({preventScroll:true})
}
export const row=(label,value)=>'<div class="row"><label>'+label+'</label><div class="options">'+value+'</div></div>'
const icon=path=>'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
export function menu(changeCar,resize,audio,backend){
 let page=0,upgrading=false
 const s=settings
 const bank=s.career
 const startLabel=$('go').innerHTML
 const lockIcon=icon('M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3')
 const title=i=>events[i][0]+' '+events[i][1]
 const poster=i=>'/circuits/'+i+'.jpg'
 function focusCar(active){
  $('home').classList.toggle('show-car',active)
  const b=$('focusCar')
  b.setAttribute('aria-pressed',active)
  b.title=active?'Hiện menu':'Xem toàn cảnh'
  b.setAttribute('aria-label',b.title)
 }
 $('focusCar').onclick=()=>focusCar(!$('home').classList.contains('show-car'))
 $('openTracks').onclick=()=>tab(2)
 function refresh(){
  const i=s.track,t=courses[i]
  $('round').textContent=pad(i+1)+' / 08'
  $('city').textContent=events[i][0];$('sub').textContent=events[i][1]
  $('poster').src=poster(i)
  $('weather').innerHTML=icon(['M5 15a5 5 0 0 1 0-10 7 7 0 0 1 13 3 4 4 0 0 1 0 8M6 18l-1 3m7-3-1 3m7-3-1 3','M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0','M12 2v20M3 7l18 10M3 17 21 7M8 4l4 3 4-3M8 20l4-3 4 3'][i===0?0:i===2?2:1])+events[i][2]
  $('km').textContent=(t.length/1000).toFixed(2).replace('.',',')+' km'
  $('lapinfo').textContent=pad(s.laps)
  $('level').textContent=['Dễ','Tiêu chuẩn','Khó'][s.difficulty]
  $('model').textContent=cars[s.car].name
  const locked=selectedCarLocked(),go=$('go')
  go.classList.toggle('locked',locked)
  go.innerHTML=locked?lockIcon:startLabel
  go.title=locked?'Mở khóa '+cars[s.car].name+' · '+credits(prices[s.car]):'Bắt đầu đua'
  go.setAttribute('aria-label',go.title)
  $('carselect').querySelector('.eyebrow').textContent=locked?'Xe chưa mở khóa':'Xe đã chọn'
  $('wallet').textContent=credits(bank.balance)
  $('dots').innerHTML=events.map((e,j)=>'<button aria-label="'+title(j)+'" data-index="'+j+'" aria-pressed="'+(i===j)+'"></button>').join('')
  mapPainter($('map'),t)()
  $('tracks').innerHTML='<div class="eyebrow series"><b></b> World Series <em>08 đường đua</em></div>'+events.map((e,j)=>
   '<button class="circuit" data-map="'+j+'" aria-pressed="'+(j===i)+'" aria-label="'+title(j)+'"><img src="'+poster(j)+'" alt=""><em>'+pad(j+1)+'</em><strong>'+e[0]+'</strong><small>'+
   (s.best[j]?'Kỷ lục '+format(s.best[j]):(courses[j].length/1000).toFixed(2).replace('.',',')+' km')+'</small></button>').join('')
  if(!save())$('wallet').textContent+=' · Chưa lưu'
 }
 function contracts(){
  const list=missions(s.track),stamps=bank.stamps[s.track]
  $('contracts').innerHTML='<div class="eyebrow series"><b></b> Nhiệm vụ <em>'+list.filter((_,i)=>stamps&(1<<i)).length+' / '+list.length+' đã đạt</em></div>'+
   '<div class="choose"><button data-step="-1">‹</button><strong>'+events[s.track][0]+'</strong><button data-step="1">›</button></div>'+
   list.map((g,i)=>'<div class="contract"><i class="'+(stamps&(1<<i)?'met':'')+'">'+(stamps&(1<<i)?'✓':pad(i+1))+'</i><div>'+g.title+'<small>'+g.target+'</small></div><b>+'+credits(g.pay)+'</b></div>').join('')+
   '<p class="aside">Dấu ✓ ghi mục tiêu từng đạt. Mỗi lần về đích, bạn nhận 150–600 CR mỗi vòng theo thứ hạng và thưởng cho các mục tiêu đạt trong lượt đó.</p>'+
   '<button class="choice" data-shop>Nâng cấp xe <small>'+credits(bank.balance)+'　❯</small></button>'
 }
 function upgradeList(){
  const levels=bank.upgrades[s.car]
  const buttons=Object.entries(parts).map(([key,part])=>{
   const item=offer(bank,s.car,key)
   return '<button class="buy" data-buy="'+key+'" '+(!item||bank.balance<item.cost?'disabled':'')+'><div><b>'+part.title+' · '+levels[key]+'/3</b><small>'+part.detail+'</small></div><em>'+(item?credits(item.cost):'Tối đa')+'</em></button>'
  }).join('')
  if(selectedCarLocked()){
   const price=prices[s.car],car=cars[s.car]
   const unlock='<button class="buy prize" data-buy="unlock" '+(bank.balance<price?'disabled':'')+'><div><b>Mở khóa '+car.name+'</b><small>'+car.type+'</small></div><em>'+credits(price)+'</em></button>'
   const hint=bank.balance<price?'Cần thêm '+credits(price-bank.balance)+'. Đua bằng xe khác để kiếm CR.':'Đủ CR để mở khóa xe.'
   return unlock+'<p class="aside">'+hint+'</p>'
  }
  return '<p class="aside">Mức tăng mỗi cấp cho xe này. Số dư <b>'+credits(bank.balance)+'</b></p>'+buttons
 }
 function chooseCar(index){
  s.finishes??={}
  const slot=i=>cars[i].key??'car'+i
  s.finishes[slot(s.car)]={...s.tune}
  s.car=index
  const car=cars[index]
  s.tune={...(s.finishes[slot(index)]??(!car.key?s.finishes.classic:null)??{
   color:car.color??palette[0],caliper:car.caliper??'#e82238',flame:'#00ddff',wheels:0,
   finish:['zproto','c8','zenith'].includes(car.key)?'pearl':'metallic',
   spoiler:car.spoiler??['vortex','kairo','zenith'].includes(car.key),livery:car.livery??(car.key==='kairo'),kit:true
  })}
 }
 function garage(keepScroll=false){
  const car=cars[s.car],o=s.tune
  const opts=(key,values,labels)=>values.map((v,i)=>'<button aria-label="'+key+' '+v+'" data-set="'+key+'" data-value="'+v+'" class="'+(labels?'':'chip ')+(o[key]===v?'on':'')+'" '+(labels?'':'style="--swatch:'+v+'"')+'>'+(labels?labels[i]:'')+'</button>').join('')
  const level=bank.upgrades[s.car]
  const stats=[['Tốc độ',car.speed*(1+.015*level.engine)],['Tăng tốc',car.accel*(1+.03*level.engine)],['Lái',car.handling*(1+.035*level.grip)]]
  const head='<div class="garageHead"><div class="eyebrow series"><span>'+pad(s.car+1)+' / '+pad(cars.length)+'</span><em title="'+(car.label??car.type)+'">'+(car.label??car.type)+'</em>'+
   '<button id="pickCar" aria-haspopup="dialog" aria-keyshortcuts="G" title="Chọn nhanh (G)">'+icon('M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z')+'Chọn xe</button></div><div class="choose"><button id="carPrev" aria-label="Xe trước">‹</button><strong aria-live="polite">'+car.name+'</strong><button id="carNext" aria-label="Xe tiếp theo">›</button></div></div><div class="garageDetails"><div class="ratings">'+stats.map(([label,value])=>
   '<div>'+label+' <b>'+Math.round(value)+'</b><i style="--score:'+Math.min(100,value)+'%"></i></div>').join('')+'</div>'+
   '<div class="garageTabs"><button data-panel="paint" aria-pressed="'+!upgrading+'">Ngoại hình</button><button data-panel="power" aria-pressed="'+upgrading+'">Nâng cấp</button></div>'
  const scroll=$('tuning').querySelector('.garageDetails')?.scrollTop??0
  const content=upgrading?upgradeList():(selectedCarLocked()?'<button class="choice" data-panel="power">Mở khóa xe <small>'+credits(prices[s.car])+'　❯</small></button>':'')+
  row('Màu sơn',opts('color',car.key?[car.color,...palette.slice(1)]:palette))+row('Bề mặt',opts('finish',['metallic','matte','pearl'],['Kim loại','Lì','Ngọc trai']))+
  row('Mâm xe',opts('wheels',[0,1,2],['01','02','03']))+row('Kẹp phanh',opts('caliper',car.key?[car.caliper,...palette.slice(1,6)]:palette.slice(0,6)))+
  (car.imported&&!car.spoiler?'':row('Cánh gió',['zenith','vortex'].includes(car.key)?'Tự động':car.type==='Track Racing'?'Cố định':opts('spoiler',[false,true],['Tắt','Bật'])))+(car.credit?'':row('Tem đua',opts('livery',[false,true],['Tắt','Bật'])))+
  (car.key==='zenith'||car.suv||car.imported&&car.type==='Electric'?'':row('Nitro',opts('flame',['#00ddff','#ff6309','#ab68ff'])))+
  (car.key==='kairo'?row('Ốp vòm bánh',opts('kit',[false,true],['Tháo','Lắp'])):'')+
  (car.credit||car.key==='m4g82'?'<a class="car-credit" href="/modern-cars.txt" target="_blank" rel="noopener">'+(car.credit??'SRT Performance')+' · CC BY 4.0 ↗</a>':
   car.imported?'<a class="car-credit" href="/collect-cars.txt" target="_blank" rel="noopener">Collect Cars · drcollect · CC BY 4.0 ↗</a>':'')
  $('tuning').innerHTML=head+'<div class="garageBody">'+content+'</div></div>'
  if(keepScroll)$('tuning').querySelector('.garageDetails').scrollTop=scroll
 }
 function selectCar(i){
  if(i!==s.car){chooseCar(i);changeCar()}
  if(page===1){garage();refresh()}
  else tab(1)
 }
 const collection=$('collection'),search=$('findCar'),grid=$('carGrid')
 let ownedOnly=false
 function filterCars(){
  const query=search.value.trim().toLowerCase()
  let count=0
  for(const b of grid.children){
   const i=Number(b.dataset.car)
   b.hidden=ownedOnly&&carLocked(bank,i)||!(pad(i+1)+' '+cars[i].name.toLowerCase()).includes(query)
   if(!b.hidden)count++
  }
  $('emptyGrid').hidden=count>0
  grid.scrollTop=0
  for(const b of collection.querySelectorAll('[data-owned]'))b.setAttribute('aria-pressed',+b.dataset.owned===Number(ownedOnly))
 }
 function pickCar(){
  ownedOnly=false
  search.value=''
  grid.innerHTML=cars.map((car,i)=>{
   const locked=carLocked(bank,i)
   const status=locked?lockIcon+credits(prices[i]):i===s.car?'Đang chọn':'Đã sở hữu'
   return '<button data-car="'+i+'" aria-pressed="'+(s.car===i)+'"><span>'+pad(i+1)+'</span><em class="'+(locked?'price':'')+'">'+status+'</em>'+
    '<img alt="" src="/garage/'+(car.key??'car'+i)+'.webp"><b>'+car.name+'</b></button>'
  }).join('')
  filterCars()
  collection.showModal()
  grid.querySelector('[aria-pressed=true]').focus()
 }
 collection.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.owned){ownedOnly=b.dataset.owned==='1';filterCars();return}
  collection.close()
  if(b.dataset.car!=null){
   selectCar(+b.dataset.car)
   $('pickCar').focus({preventScroll:true})
  }
 }
 search.oninput=filterCars
 search.onkeydown=e=>{
  if(e.key!=='Enter'||e.isComposing)return
  // Closing the dialog during keydown must not pass Enter to the race shortcut.
  e.preventDefault()
  e.stopPropagation()
  grid.querySelector('button:not([hidden])')?.click()
 }
 function tab(n){
  focusCar(false)
  page=n;['quick','tuning','tracks','contracts'].forEach((id,i)=>$(id).hidden=n!==i)
  document.querySelectorAll('nav [data-tab]').forEach((b,i)=>b.setAttribute('aria-pressed',i===n))
  if(n===1)garage()
  if(n===3)contracts()
  refresh()
 }
 function shop(){upgrading=true;tab(1)}
 $('wallet').onclick=shop
 $('contracts').onclick=e=>{
  const b=e.target.closest('button')
  if(b?.dataset.step)next(+b.dataset.step)
  else if(b)shop()
 }
 $('tracks').onclick=e=>{const b=e.target.closest('[data-map]');if(b){s.track=+b.dataset.map;tab(0)}}
 $('tuning').onclick=e=>{
  const b=e.target.closest('button');if(!b)return
  if(b.id==='pickCar'){pickCar();return}
  if(b.dataset.panel){upgrading=b.dataset.panel==='power';garage();return}
  if(b.dataset.buy){
   const key=b.dataset.buy,item=offer(bank,s.car,key)
   if(!item||bank.balance<item.cost)return
   const name=key==='unlock'?'Mở khóa '+cars[s.car].name:parts[key].title+' · Cấp '+item.level
   modal('<div class="eyebrow">'+(key==='unlock'?'Xe mới':cars[s.car].name)+'</div><br><h3>'+name+'</h3><p>Chi '+credits(item.cost)+' · Còn '+credits(bank.balance-item.cost)+'</p>',[
    ['Xác nhận',()=>{
     if(!purchase(bank,s.car,key))return
     garage();refresh()
    },'primary'],['Hủy',()=>{}]])
   return
  }
  if(b.dataset.set){
   const {set:k,value:v}=b.dataset
   s.tune[k]=k==='wheels'?+v:['spoiler','livery','kit'].includes(k)?v==='true':v
   garage(true);refresh();changeCar()
  }else{
   selectCar((s.car+(b.id==='carNext'?1:-1)+cars.length)%cars.length)
   $(b.id).focus({preventScroll:true})
  }
 }
 $('carselect').onclick=pickCar
 $('carselect').setAttribute('aria-haspopup','dialog')
 $('carselect').title='Chọn xe (G)'
 document.querySelectorAll('nav [data-tab]').forEach((b,i)=>b.onclick=()=>tab(i))
 const next=n=>{if(page===1){$(n>0?'carNext':'carPrev').click();return}s.track=(s.track+n+8)%8;if(page===3)contracts();refresh()}
 $('prev').onclick=()=>next(-1);$('next').onclick=()=>next(1)
 $('dots').onclick=e=>{
  const b=e.target.closest('[data-index]')
  if(b){s.track=+b.dataset.index;refresh();$('dots').children[s.track].focus({preventScroll:true})}
 }
 function toggleMute(){
  s.muted=!s.muted
  audio.mute(s.muted)
  save()
 }
 function attachMixer(){
  const panel=document.createElement('div')
  panel.className='mixer'
  panel.innerHTML='<div class="mixerTitle"><b class="eyebrow">Âm thanh</b><label><input id="sound" type="checkbox"> Tắt tiếng · M</label></div>'+
   Object.entries(soundChannels).map(([key,label])=>
    '<div class="volumeLine"><label for="'+key+'">'+label+'</label>'+
    '<input type="range" min="0" max="100" id="'+key+'" value="'+s[key]+'">'+
    '<output for="'+key+'">'+s[key]+'%</output></div>').join('')
  const dialog=$('dialog')
  dialog.insertBefore(panel,dialog.querySelector('p,button'))
  const mute=$('sound')
  mute.checked=s.muted
  mute.onchange=toggleMute
  for(const key of Object.keys(soundChannels)){
   const slider=$(key)
   slider.oninput=()=>{
    s[key]=slider.valueAsNumber
    slider.nextElementSibling.textContent=s[key]+'%'
    if(key==='masterVolume'&&s[key]>0&&s.muted){mute.checked=false;toggleMute()}
    audio.setVolumes(s)
    save()
   }
  }
 }
 $('settings').onclick=()=>{
  const field=(label,key,values)=>row(label,'<select id="'+key+'">'+values.map((v,i)=>'<option value="'+i+'" '+(s[key]===i?'selected':'')+'>'+v+'</option>').join('')+'</select>')
  modal('<h3>Cài đặt</h3>'+field('Đồ họa','quality',['Hiệu năng','Cân bằng','Chi tiết cao'])+field('Đối thủ','difficulty',['Dễ','Tiêu chuẩn','Khó'])+field('Số vòng','laps',['','1 vòng','2 vòng','3 vòng'])+field('Máu khi va đập','blood',['Tắt','Bật'])+'<p>'+backend+' · W A S D hoặc phím mũi tên</p><p>Space để drift · Shift để dùng nitro<br>R để cứu xe · C đổi camera · Esc tạm dừng</p>',[['Áp dụng',()=>{for(const k of ['laps','difficulty','quality','blood'])s[k]=+$(k).value;resize();refresh()},'primary']])
  $('laps').options[0].remove()
  attachMixer()
  const info=document.createElement('p')
  info.textContent=playerStatus()+' · '+bank.races+' trận đơn · '+bank.owned.filter(Boolean).length+'/'+cars.length+' xe'
  $('dialog').querySelector('h3').after(info)
 }
 tab(0);audio.setVolumes(s);audio.mute(s.muted)
 return {next,tab,shop,pickCar,focusCar,toggleMute,attachMixer,refreshPlayer(){tab(page);return changeCar()}}
}
