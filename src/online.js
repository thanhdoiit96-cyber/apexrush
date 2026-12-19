import {tr,lapCount} from './i18n.js'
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
const message=e=>tr(errors[e.code]||errors[e.message]||errors.network)
const button=(id,text,style='secondary')=>'<button type="button" class="'+style+'" id="'+id+'">'+text+'</button>'
const submit=text=>'<button class="primary" type="submit">'+text+'</button>'
const note=text=>'<p class="aside">'+text+'</p>'
const input=(label,attrs)=>'<label>'+label+'<input '+attrs+'></label>'
const menuTabs=page=>'<div class="garageTabs">'+[tr('Tạo phòng'),tr('Vào phòng')].map((s,i)=>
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
  dialog.innerHTML='<div class="eyebrow"><b></b> '+tr('Chơi trực tuyến')+' <span>/</span> 02 – 04</div>'+
   '<h3>'+title+'</h3>'+body+'<div role="status" id="onlineStatus"></div>'+
   (back?button('exitOnline','×','closeOnline'):'')
  if(back){
   $('exitOnline').setAttribute('aria-label',tr('Đóng'))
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
  status(tr('Đang kết nối…'))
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
  title.textContent=events[r.track][0]+' · '+lapCount(r.laps)+' · '+r.count+'/4'
  detail.textContent=r.host+'  /  '+r.code
  join.textContent=tr('Vào ›')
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
    if(!rooms.length)list.textContent=tr('Chưa có phòng công khai còn chỗ. Bạn có thể tạo phòng hoặc nhập ID bên dưới.')
   }catch(e){
    if(!active()||busy)return
    if(e.message==='login'){user=null;entry();status(message(e));return}
    list.textContent=tr('Chưa tải được danh sách. Hãy làm mới hoặc nhập ID phòng.')
   }finally{
    refresh.disabled=false
    if(active())listTimer=setTimeout(refreshList,10000)
   }
  }
  refresh.onclick=refreshList
  list.textContent=tr('Đang tìm phòng…')
  listTimer=setTimeout(refreshList,0)
 }
 function entry(){
  if(!configured){
   show(tr('Đua cùng bạn'),menuTabs(page)+note(page?tr('Nhập ID và mật khẩu do chủ phòng chia sẻ.'):tr('Chọn đường đua, số vòng và mời bạn bằng ID phòng.'))+
    note(tr('Máy chủ Multiple chưa được cấu hình. Cần thêm VITE_APEX_API_URL trước khi build. Bạn vẫn có thể đua nhanh.')))
   tabs()
   return
  }
  if(!user)return auth(false)
  const track='<label>'+tr('Đường đua')+'<select id="onlineTrack">'+events.map(([a,b],i)=>'<option value="'+i+'">'+a+' · '+b+'</option>').join('')+'</select></label>'
  const laps='<label>'+tr('Số vòng')+'<select id="onlineLaps"><option>1</option><option>2</option><option>3</option></select></label>'
  const directory='<div class="roomBrowser"><div class="roomBar"><b>'+tr('Phòng còn chỗ')+'</b>'+button('refreshRooms',tr('↻ Làm mới'),'reloadRooms')+'</div><div id="available" aria-live="polite"></div></div>'
  show(tr('Đua cùng bạn'),menuTabs(page)+'<form>'+
   input(tr('Tên tay đua'),'id="nickname" required maxlength="18" autocomplete="nickname"')+
   (page?directory+'<div class="manualJoin">'+input(tr('ID phòng'),'id="roomCode" required maxlength="8" pattern="[a-fA-F0-9]{8}" placeholder="'+tr('Ví dụ 08AC41EF')+'" autocomplete="off"'):'<div class="trackOptions">'+track+laps+'</div>')+
   input(tr('Mật khẩu phòng'),'id="roomPass" type="password" maxlength="24" autocomplete="off" placeholder="'+(page?tr('Nếu phòng có mật khẩu'):tr('Tùy chọn'))+'"')+
   (page?'</div>':note(tr('Phòng không có mật khẩu sẽ xuất hiện trong danh sách Vào phòng. Đặt mật khẩu để giữ phòng riêng tư.')))+
   note(selectedCarLocked()?cars[settings.car].name+' '+tr('đang khóa. Hãy mở khóa hoặc chọn xe khác trong Garage.'):tr('Xe của bạn ·')+' '+cars[settings.car].name+'　/　'+tr('Đua không va chạm giữa các xe'))+submit(page?tr('Vào bằng ID'):tr('Tạo phòng'))+'</form>'+
   '<div class="identity"><span></span>'+button('signOut',tr('Đăng xuất'))+'</div>')
  tabs()
  dialog.querySelector('.identity span').textContent=user.email
  $('nickname').onchange=()=>{
   settings.nickname=$('nickname').value.trim()
   save()
  }
  $('nickname').value=nick||tr('Tay đua')+' '+user.id.slice(0,4).toUpperCase()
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
     status(tr('Hãy mở khóa')+' '+cars[settings.car].name+' '+tr('hoặc chọn xe khác trong Garage.'))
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
  show(register?tr('Đăng ký'):tr('Đăng nhập'),menuTabs(page)+note(tr('Dùng tài khoản để')+' '+(page?tr('vào phòng.'):tr('tạo phòng. Bạn có thể đặt mật khẩu riêng cho phòng.')))+
   '<form>'+input('Email','id="loginEmail" type="email" required autocomplete="email"')+
   input(tr('Mật khẩu tài khoản'),'id="loginPass" type="password" required minlength="8" maxlength="128" autocomplete="'+(register?'new':'current')+'" placeholder="'+tr('Tối thiểu 8 ký tự')+'"')+
   submit(register?tr('Tạo tài khoản'):tr('Đăng nhập'))+'</form>'+button('toggleAuth',register?tr('Đã có tài khoản · Đăng nhập'):tr('Chưa có tài khoản · Đăng ký')))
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
   name.textContent=p.name+(p.id===room.me?' · '+tr('Bạn'):'')+(p.id===room.host?' ★':'')
   info.textContent=p.retired?tr('Đã rời'):p.ms!==null?format(p.ms/1000):results?tr('Đang đua'):
    room.phase==='loading'?(p.ready?tr('Sẵn sàng'):tr('Đang tải…')):cars[p.car].name
   row.append(rank,name,info);list.append(row)
  })
  if($('launch'))$('launch').disabled=room.players.length<2||scheduled
 }
 function lobby(){
  const host=room.me===room.host
  show(tr('Phòng chờ'),'<div class="share"><div><small>'+tr('ID phòng')+(room.locked?' · '+tr('Có mật khẩu'):'')+'</small><strong>'+room.code+'</strong></div>'+button('copyCode',tr('Sao chép'))+'</div>'+
   note(events[room.track][0]+' · '+lapCount(room.laps)+'　/　'+tr('Tối đa 4 xe'))+'<div id="drivers"></div>'+
   (host?button('launch',tr('Bắt đầu đua'),'primary'):note(tr('Đang chờ chủ phòng bắt đầu…')))+button('leaveRoom',host?tr('Đóng phòng'):tr('Rời phòng')),null)
  $('copyCode').onclick=async()=>{
   try{await navigator.clipboard.writeText(room.code);status(tr('Đã sao chép ID phòng.'))}
   catch{status(tr('Hãy chọn và sao chép ID phòng ở trên.'))}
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
    status(complete?tr('Tất cả tay đua đã kết thúc.'):tr('Đang cập nhật kết quả…'))
    if(complete)return
   }else if(room.phase==='lobby'){
    roster()
   }else if(!live){
    show(tr('Chuẩn bị'),note(tr('Đang tải đường đua và kết nối các tay đua…'))+'<div id="drivers"></div>',null)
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
    status(tr('Đang thử kết nối lại…'))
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
   show(tr('Mất kết nối'),note(reason)+button('retryRoom',tr('Quay lại'),'primary'))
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
  header.textContent=live.connected?'ID　'+room.code:tr('Đang kết nối lại…')
  board.append(header)
  for(const c of [...race.cars].sort((a,b)=>a.rank-b.rank)){
   const row=document.createElement('div'),name=document.createElement('span'),gap=document.createElement('b')
   name.textContent=c.rank+'  '+c.name
   if(!c.id){row.className='met';gap.textContent=tr('Bạn')}
   else if(c.retired)gap.textContent=tr('Đã rời')
   else if(c.finished)gap.textContent=format(c.finishTime)
   else if(race.time>3&&(!c.sample||now-c.sample.at>3000))gap.textContent=tr('Mất tín hiệu')
   else {
    const delta=Math.round(c.distance-me.distance)
    gap.textContent=(delta>0?'+':'')+delta+' m'
   }
   row.append(name,gap);board.append(row)
  }
 }
 function finish(){
  ended=true
  show(tr('Kết quả'),note(events[room.track][0]+' · '+lapCount(room.laps)+'　/　'+tr('Thời gian máy chủ'))+
   '<div id="drivers"></div>'+button('backHome',tr('Về garage'),'primary'),null)
  $('backHome').disabled=true
  $('backHome').onclick=()=>leave()
  roster(true);status(tr('Đang ghi nhận thời gian…'))
  update('finish')
 }
 function confirmExit(){
  if(!started||ended)return
  if(dialog.open)return dialog.close()
  show(tr('Rời cuộc đua?'),note(tr('Đồng hồ và cuộc đua vẫn tiếp tục khi mở bảng này.'))+
   button('continueRace',tr('Tiếp tục'),'primary')+button('retire',tr('Rời cuộc đua')),null)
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
  show(tr('Đua cùng bạn'),note(tr('Đang kiểm tra tài khoản…')),null)
  try{
   await flushPlayer().catch(()=>{})
   const session=await api('session')
   if(!dialog.open)return
   await account(session)
   entry()
  }catch(e){show(tr('Đăng nhập'),note(message(e)))}
 }
 $('multiple').onclick=open
 return {finish,confirmExit,standings}
}
