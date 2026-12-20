import {tr} from './i18n.js'
import {drivetrain} from './vehicleDynamics.js'
import {upgradeFactors,credits,missions} from './career.js'
import {achievements} from './achievements.js'

export const paths={
 cup:'M6 4h12v4a6 6 0 0 1-12 0ZM6 6H2q0 6 5 6M18 6h4q0 6-5 6M12 14v6M7 21h10',
 flag:'M4 21V4q4-2 8 0t8 0v10q-4 2-8 0t-8 0M8 4v5m4 1v4m4-9v5M4 9q4-2 8 0t8 0',
 tool:'M14 3a6 6 0 0 0-5 8l-7 7 4 4 7-7a6 6 0 0 0 8-6l-4 3-5-5 3-4Z',
 star:'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z',
 track:'M6 20c-4 0-5-3-3-7l4-9h12c4 0 4 6 0 7l-7 2-3 5q-1 2-3 2ZM9 4v4m3-4v4',
 drift:'M5 4h12l3 6H2ZM2 10v5h18v-5M5 12h2m8 0h2M7 15l-3 3 4 3m8-6-3 3 4 3',
 air:'M2 11l20-8-6 18-4-7-10-3ZM12 14 22 3M2 21l4-4m2 4 2-2',
 impact:'M4 2l7 5 5-5-1 7 7 1-6 4 4 7-8-5-6 6 1-8-5-2 5-3Z',
 garage:'M3 20V8l9-5 9 5v12M7 20V10h10v10M7 14h10M7 18h10',
 motor:'M2 10v7m0-4h3m0-5h11l2 4h3v6H10l-2-2H5ZM8 4h6m-3 0v4',
 speed:'M3 18a10 10 0 1 1 18 0ZM11 15l6-7M5 10l2 1m5-6v2m-2 8h3',
 crown:'M2 6l6 5 4-8 4 8 6-5-3 11H5ZM6 21h12',
 grip:'M7 3h10l4 18H3ZM7 8l4 3m6-3-4 3m-7 3 5 3m7-3-5 3',
 boost:'M14 2 4 14h7l-1 8 10-12h-7Z',
 check:'M5 12l5 5 9-10'
}
const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[id]+'"/></svg>'
const pad=n=>String(n).padStart(2,'0')
const progress=(n,max)=>'<span class="completion" style="--progress:'+100*n/max+'%"></span>'
export function honorsButton(button,bank){
 const all=achievements(bank),n=all.filter(a=>a.earned).length
 button.innerHTML=icon('cup')+'<span>'+tr('Tủ cúp')+'</span><b>'+n+'/'+all.length+'</b>'
 button.setAttribute('aria-label',tr('Tủ cúp')+' · '+tr('Thành tựu')+' '+n+'/'+all.length)
}
export function showAwards(dialog,bank){
 const all=achievements(bank),n=all.filter(a=>a.earned).length
 dialog.innerHTML='<div class="awardHead"><div><small>APEX RUSH　/　'+tr('Tủ cúp')+'</small><h3 id="awardTitle">'+tr('Thành tựu')+'</h3></div>'+
  '<div class="awardCount">'+icon('cup')+n+' / '+all.length+'</div><button aria-label="'+tr('Đóng')+'">×</button></div>'+
  '<div class="gallery"><div id="prizeGrid">'+all.map((a,i)=>
  '<button class="medal'+(a.earned?' earned':'')+'" aria-label="'+a.title+'" aria-pressed="false" data-prize="'+i+'"><span>'+pad(i+1)+'</span><b>'+a.title+'</b></button>').join('')+
  '</div><div id="prizeInfo" aria-live="polite"></div></div>'
 const slots=[...dialog.querySelectorAll('[data-prize]')]
 function select(i){
  const a=all[i]
  slots.forEach((s,j)=>s.setAttribute('aria-pressed',i===j))
  dialog.querySelector('#prizeInfo').innerHTML='<small>WS　/　'+pad(i+1)+'</small>'+icon(a.id)+
   '<h4>'+a.title+'</h4><p>'+a.description+'</p>'+progress(a.value,a.target)+
   '<div class="tally">'+(a.earned?icon('check')+tr('Đã đạt'):a.value+' / '+a.target)+'</div>'
 }
 slots.forEach((slot,i)=>{slot.onclick=slot.onfocus=()=>select(i)})
 dialog.querySelector('button').onclick=()=>dialog.close()
 select(Math.max(0,all.findIndex(a=>a.earned)))
 dialog.showModal()
}
export function awardNotice(list){
 return list.length?'<div role="status" class="awardNotice">'+icon('cup')+'<span>'+tr('Thành tựu mới')+' · '+list.map(a=>a.title).join(' · ')+'</span></div>':''
}
export function ratings(car,levels){
 const f=upgradeFactors(levels)
 const tune=drivetrain(car,0,1,levels)
 // All vehicles share the same stock nitro. Normalise thrust to max level.
 const boostBase=100/upgradeFactors({boost:3}).force
 const stats=[['speed','Tốc độ',car.speed,f.speed],['motor','Tăng tốc',car.accel,f.accel],
  ['grip','Độ bám',car.handling,f.handling],['boost','Nitro',boostBase,f.force]]
 return '<div class="specSheet"><div class="specHead"><span>'+tr('Chỉ số xe')+'</span><em title="'+tr('Tốc độ tối đa theo cấu hình')+'">'+Math.round(tune.top*3.6)+' km/h</em></div>'+
  '<div class="ratings">'+stats.map(([id,label,base,factor])=>{
   const score=Math.round(base*factor),stock=Math.round(base)
   return '<div>'+icon(id)+'<span>'+tr(label)+'</span><i style="--stock:'+stock+'%;--score:'+score+'%"></i><b>'+score+'</b><em>'+(score>stock?'+'+(score-stock):'')+'</em></div>'
  }).join('')+'</div></div>'
}
export function missionBoard(track,city,bank){
 const list=missions(track),stamps=bank.stamps[track],done=i=>stamps&(1<<i)
 const n=list.filter((_,i)=>done(i)).length
 return '<div class="eyebrow series"><b></b>'+tr('Nhiệm vụ')+'<em>'+pad(track+1)+' / 08</em></div>'+
  '<div class="choose"><button data-step="-1" aria-label="'+tr('Chặng trước')+'">‹</button><strong>'+city+'</strong><button data-step="1" aria-label="'+tr('Chặng sau')+'">›</button></div>'+
  '<div class="missionTotal">'+n+' / '+list.length+' '+tr('đã đạt')+progress(n,list.length)+'</div>'+
  list.map((g,i)=>'<div class="contract'+(done(i)?' completed':'')+'"><span>'+icon(done(i)?'check':['flag','drift','air','impact'][i])+'</span><div>'+g.title+'<small>'+(done(i)?tr('Đã đạt')+' · ':'')+g.target+'</small></div><b>+'+credits(g.pay)+'</b></div>').join('')+
  '<p class="aside">'+tr('Đạt lại nhiệm vụ trong mỗi cuộc đua đơn để nhận thêm CR.')+'</p>'+
  '<button class="choice" data-shop>'+tr('Nâng cấp xe')+' <small>'+credits(bank.balance)+'　❯</small></button>'
}
