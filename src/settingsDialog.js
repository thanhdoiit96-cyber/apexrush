import {touchDevice,touchHelp,installHint} from './mobileControls.js'
import {tr,lapCount} from './i18n.js'
import {fpsLimits,ultraLow} from './framePacing.js'
import {hudStyles,instrumentsHUD} from './instruments.js'
import {loadingTracks} from './loadingTracks.js'
import {actions,bindings,bindingLabel,keyLabel,preferences,rebind,soundChannels} from './preferences.js'

const $=id=>document.getElementById(id)
const categories=[
 ['game','Trò chơi','M5 6h14l3 12h-4l-3-4H9l-3 4H2z M6 10h4 M8 8v4 M15 11h1 M18 9h1'],
 ['audio','Âm thanh','M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14'],
 ['graphics','Đồ họa','M2 4h20v13H2z M12 17v4 M7 21h10 M5 14l4-5 3 3 3-4 4 6'],
 ['controls','Điều khiển','M2 5h20v14H2z M5 9h1m3 0h1m3 0h1m3 0h1 M5 12h1m3 0h1m3 0h1m3 0h1 M8 15h8']
]
const descriptions=[
 'Giảm độ phân giải, tầm nhìn và hiệu ứng cho máy yếu.',
 'Ưu tiên FPS, tắt hiệu ứng hậu kỳ.',
 'Tự điều chỉnh độ phân giải, giữ bóng và hiệu ứng ánh sáng.',
 'Tăng chi tiết, bóng và phản xạ. Cần GPU mạnh.'
]

// The pause mixer writes live. The settings mixer edits a private preview.
export function mixer(s,change,score){
 const panel=document.createElement('div')
 panel.className='mixer'
 const shortcut=touchDevice()?'':' · '+bindingLabel(s.bindings.mute)
 panel.innerHTML=`<div class="mixerTitle"><b>${tr('Âm thanh')}</b>
  <label><input id="sound" type="checkbox"> ${tr('Tắt tiếng')}<span id="muteKey">${shortcut}</span></label></div>`+
  Object.entries(soundChannels).map(([key,label])=>`
   <div class="volumeLine"><label for="${key}">${tr(label)}</label>
   <input type="range" min="0" max="100" id="${key}" value="${s[key]}">
   <output for="${key}">${s[key]}%</output></div>`).join('')+
  `<a class="audioCredit" href="/engine-credits.txt" target="_blank" rel="noopener">${tr('Nguồn âm thanh động cơ')} ↗</a>`
 if(score){
  panel.insertAdjacentHTML('beforeend',`<div class="songPicker">
   <label for="loadingSong">${tr('Nhạc tải game')}</label>
   <a class="audioCredit" href="/music-credits.txt" target="_blank" rel="noopener">${tr('Nguồn nhạc')} ↗</a>
   <select id="loadingSong"><option value="auto">${tr('Luân phiên')}</option>
    ${loadingTracks.map(song=>`<option value="${song.id}">${song.title} · ${song.artist}</option>`).join('')}
   </select>
   <button id="previewSong" aria-pressed="false">▶  ${tr('Nghe thử')}</button>
  </div>`)
  $('panel-audio').append(panel)
  const picker=$('loadingSong'),preview=$('previewSong')
  picker.value=s.loadingSong
  preview.onclick=()=>score.preview(preview,s)
  picker.onchange=()=>{
   const playing=preview.getAttribute('aria-pressed')==='true'
   score.stop()
   s.loadingSong=picker.value
   if(playing)score.preview(preview,s)
  }
  score.refreshPreview(preview,s)
 }else if(touchDevice())$('dialog').append(panel)
 else $('dialog').querySelector('button').before(panel)
 const mute=$('sound')
 mute.checked=s.muted
 function sync(){
  s.muted=mute.checked
  score?.refreshPreview($('previewSong'),s)
  change?.()
 }
 mute.onchange=sync
 for(const key of Object.keys(soundChannels)){
  const slider=$(key)
  slider.oninput=()=>{
   s[key]=slider.valueAsNumber
   slider.nextElementSibling.textContent=s[key]+'%'
   if(key==='masterVolume'&&s[key]>0)mute.checked=false
   sync()
  }
 }
}

function keyboard(draft){
 const list=$('keyList'),hint=$('keyHint')
 const help=tr('Chọn phím để đổi. Phím đã dùng sẽ hoán đổi. Esc để hủy.')
 list.innerHTML=Object.entries(actions).map(([action,label])=>
  `<div><span>${tr(label)}</span>${draft.bindings[action].map((_,i)=>
   `<button data-action="${action}" data-index="${i}"></button>`).join('')}</div>`).join('')+
  `<div><span>${tr('Tạm dừng')}</span><kbd>Esc</kbd></div>`
 function refresh(){
  for(const key of list.querySelectorAll('button')){
   const {action,index}=key.dataset
   key.textContent=keyLabel(draft.bindings[action][index])
   key.setAttribute('aria-label',tr(actions[action])+' · '+key.textContent)
   key.setAttribute('aria-pressed',false)
  }
  if(!touchDevice())$('muteKey').textContent=' · '+bindingLabel(draft.bindings.mute)
  hint.textContent=help
 }
 for(const key of list.querySelectorAll('button')){
  key.onclick=()=>{
   key.focus({preventScroll:true})
   if(key.getAttribute('aria-pressed')==='true')return refresh()
   key.setAttribute('aria-pressed',true)
   key.textContent='…'
   hint.textContent=tr('Nhấn chữ, số, phím mũi tên, Shift hoặc Space.')
  }
  key.onblur=refresh
  key.onkeydown=e=>{
   if(key.getAttribute('aria-pressed')!=='true'||e.code==='Tab')return
   e.preventDefault()
   e.stopPropagation()
   if(e.repeat||e.ctrlKey||e.altKey||e.metaKey)return
   if(e.code==='Escape'||rebind(draft.bindings,key.dataset.action,+key.dataset.index,e.code))refresh()
  }
 }
 $('resetKeys').onclick=()=>{draft.bindings=bindings();refresh()}
 refresh()
}

export function openSettings({settings,modal,score,backend,recommendedFPS,apply,status}){
 let draft=preferences(settings),active=0
 const mobile=touchDevice()
 const field=(label,key,values,first=0)=>`<label class="settingField" for="${key}">${tr(label)}
  <select id="${key}" data-number>${values.map((v,i)=>`<option value="${i+first}">${tr(v)}</option>`).join('')}</select></label>`
 const fpsOptions=fpsLimits.map(value=>`<option value="${value}">${value===-1?tr('Tự động'):value===0?tr('Không giới hạn'):value+' FPS'}</option>`).join('')
 const names={classic:'Đồng hồ kép',compact:'Đồng hồ đơn',digital:'Điện tử'}
 function close(){
  score.stop()
  $('overlay').hidden=true
  $('home').inert=false
  $('settings').focus({preventScroll:true})
 }
 function draw(reset=false){
  const tiles=hudStyles.map(id=>`<label class="instrumentOption">
   <input type="radio" name="hud" value="${id}" ${draft.hud===id?'checked':''}>
   <span class="instrumentSample" aria-hidden="true"></span><span>${tr(names[id])}</span>
  </label>`).join('')
  $('home').inert=true
  modal(`<div class="settingsHead">
   <div><h3>${tr('Cài đặt')}</h3><small>${status}</small></div>
   <label for="language"><span>${tr('Ngôn ngữ')}</span><select id="language"><option value="vi" lang="vi">Tiếng Việt</option><option value="en" lang="en">English</option></select></label>
  </div>
  <div class="settingsTabs" role="tablist" aria-label="${tr('Cài đặt')}">
   ${categories.map(([id,label,path])=>`<button role="tab" id="tab-${id}" aria-controls="panel-${id}"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>${tr(label)}</button>`).join('')}
  </div>
  <div class="settingsBody">
   <div role="tabpanel" id="panel-game" aria-labelledby="tab-game">
    <div class="raceFields">
     ${field('Đối thủ','difficulty',['Dễ','Tiêu chuẩn','Khó'])}
     ${field('Số vòng','laps',[1,2,3].map(lapCount),1)}
     ${mobile?field('Toàn màn hình khi đua','autoFullscreen',['Tắt','Bật']):''}
    </div>
    <fieldset class="hudChoices"><legend>${tr('Đồng hồ HUD')}</legend><div>${tiles}</div></fieldset>
   </div>
   <div role="tabpanel" id="panel-audio" aria-labelledby="tab-audio"></div>
   <div role="tabpanel" id="panel-graphics" aria-labelledby="tab-graphics">
    <div class="raceFields">
     ${field('Đồ họa','quality',['Ultra Low','Hiệu năng','Cân bằng','Chi tiết cao'],ultraLow)}
     <p id="qualityHint"></p>
     <div><label class="settingField" for="fpsLimit">${tr('Giới hạn FPS')}
      <select id="fpsLimit" data-number aria-describedby="fpsHint">${fpsOptions}</select>
     </label><small id="fpsHint" aria-live="polite"></small></div>
     ${field('Nứt kính khi va chạm','crackedGlass',['Tắt','Bật'])}
    </div>
    <b class="graphicsDevice">${backend}</b>
   </div>
   <div role="tabpanel" id="panel-controls" aria-labelledby="tab-controls">
    ${mobile?`<div class="raceFields">${field('Cách lái','tiltSteering',['Chạm trái / phải','Nghiêng máy'])}
     ${field('Độ nhạy nghiêng','tiltSensitivity',['Thấp','Vừa','Cao'])}
     ${field('Ga tự động','autoGas',['Tắt','Bật'])}</div>
     <p>${tr(touchHelp)} ${installHint()}</p>`:''}
    <div class="keyHead"><b>${tr('Bàn phím')}</b><button id="resetKeys">${tr('Đặt lại phím')}</button></div>
    <p id="keyHint" aria-live="polite"></p><div id="keyList"></div>
   </div>
  </div>
  <div class="settingsActions">
   <button id="resetSettings">${tr('Khôi phục mặc định')}</button>
   <button id="cancelSettings">${tr('Hủy')}</button>
   <button class="primary" id="applySettings">${tr('Áp dụng')}</button>
  </div>`,[])
  const body=$('dialog').querySelector('.settingsBody')
  const tabs=categories.map(([id])=>$('tab-'+id))
  function select(index){
   active=index
   if(index!==1)score.stop()
   tabs.forEach((tab,i)=>{
    tab.setAttribute('aria-selected',index===i)
    tab.tabIndex=index===i?0:-1
    $(tab.getAttribute('aria-controls')).hidden=index!==i
   })
   tabs[index].focus({preventScroll:true})
   body.scrollTop=0
  }
  tabs.forEach((tab,i)=>{
   tab.onclick=()=>select(i)
   tab.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.code))return
    e.preventDefault()
    select(e.code==='Home'?0:e.code==='End'?tabs.length-1:(i+(e.code==='ArrowLeft'?-1:1)+tabs.length)%tabs.length)
   }
  })
  for(const input of body.querySelectorAll('[data-number]'))input.value=draft[input.id]
  function hint(){
   const q=+$('quality').value
   $('qualityHint').textContent=tr(descriptions[q-ultraLow])
   $('fpsHint').textContent=tr('Đề xuất cho máy này')+' · '+recommendedFPS(q)+' FPS'
  }
  $('quality').onchange=hint
  hint()
  $('language').value=draft.language
  $('language').onchange=()=>{$('applySettings').textContent=$('language').value==='en'?'Apply':'Áp dụng'}
  $('language').onchange()
  mixer(draft,null,score)
  const muteShortcut=e=>{
   if(!e.repeat&&draft.bindings.mute.includes(e.code)&&e.target.tagName!=='SELECT'&&e.target.type!=='range'){
    e.preventDefault()
    $('sound').click()
   }
  }
  $('panel-audio').onkeydown=muteShortcut
  $('tab-audio').addEventListener('keydown',e=>{
   if(!e.defaultPrevented&&e.code!=='Space')muteShortcut(e)
  })
  keyboard(draft)
  body.querySelectorAll('.instrumentSample').forEach((sample,i)=>{
   const render=instrumentsHUD(sample,hudStyles[i],true)
   render({gear:4,speed:52,rpm:6240,throttle:.82,boost:.6},{gears:[0,1,2,3,4,5,6,7]},false)
  })
  $('cancelSettings').onclick=close
  $('resetSettings').onclick=()=>{
   score.stop()
   draft=preferences()
   draw(true)
  }
  $('applySettings').onclick=()=>{
   for(const input of body.querySelectorAll('[data-number]'))draft[input.id]=+input.value
   draft.hud=body.querySelector('[name=hud]:checked').value
   draft.language=$('language').value
   close()
   apply(draft)
  }
  select(active)
  if(reset){
   $('dialog').querySelector('.settingsHead small').textContent=tr('Đã đặt lại. Nhấn Áp dụng để lưu.')
   $('resetSettings').focus({preventScroll:true})
  }
 }
 draw()
}
