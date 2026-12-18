import {events} from './lighting.js'
import {cars} from './cars.js'
import {switchPlayer,flushPlayer} from './player.js'
import {$,format,settings,selectedCarLocked,save} from './ui.js'
import {liveRace} from './liveRace.js'

import {api,configured,socketFor} from './cloudflare.js'
const errors={
 conflict:'Có bản lưu mới hơn trên thiết bị khác. Hãy tải lại trang.',
 car_locked:'Xe này chưa mở khóa trong tài khoản.',
 fields:'Kiểm tra thông tin nhập, tên tay đua và mật khẩu.',login:'Phiên đã hết hạn. Hãy đăng nhập lại.',
 password:'Mật khẩu phòng chưa đúng.',closed:'Phòng không tồn tại, đã đóng hoặc hết thời gian kết nối.',
 locked:'Phòng đã bắt đầu đua.',duplicate:'Bạn đã ở trong phòng này trên một cửa sổ khác.',
 full:'Phòng đã đủ 4 người.',alone:'Chờ ít nhất một người khác tham gia.',host:'Chỉ chủ phòng được bắt đầu.',
 limit:'Thao tác quá nhanh. Hãy chờ một phút.',realtime:'Không kết nối được kênh đua. Kiểm tra mạng và thử lại.',
 invalid_credentials:'Email hoặc mật khẩu chưa đúng.',
 user_already_exists:'Email đã đăng ký. Hãy đăng nhập.',
 network:'Không thể kết nối máy chủ. Kiểm tra mạng và địa chỉ Cloudflare Worker.'
}
const message=e=>errors[e.code]||errors[e.message]||errors.network
const button=(id,text,style='secondary')=>'<button type="button" class="'+style+'" id="'+id+'">'+text+'</button>'
const submit=text=>'<button class="primary" type="submit">'+text+'</button>'
const note=text=>'<p class="aside">'+text+'</p>'
const input=(label,attrs)=>'<label>'+label+'<input '+attrs+'></label>'
const menuTabs=page=>'<div class="garageTabs">'+['Tạo phòng','Join'].map((s,i)=>
 '<button type="button" aria-pressed="'+(page===i)+'" id="onlineTab'+i+'">'+s+'</button>').join('')+'</div>'

export function setupOnline(game){
 const dialog=$('online')
 let user,page=0,nick='',room,live,timer,busy=false,started=false,ended=false,loaded=false
 let requestId=0,lastSuccess=0,scheduled=false,listTimer
 async function account(session){
  user=session?.user
  if(switchPlayer(settings,session))await game.refreshPlayer()
  nick=settings.nickname||''
 }
 function show(title,body,back=close){
  clearTimeout(listTimer)
  dialog.innerHTML='<div class="eyebrow"><b></b> Multiple <span>/</span> 02 – 04</div>'+
   '<h3>'+title+'</h3>'+body+'<div role="status" id="onlineStatus"></div>'+
   (back?button('exitOnline','×','closeOnline'):'')
  if(back){
   $('exitOnline').setAttribute('aria-label','Đóng')
   $('exitOnline').onclick=back
  }
  if(!dialog.open)dialog.showModal()
 }
 function close(){
  if(busy)return
  dialog.close()
  clearTimeout(listTimer)
  dialog.replaceChildren()
 }
 function status(text){if($('onlineStatus'))$('onlineStatus').textContent=text}
 async function submitOnce(task){
  if(busy)return
  busy=true
  const controls=[...dialog.querySelectorAll('button:enabled')]
  controls.forEach(b=>b.disabled=true)
  status('Đang kết nối…')
  try{await task()}catch(e){if(e.message==='login'){user=null;entry()}status(message(e))}
  finally{busy=false;controls.forEach(b=>b.disabled=false)}
 }
 function tabs(){
  for(const i of [0,1])$('onlineTab'+i).onclick=()=>{
   if(busy)return
   if($('nickname'))nick=$('nickname').value.trim()
   page=i;entry()
  }
 }
 function roomCard(r){
  const card=document.createElement('button')
  card.type='button';card.className='openRoom';card.dataset.room=r.code
  const title=document.createElement('b'),detail=document.createElement('span'),join=document.createElement('strong')
  title.textContent=events[r.track][0]+' · '+r.laps+' vòng · '+r.count+'/4'
  detail.textContent=r.host+'  /  '+r.code
  join.textContent='Vào ›'
  card.append(title,detail,join)
  card.onclick=()=>{
   if(busy||!$('nickname').reportValidity())return
   $('roomCode').value=r.code
   $('roomPass').value=''
   $('roomCode').form.requestSubmit()
  }
  return card
 }
 function roomDirectory(){
  const list=$('available'),refresh=$('refreshRooms')
  const active=()=>list.isConnected&&dialog.open&&!room
  async function refreshList(){
   if(!active())return
   clearTimeout(listTimer)
   try{
    if(busy||document.hidden)return
    refresh.disabled=true
    const {rooms}=await api('list')
    if(!active()||busy)return
    list.replaceChildren(...rooms.map(roomCard))
    if(!rooms.length)list.textContent='Chưa có phòng công khai còn chỗ. Bạn có thể tạo phòng hoặc nhập ID bên dưới.'
   }catch(e){
    if(!active()||busy)return
    if(e.message==='login'){user=null;entry();status(message(e));return}
    list.textContent='Chưa tải được danh sách. Hãy làm mới hoặc nhập ID phòng.'
   }finally{
    refresh.disabled=false
    if(active())listTimer=setTimeout(refreshList,10000)
   }
  }
  refresh.onclick=refreshList
  list.textContent='Đang tìm phòng…'
  listTimer=setTimeout(refreshList,0)
 }
 function entry(){
  if(!configured){
   show('Đua cùng bạn',menuTabs(page)+note(page?'Nhập ID và mật khẩu do chủ phòng chia sẻ.':'Chọn đường đua, số vòng và mời bạn bằng ID phòng.')+
    note('Máy chủ Multiple chưa được cấu hình. Cần thêm VITE_APEX_API_URL trước khi build. Bạn vẫn có thể đua nhanh.'))
   tabs()
   return
  }
  if(!user)return auth(false)
  const track='<label>Đường đua<select id="onlineTrack">'+events.map(([a,b],i)=>'<option value="'+i+'">'+a+' · '+b+'</option>').join('')+'</select></label>'
  const laps='<label>Số vòng<select id="onlineLaps"><option>1</option><option>2</option><option>3</option></select></label>'
  const directory='<div class="roomBrowser"><div class="roomBar"><b>Phòng còn chỗ</b>'+button('refreshRooms','↻ Làm mới','reloadRooms')+'</div><div id="available" aria-live="polite"></div></div>'
  show('Đua cùng bạn',menuTabs(page)+'<form>'+
   input('Tên tay đua','id="nickname" required maxlength="18" autocomplete="nickname"')+
   (page?directory+'<div class="manualJoin">'+input('ID phòng','id="roomCode" required maxlength="8" pattern="[a-fA-F0-9]{8}" placeholder="Ví dụ 08AC41EF" autocomplete="off"'):'<div class="trackOptions">'+track+laps+'</div>')+
   input('Mật khẩu phòng','id="roomPass" type="password" maxlength="24" autocomplete="off" placeholder="'+(page?'Nếu phòng có mật khẩu':'Tùy chọn')+'"')+
   (page?'</div>':note('Phòng không có mật khẩu sẽ xuất hiện trong danh sách Join. Đặt mật khẩu để giữ phòng riêng tư.'))+
   note(selectedCarLocked()?cars[settings.car].name+' đang khóa. Hãy mở khóa hoặc chọn xe khác trong Garage.':'Xe của bạn · '+cars[settings.car].name+'　/　Đua không va chạm giữa các xe')+submit(page?'Vào bằng ID':'Tạo phòng')+'</form>'+
   '<div class="identity"><span></span>'+button('signOut','Đăng xuất')+'</div>')
  tabs()
  dialog.querySelector('.identity span').textContent=user.email
  $('nickname').onchange=()=>{
   settings.nickname=$('nickname').value.trim()
   save()
  }
  $('nickname').value=nick||'Tay đua '+user.id.slice(0,4).toUpperCase()
  if(!page){$('onlineTrack').value=settings.track;$('onlineLaps').value=settings.laps}
  else roomDirectory()
  $('signOut').onclick=()=>submitOnce(async()=>{
   await flushPlayer().catch(()=>{})
   await api('logout')
   await account(null)
   entry()
  })
  dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   submitOnce(async()=>{
    if(selectedCarLocked()){
     status('Hãy mở khóa '+cars[settings.car].name+' hoặc chọn xe khác trong Garage.')
     return
    }
    nick=$('nickname').value.trim()
    settings.nickname=nick
    save()
    await flushPlayer()
    const result=await rpc(page?'join':'create',{
     listed:!page&&!$('roomPass').value,
     room_code:page?$('roomCode').value.trim().toUpperCase():'',
     circuit:page?0:+$('onlineTrack').value,lap_count:page?1:+$('onlineLaps').value,
     alias_name:nick,passphrase:$('roomPass').value,model:settings.car,paint:settings.tune.color
    })
    room=result;lastSuccess=performance.now()
    lobby();schedule()
   })
  }
 }
 function auth(register){
  show(register?'Đăng ký':'Đăng nhập',menuTabs(page)+note('Dùng tài khoản để '+(page?'vào phòng.':'tạo phòng. Bạn có thể đặt mật khẩu riêng cho phòng.'))+
   '<form>'+input('Email','id="loginEmail" type="email" required autocomplete="email"')+
   input('Mật khẩu tài khoản','id="loginPass" type="password" required minlength="8" maxlength="128" autocomplete="'+(register?'new':'current')+'" placeholder="Tối thiểu 8 ký tự"')+
   submit(register?'Tạo tài khoản':'Đăng nhập')+'</form>'+button('toggleAuth',register?'Đã có tài khoản · Đăng nhập':'Chưa có tài khoản · Đăng ký'))
  tabs()
  $('toggleAuth').onclick=()=>auth(!register)
  dialog.querySelector('form').onsubmit=e=>{
   e.preventDefault()
   submitOnce(async()=>{
    const credentials={email:$('loginEmail').value.trim(),password:$('loginPass').value}
    const data=await api(register?'signup':'login',credentials)
    await account(data)
    entry()
   })
  }
 }
 async function rpc(action,params={}){
  const sent=performance.now()
  const data=await api(action,{room_code:room?.code||'',...params})
  // Anchor the shared countdown on a monotonic clock, compensating for round trip time.
  if(data.untilStart!=null)data.goAt=(sent+performance.now())/2+Number(data.untilStart)
  return data
 }
 function roster(results=false){
  const list=$('drivers')
  list.replaceChildren()
  const drivers=[...room.players]
  if(results)drivers.sort((a,b)=>(a.ms??Infinity)-(b.ms??Infinity))
  drivers.forEach((p,i)=>{
   const row=document.createElement('div')
   row.className='placing'+(p.id===room.me?' you':'')
   const rank=document.createElement('b'),name=document.createElement('span'),info=document.createElement('em')
   rank.textContent=results&&p.ms===null?'–':i+1
   name.textContent=p.name+(p.id===room.me?' · Bạn':'')+(p.id===room.host?' ★':'')
   info.textContent=p.retired?'Đã rời':p.ms!==null?format(p.ms/1000):results?'Đang đua':
    room.phase==='loading'?(p.ready?'Sẵn sàng':'Đang tải…'):cars[p.car].name
   row.append(rank,name,info);list.append(row)
  })
  if($('launch'))$('launch').disabled=room.players.length<2||scheduled
 }
 function lobby(){
  const host=room.me===room.host
  show('Phòng chờ','<div class="share"><div><small>ID phòng'+(room.locked?' · Có mật khẩu':'')+'</small><strong>'+room.code+'</strong></div>'+button('copyCode','Sao chép')+'</div>'+
   note(events[room.track][0]+' · '+room.laps+' vòng　/　Tối đa 4 xe')+'<div id="drivers"></div>'+
   (host?button('launch','Bắt đầu đua','primary'):note('Đang chờ chủ phòng bắt đầu…'))+button('leaveRoom',host?'Đóng phòng':'Rời phòng'),null)
  $('copyCode').onclick=async()=>{
   try{await navigator.clipboard.writeText(room.code);status('Đã sao chép ID phòng.')}
   catch{status('Hãy chọn và sao chép ID phòng ở trên.')}
  }
  if(host)$('launch').onclick=()=>update('start')
  $('leaveRoom').onclick=()=>leave()
  roster()
 }
 function schedule(){
  clearTimeout(timer)
  if(room)timer=setTimeout(()=>update('poll'),room.phase==='loading'?700:started&&!ended?3500:1500)
 }
 async function update(action){
  if(!room)return
  if(scheduled&&action==='poll')return
  const id=++requestId
  scheduled=true
  clearTimeout(timer)
  if($('launch'))$('launch').disabled=true
  try{
   const result=await rpc(action)
   if(id!==requestId)return
   room=result;lastSuccess=performance.now()
   live?.sync(room.players)
   if(ended){
    roster(true)
    $('backHome').disabled=false
    const complete=room.players.every(p=>p.ms!==null||p.retired)
    status(complete?'Tất cả tay đua đã kết thúc.':'Đang cập nhật kết quả…')
    if(complete)return
   }else if(room.phase==='lobby'){
    roster()
   }else if(!live){
    show('Chuẩn bị',note('Đang tải đường đua và kết nối các tay đua…')+'<div id="drivers"></div>',null)
    roster()
    live=liveRace(socketFor,room)
    await live.connect()
    if(id!==requestId)return
    await game.load(room,live)
    loaded=true
    return update('ready')
   }else if(!started&&room.phase==='race'){
    started=true
    dialog.close()
    game.begin(room.goAt)
   }else if(!started)roster()
  }catch(e){
   if(id!==requestId)return
   if(['alone','host'].includes(e.message)){status(message(e))}
   else if(e.message==='login'||e.message==='closed'||e.message==='realtime'||(live&&!loaded)||performance.now()-lastSuccess>18000){
    if(e.message==='login')user=null
    leave(message(e));return
   }else{
    status('Đang thử kết nối lại…')
    timer=setTimeout(()=>update(action),1500)
    return
   }
  }finally{
   if(id===requestId){
    scheduled=false
    if($('launch'))$('launch').disabled=room.players.length<2
   }
  }
  if(id===requestId)schedule()
 }
 function leave(reason){
  if(!room)return
  requestId++;clearTimeout(timer)
  rpc('leave').catch(()=>{})
  live?.close()
  if(live)game.home()
  room=live=null;started=loaded=ended=scheduled=false
  dialog.close()
  if(reason){
   show('Mất kết nối',note(reason)+button('retryRoom','Quay lại','primary'))
   $('retryRoom').onclick=entry
  }
 }
 let lastBoard=0
 function standings(race){
  const now=performance.now()
  if(now-lastBoard<150)return
  lastBoard=now
  const board=$('goals'),me=race.cars[0]
  board.replaceChildren()
  const header=document.createElement('small')
  header.textContent=live.connected?'ID　'+room.code:'Đang kết nối lại…'
  board.append(header)
  for(const c of [...race.cars].sort((a,b)=>a.rank-b.rank)){
   const row=document.createElement('div'),name=document.createElement('span'),gap=document.createElement('b')
   name.textContent=c.rank+'  '+c.name
   if(!c.id){row.className='met';gap.textContent='Bạn'}
   else if(c.retired)gap.textContent='Đã rời'
   else if(c.finished)gap.textContent=format(c.finishTime)
   else if(race.time>3&&(!c.sample||now-c.sample.at>3000))gap.textContent='Mất tín hiệu'
   else {
    const delta=Math.round(c.distance-me.distance)
    gap.textContent=(delta>0?'+':'')+delta+' m'
   }
   row.append(name,gap);board.append(row)
  }
 }
 function finish(){
  ended=true
  show('Kết quả',note(events[room.track][0]+' · '+room.laps+' vòng　/　Thời gian máy chủ')+
   '<div id="drivers"></div>'+button('backHome','Về garage','primary'),null)
  $('backHome').disabled=true
  $('backHome').onclick=()=>leave()
  roster(true);status('Đang ghi nhận thời gian…')
  update('finish')
 }
 function confirmExit(){
  if(!started||ended)return
  if(dialog.open)return dialog.close()
  show('Rời cuộc đua?',note('Đồng hồ và cuộc đua vẫn tiếp tục khi mở bảng này.')+
   button('continueRace','Tiếp tục','primary')+button('retire','Rời cuộc đua'),null)
  $('continueRace').onclick=()=>dialog.close()
  $('retire').onclick=()=>leave()
 }
 dialog.oncancel=e=>{
  e.preventDefault()
  if(!room)close()
  else if(started&&!ended)confirmExit()
 }
 async function open(){
  if(busy||room)return
  if(!configured)return entry()
  show('Đua cùng bạn',note('Đang kiểm tra tài khoản…'),null)
  try{
   await flushPlayer().catch(()=>{})
   const session=await api('session')
   if(!dialog.open)return
   await account(session)
   entry()
  }catch(e){show('Đăng nhập',note(message(e)))}
 }
 $('multiple').onclick=open
 return {finish,confirmExit,standings}
}
