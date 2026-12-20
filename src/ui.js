import {touchDevice,touchHelp,installHint} from './mobileControls.js'
import {tr,setLanguage,decimal,lapCount,carCount,soloCount} from './i18n.js'
import {fpsSetting,fpsLimits} from './framePacing.js'
import {hudStyles,hudStyle,instrumentsHUD} from './instruments.js'
import {currentFinishes,recordKey} from './profile.js'
import {loadingTracks} from './loadingTracks.js'
import {savePlayer,playerStatus,currentUser} from './player.js'
import {events,eventName} from './lighting.js'
import {cars} from './cars.js'
import {createTrack} from './tracks.js'
import {career,credits,prices,carLocked,parts,offer,purchase,starter} from './career.js'
import {achievements,newAwards} from './achievements.js'
import {missionBoard,showAwards,honorsButton,ratings,awardNotice} from './milestones.js'
export const $=id=>document.getElementById(id)
const pad=n=>String(n).padStart(2,'0')
export const format=t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t)%60)+'.'+pad(Math.floor(t*100)%100)
export const courses=events.map((_,i)=>createTrack(i))
const palette=['#ff5609','#e82238','#eafa3a','#0ac4bd','#2877ff','#d2d9df','#20232a']
export const settings={track:0,car:starter,quality:1,laps:2,difficulty:1,muted:false,best:{},tune:{color:cars[starter].color,finish:'pearl',livery:false,spoiler:false,caliper:cars[starter].caliper,flame:'#00ddff',wheels:0}}
try{
 const raw=JSON.parse(localStorage.getItem('apex-v2')||localStorage.getItem('apex-v1'))
 if(raw&&!localStorage.getItem('apex-v2'))raw.best={}
 if(raw&&courses[raw.track]&&cars[raw.car]&&raw.tune&&raw.best&&[1,2,3].includes(raw.laps))Object.assign(settings,raw)
}catch{}
settings.fpsLimit=fpsSetting(settings.fpsLimit)
settings.crackedGlass=Number(!!(settings.crackedGlass??settings.blood??true))
delete settings.blood
// Keep explicit lap choices for this series. The previous layouts had a one-lap default.
if(!settings.longCircuits){settings.laps=2;settings.longCircuits=true}
settings.language=setLanguage(settings.language)
settings.hud=hudStyle(settings.hud)
settings.autoGas=settings.autoGas===0?0:1
settings.autoFullscreen=settings.autoFullscreen===0?0:1
settings.tiltSteering=settings.tiltSteering===1?1:0
settings.tiltSensitivity=[0,1,2].includes(settings.tiltSensitivity)?settings.tiltSensitivity:1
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
 const path=Array.from({length:1201},(_,i)=>t.sample(t.length*i/1200).pos)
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
 // Keep the paired lanes around the science park distinct on the mini-map.
 const park=t.id===10
 curve(path,'#08101be0',park?10:15)
 curve(path,park?'#ffda63':'#e8f1fa',park?(canvas.id==='map'?3.8:5):6)
 for(const f of t.forks)curve(Array.from({length:61},(_,i)=>{const d=f.start+(f.end-f.start)*i/60;return t.sample(d,f.offset(d)).pos}),f.type==='charge'?'#26f4ff':canvas.id==='map'?'#ff916f':'#bce929',park?3:4)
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
 const heading=$('dialog').querySelector('h3')
 if(heading)heading.id='dialogTitle'
 $('dialog').setAttribute('aria-labelledby','dialogTitle')
 for(const [label,action,cls='secondary'] of buttons){
  const b=document.createElement('button');b.className=cls;b.textContent=label
  b.onclick=()=>{$('overlay').hidden=true;action()};$('dialog').append(b)
 }
 $('dialog').scrollTop=0
 $('dialog').querySelector('button')?.focus({preventScroll:true})
}
export const row=(label,value)=>'<div class="row"><label>'+label+'</label><div class="options">'+value+'</div></div>'
const icon=path=>'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
export function menu(changeCar,resize,audio,backend,loadingScore,recommendedFPS){
 let page=0,upgrading=false
 const s=settings
 const bank=s.career
 const startIcon=$('go').querySelector('svg').outerHTML
 const lockIcon=icon('M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5zM12 14v3')
 const title=i=>events[i][0]+' '+events[i][1]
 const poster=i=>'/circuits/'+i+'.jpg'
 function focusCar(active){
  $('home').classList.toggle('show-car',active)
  const b=$('focusCar')
  b.setAttribute('aria-pressed',active)
  b.title=active?tr('Hiện menu'):tr('Xem toàn cảnh')
  b.setAttribute('aria-label',b.title)
 }
 $('focusCar').onclick=()=>focusCar(!$('home').classList.contains('show-car'))
 $('honors').onclick=()=>showAwards($('awards'),bank)
 $('openTracks').onclick=()=>tab(2)
 function refresh(){
  $('home').dispatchEvent(new Event('careerchange'))
  const account=$('account'),signed=!!currentUser(),label=signed?tr('Tài khoản'):tr('Đăng nhập')
  account.classList.toggle('signed',signed)
  account.title=label;account.setAttribute('aria-label',label)
  account.querySelector('span').textContent=label
  const i=s.track,t=courses[i]
  $('honors').hidden=page!==1&&page!==3
  if(!$('honors').hidden)honorsButton($('honors'),bank)
  $('round').textContent=pad(i+1)+' / '+pad(courses.length)
  $('city').textContent=events[i][0]
  $('sub').textContent=events[i][1]
  $('poster').src=poster(i)
  $('weather').innerHTML=icon(['M5 15a5 5 0 0 1 0-10 7 7 0 0 1 13 3 4 4 0 0 1 0 8M6 18l-1 3m7-3-1 3m7-3-1 3','M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0','M12 2v20M3 7l18 10M3 17 21 7M8 4l4 3 4-3M8 20l4-3 4 3'][i===0||i===7?0:i===2?2:1])+tr(events[i][2])
  $('km').textContent=decimal((t.length/1000).toFixed(2))+' km'
  $('lapinfo').textContent=pad(s.laps)
  $('level').textContent=[tr('Dễ'),tr('Tiêu chuẩn'),tr('Khó')][s.difficulty]+(s.stockCar===s.car?' · '+tr('Cấu hình gốc'):'')
  $('model').textContent=cars[s.car].name
  const locked=selectedCarLocked(),go=$('go')
  go.classList.toggle('locked',locked)
  go.innerHTML=locked?lockIcon+'<span>'+tr('Mở khóa xe')+'<b>'+credits(prices[s.car])+'</b></span>':tr('Bắt đầu đua')+' '+startIcon
  if(locked)go.setAttribute('aria-haspopup','dialog')
  else go.removeAttribute('aria-haspopup')
  $('carselect').title=tr('Chọn xe (G)')
  go.title=locked?tr('Mở khóa')+' '+cars[s.car].name+' · '+credits(prices[s.car]):tr('Bắt đầu đua')
  go.setAttribute('aria-label',go.title)
  $('carselect').querySelector('.eyebrow').textContent=locked?tr('Xe chưa mở khóa'):tr('Xe đã chọn')
  $('wallet').textContent=credits(bank.balance)
  $('dots').innerHTML=events.map((e,j)=>'<button aria-label="'+title(j)+'" data-index="'+j+'" aria-pressed="'+(i===j)+'"></button>').join('')
  mapPainter($('map'),t)()
  $('tracks').innerHTML='<div class="eyebrow series"><b></b> World Series <em>'+pad(courses.length)+' '+tr('đường đua')+'</em></div>'+events.map((e,j)=>
   '<button class="circuit" data-map="'+j+'" aria-pressed="'+(j===i)+'" aria-label="'+title(j)+'"><img src="'+poster(j)+'" alt=""><em>'+pad(j+1)+'</em><strong>'+eventName(j)+'</strong><small>'+
   (s.best[recordKey(j)]?tr('Kỷ lục')+' '+format(s.best[recordKey(j)]):decimal((courses[j].length/1000).toFixed(2))+' km')+'</small></button>').join('')
  if(page===2)$('tracks').querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'})
  if(!save())$('wallet').textContent+=' · '+tr('Chưa lưu')
 }
 function contracts(){
  $('contracts').innerHTML=missionBoard(s.track,events[s.track][0],bank)
 }
 function upgradeList(){
  const levels=bank.upgrades[s.car],locked=selectedCarLocked()
  const buttons=Object.entries(parts).map(([key,part])=>{
   const cost=part.prices[levels[key]]
   return '<button class="buy" data-buy="'+key+'" '+(locked||!cost||bank.balance<cost?'disabled':'')+'><div><b>'+tr(part.title)+' · '+levels[key]+'/3</b><small>'+tr(part.detail)+'</small></div><em>'+(cost?credits(cost):tr('Tối đa'))+'</em></button>'
  }).join('')
  const hint=locked?tr('Mở khóa xe để mua nâng cấp.'):tr('Mức tăng mỗi cấp cho xe này. Số dư')+' <b>'+credits(bank.balance)+'</b>'
  const stock=s.stockCar===s.car
  const switcher=!locked&&Object.values(levels).some(Boolean)?
   '<button id="stockSetup" aria-pressed="'+stock+'">'+tr(stock?'Bật lại nâng cấp':'Dùng xe nguyên bản')+'</button>':''
  return '<p class="aside">'+hint+'</p>'+switcher+buttons
 }
 function buy(key){
  const index=s.car,item=offer(bank,index,key)
  if(!item)return
  const unlock=key==='unlock',name=cars[index].name
  const title=unlock?name:tr(parts[key].title)+' · '+tr('Cấp')+' '+item.level
  const remaining=bank.balance-item.cost
  const returnFocus=()=>{if(unlock)$('go').focus({preventScroll:true})
   else $('tuning').querySelector('[data-buy="'+key+'"]')?.focus({preventScroll:true})
  }
  const summary='<div class="eyebrow">'+(unlock?tr('Mở khóa xe'):name)+'</div><h3>'+title+'</h3>'+
   '<div class="quote"><p>'+tr('Giá')+'<b>'+credits(item.cost)+'</b></p><p>'+tr('Số dư')+'<b>'+credits(bank.balance)+'</b></p>'+
   '<p>'+(remaining<0?tr('Cần thêm'):tr('Còn'))+'<b>'+credits(Math.abs(remaining))+'</b></p></div>'
  if(remaining<0){
   modal(summary+'<p>'+tr('Đua bằng xe đã sở hữu để kiếm thêm CR.')+'</p>',[
    [tr('Chọn xe'),pickCar,'primary'],[tr('Đóng'),returnFocus]])
   return
  }
  modal(summary,[[tr('Xác nhận'),()=>{
   const before=achievements(bank)
   if(index!==s.car||!purchase(bank,index,key))return
   if(page===1)garage(true)
   if(page===3)contracts()
   refresh()
   returnFocus()
   const earned=newAwards(before,achievements(bank))
   if(earned.length){
    const notice=document.createElement('div')
    notice.className='awardToast'
    notice.innerHTML=awardNotice(earned)
    $('home').querySelector('.awardToast')?.remove()
    $('home').append(notice)
    setTimeout(()=>notice.remove(),3600)
   }
  },'primary'],[tr('Hủy'),returnFocus]])
 }
 function chooseCar(index){
  s.finishes??={}
  const slot=i=>cars[i].key??'car'+i
  s.finishes[slot(s.car)]={...s.tune}
  s.car=index
  const car=cars[index]
  s.tune={...(s.finishes[slot(index)]??(!car.key?s.finishes.classic:null)??{
   color:car.color??palette[0],caliper:car.caliper??'#e82238',flame:'#00ddff',wheels:0,
   finish:['zproto','c8','luxa','vf9'].includes(car.key)?'pearl':'metallic',
   spoiler:car.spoiler??false,livery:car.livery??false,kit:true
  })}
 }
 function modelCredit(car){
  if(car.credit||car.key==='m4g82')return {author:car.credit??'SRT Performance',file:'/modern-cars.txt'}
  if(car.imported)return {author:'Collect Cars · drcollect',file:'/collect-cars.txt'}
 }
 function garage(keepScroll=false){
  const car=cars[s.car],o=s.tune
  const opts=(key,values,labels)=>[...new Set(values)].map((v,i)=>'<button aria-label="'+key+' '+v+'" data-set="'+key+'" data-value="'+v+'" class="'+(labels?'':'chip ')+(o[key]===v?'on':'')+'" '+(labels?'':'style="--swatch:'+v+'"')+'>'+(labels?labels[i]:'')+'</button>').join('')
  const credit=modelCredit(car)
  const info=credit?'<button class="car-credit" aria-haspopup="dialog" aria-label="'+tr('Bản quyền mô hình')+' · '+car.name+'" title="'+credit.author+' · CC BY 4.0">i</button>':''
  const head='<div class="garageHead"><div class="eyebrow series"><span>'+pad(s.car+1)+' / '+pad(cars.length)+'</span><em title="'+tr(car.label??car.type)+'">'+tr(car.label??car.type)+'</em>'+
   '<button id="pickCar" aria-haspopup="dialog" aria-keyshortcuts="G" title="'+tr('Chọn nhanh (G)')+'">'+icon('M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z')+tr('Chọn xe')+'</button>'+info+'</div><div class="choose"><button id="carPrev" aria-label="'+tr('Xe trước')+'">‹</button><strong aria-live="polite">'+car.name+'</strong><button id="carNext" aria-label="'+tr('Xe tiếp theo')+'">›</button></div></div><div class="garageDetails">'+ratings(car,s.stockCar===s.car?{}:bank.upgrades[s.car])+
   '<div class="garageTabs"><button data-panel="paint" aria-pressed="'+!upgrading+'">'+tr('Ngoại hình')+'</button><button data-panel="power" aria-pressed="'+upgrading+'">'+tr('Nâng cấp')+'</button></div>'
  const scroll=$('tuning').querySelector('.garageDetails')?.scrollTop??0
  const content=upgrading?upgradeList():row(tr('Màu sơn'),opts('color',car.key?[car.color,...palette.slice(1)]:palette))+row(tr('Bề mặt'),opts('finish',['metallic','matte','pearl'],[tr('Kim loại'),tr('Lì'),tr('Ngọc trai')]))+
  row(tr('Mâm xe'),opts('wheels',[0,1,2],['01','02','03']))+row(tr('Kẹp phanh'),opts('caliper',car.key?[car.caliper,...palette.slice(1,6)]:palette.slice(0,6)))+
  (car.imported&&!car.spoiler?'':row(tr('Cánh gió'),car.key==='p1gtr'?tr('Tự động'):car.type==='Track Racing'?tr('Cố định'):opts('spoiler',[false,true],[tr('Tắt'),tr('Bật')])))+(car.credit&&car.livery==null?'':row(tr('Tem đua'),opts('livery',[false,true],[tr('Tắt'),tr('Bật')])))+
  (car.suv||car.imported&&car.type==='Electric'?'':row('Nitro',opts('flame',['#00ddff','#ff6309','#ab68ff'])))+
  (car.key==='gtr20'?row(tr('Cánh gió trước'),opts('kit',[false,true],[tr('Tháo'),tr('Lắp')])):'')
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
   const status=locked?lockIcon+credits(prices[i]):i===s.car?tr('Đang chọn'):tr('Đã sở hữu')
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
  if(b.classList.contains('car-credit')){
   const car=cars[s.car],credit=modelCredit(car)
   modal('<div class="eyebrow">'+tr('Bản quyền mô hình')+'</div><h3>'+car.name+'</h3>'+
    '<p>'+credit.author+' · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0 ↗</a></p>'+
    '<p><a href="'+credit.file+'" target="_blank" rel="noopener">'+tr('Nguồn và các thay đổi')+' ↗</a></p>',
    [[tr('Đóng'),()=>b.focus({preventScroll:true}),'primary']])
   return
  }
  if(b.id==='pickCar'){pickCar();return}
  if(b.dataset.panel){upgrading=b.dataset.panel==='power';garage();return}
  if(b.id==='stockSetup'){
   s.stockCar=s.stockCar===s.car?null:s.car
   garage(true);refresh();$('stockSetup').focus({preventScroll:true})
   return
  }
  if(b.dataset.buy)return buy(b.dataset.buy)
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
 document.querySelectorAll('nav [data-tab]').forEach((b,i)=>b.onclick=()=>tab(i))
 const next=n=>{if(page===1){$(n>0?'carNext':'carPrev').click();return}s.track=(s.track+n+courses.length)%courses.length;if(page===3)contracts();refresh()}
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
  panel.innerHTML='<div class="mixerTitle"><b class="eyebrow">'+tr('Âm thanh')+'</b><label><input id="sound" type="checkbox"> '+tr(touchDevice()?'Tắt tiếng':'Tắt tiếng · M')+'</label></div>'+
   Object.entries(soundChannels).map(([key,label])=>
    '<div class="volumeLine"><label for="'+key+'">'+tr(label)+'</label>'+
    '<input type="range" min="0" max="100" id="'+key+'" value="'+s[key]+'">'+
    '<output for="'+key+'">'+s[key]+'%</output></div>').join('')+
   '<a class="audioCredit" href="/engine-credits.txt" target="_blank" rel="noopener">'+tr('Nguồn âm thanh động cơ')+' ↗</a>'
  const columns=$('dialog').querySelector('.settingsColumns')
  if(columns){
   panel.insertAdjacentHTML('beforeend',`<div class="songPicker">
    <label for="loadingSong">${tr('Nhạc tải game')}</label>
    <a class="audioCredit" href="/music-credits.txt" target="_blank" rel="noopener">${tr('Nguồn nhạc')} ↗</a>
    <select id="loadingSong"><option value="auto">${tr('Luân phiên')}</option>
     ${loadingTracks.map(song=>`<option value="${song.id}">${song.title} · ${song.artist}</option>`).join('')}
    </select>
    <button type="button" id="previewSong" aria-pressed="false">▶  ${tr('Nghe thử')}</button>
   </div>`)
   columns.append(panel)
   const picker=$('loadingSong'),preview=$('previewSong')
   picker.value=loadingTracks.some(song=>song.id===s.loadingSong)?s.loadingSong:'auto'
   preview.onclick=()=>loadingScore.preview(preview)
   picker.onchange=()=>{
    const playing=preview.getAttribute('aria-pressed')==='true'
    loadingScore.stop()
    s.loadingSong=picker.value
    if(playing)loadingScore.preview(preview)
    save()
   }
   loadingScore.refreshPreview(preview)
  }
  else if(touchDevice())$('dialog').append(panel)
  else $('dialog').querySelector('button').before(panel)
  const mute=$('sound')
  mute.checked=s.muted
  const syncPreview=()=>{if(columns)loadingScore.refreshPreview($('previewSong'))}
  mute.onchange=()=>{toggleMute();syncPreview()}
  for(const key of Object.keys(soundChannels)){
   const slider=$(key)
   slider.oninput=()=>{
    s[key]=slider.valueAsNumber
    slider.nextElementSibling.textContent=s[key]+'%'
    if(key==='masterVolume'&&s[key]>0&&s.muted){mute.checked=false;toggleMute()}
    audio.setVolumes(s)
    syncPreview()
    save()
   }
  }
 }
 $('settings').onclick=()=>{
  const field=(label,key,values,first=0)=>`<label class="settingField" for="${key}">${tr(label)}
    <select id="${key}">${values.map((v,i)=>`<option value="${i+first}" ${s[key]===i+first?'selected':''}>${tr(v)}</option>`).join('')}</select></label>`
  const mobile=touchDevice()
  const fpsOptions=fpsLimits.map(value=>{
   const label=value===-1?tr('Tự động'):value===0?tr('Không giới hạn'):value+' FPS'
   return '<option value="'+value+'" '+(value===s.fpsLimit?'selected':'')+'>'+label+'</option>'
  }).join('')
  const names={classic:'Đồng hồ kép',compact:'Đồng hồ đơn',digital:'Điện tử'}
  const tiles=hudStyles.map(id=>`<label class="instrumentOption">
   <input type="radio" name="hud" value="${id}" ${s.hud===id?'checked':''}>
   <span class="instrumentSample" aria-hidden="true"></span>
   <span>${tr(names[id])}</span>
  </label>`).join('')
  modal(`<div class="settingsBody">
   <div class="settingsHead">
    <div><h3>${tr('Cài đặt')}</h3><small>${playerStatus()} · ${soloCount(bank.races)} · ${carCount(bank.owned.filter(Boolean).length+'/'+cars.length)}</small></div>
    <label for="language"><span>${tr('Ngôn ngữ')}</span><select id="language"><option value="vi" lang="vi">Tiếng Việt</option><option value="en" lang="en">English</option></select></label>
   </div>
   <fieldset class="hudChoices"><legend>${tr('Đồng hồ HUD')}</legend><div>${tiles}</div></fieldset>
   <div class="settingsColumns">
    <div class="raceFields">
     ${mobile?field('Điều khiển','tiltSteering',['Chạm trái / phải','Nghiêng máy'])+
       field('Độ nhạy nghiêng','tiltSensitivity',['Thấp','Vừa','Cao'])+
       field('Ga tự động','autoGas',['Tắt','Bật'])+
       field('Toàn màn hình khi đua','autoFullscreen',['Tắt','Bật'])+
       (installHint()?'<p class="installHint">'+installHint()+'</p>':''):''}
     ${field('Đồ họa','quality',['Hiệu năng','Cân bằng','Chi tiết cao'])}
     <div class="fpsChoice">
      <label class="settingField" for="fpsLimit">${tr('Giới hạn FPS')}
       <select id="fpsLimit" aria-describedby="fpsHint">${fpsOptions}</select>
      </label>
      <small id="fpsHint" aria-live="polite"></small>
     </div>
     ${field('Đối thủ','difficulty',['Dễ','Tiêu chuẩn','Khó'])}
     ${field('Số vòng','laps',[1,2,3].map(lapCount),1)}
     ${field('Nứt kính khi va chạm','crackedGlass',['Tắt','Bật'])}
    </div>
   </div>
   <div class="shortcuts"><b>${backend}</b>${mobile?tr(touchHelp):`<span>WASD / ↑↓←→</span><span>Space · Drift</span><span>Shift · Nitro</span><span>R · ${tr('Cứu xe')}</span><span>C · Camera</span><span>Esc · ${tr('Tạm dừng')}</span>`}</div>
  </div>`,[[tr('Áp dụng'),()=>{
   loadingScore.stop()
   const oldQuality=s.quality // Language and HUD changes do not require a new renderer.
   for(const key of ['laps','difficulty','quality','crackedGlass','fpsLimit'])s[key]=+$(key).value
   if(mobile)for(const key of ['tiltSteering','tiltSensitivity','autoGas','autoFullscreen'])s[key]=+$(key).value
   s.hud=hudStyle($('dialog').querySelector('[name="hud"]:checked').value)
   s.language=setLanguage($('language').value)
   if(oldQuality!==s.quality)resize()
   tab(page)
   $('settings').focus({preventScroll:true})
  },'primary']])
  const updateHint=()=>{
   const fps=recommendedFPS(+$('quality').value)
   $('fpsHint').textContent=tr('Đề xuất cho máy này')+' · '+fps+' FPS'
  }
  $('quality').onchange=updateHint
  updateHint()
  $('language').value=s.language
  $('language').onchange=()=>{$('dialog').querySelector('.primary').textContent=$('language').value==='en'?'Apply':'Áp dụng'}
  attachMixer()
  $('dialog').querySelectorAll('.instrumentSample').forEach((sample,i)=>{
   const render=instrumentsHUD(sample,hudStyles[i],true)
   render({gear:4,speed:52,rpm:6240,throttle:.82,boost:.6},{gears:[0,1,2,3,4,5,6,7]},false)
  })
 }
 tab(0);audio.setVolumes(s);audio.mute(s.muted)
 return {next,tab,shop,unlock:()=>buy('unlock'),pickCar,focusCar,toggleMute,attachMixer,refreshPlayer(){tab(page);return changeCar()}}
}
