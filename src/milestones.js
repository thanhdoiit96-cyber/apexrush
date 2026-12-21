import {tr,decimal} from './i18n.js'
import {drivetrain} from './vehicleDynamics.js'
import {upgradeFactors,credits,missions,finishPay} from './career.js'
import {achievements,medalCount,medalTotal,shelfSize,finishes,driverTitles,awardValue} from './achievements.js'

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
 victory:'M4 21V11h5V4h6v10h5v7ZM9 11v10m6-7v7M11 8l1-1v4',
 hard:'M12 2 3 6v6q2 7 9 10 7-3 9-10V6ZM8 11l3 3 5-6',
 streak:'M3 6l6 6-6 6m6-12 6 6-6 6m6-12 6 6-6 6',
 clean:'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z',
 stock:'M4 4h16v16H4ZM8 9h8M8 15h8M10 7v4m4 2v4',
 reserve:'M13 3C10 8 6 11 6 15a6 6 0 0 0 12 0c0-4-4-8-5-12ZM3 3l18 18',
 slide:'M2 18h10a6 6 0 0 0 0-12H5m3-3L5 6l3 3M2 14h9',
 roll:'M3 12a9 9 0 1 0 3-7L3 8m0-5v5h5m0 4 4-3 4 3-4 3Z',
 shortcut:'M5 21V10l7-7 7 7v11M9 21v-6l6-6m-5 0h5v5',
 draft:'M3 6h12a2 2 0 1 0-2-2M2 12h17a2 2 0 1 0-2-2M5 18h10a2 2 0 1 1-2 2',
 rival:'M12 2v6m0 8v6M2 12h6m8 0h6M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0',
 variety:'M12 2 2 7l10 5 10-5ZM2 12l10 5 10-5M2 17l10 5 10-5',
 check:'M5 12l5 5 9-10'
}
const icon=id=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[id]+'"/></svg>'
const pad=n=>String(n).padStart(2,'0')
const progress=(n,max)=>'<span class="completion" style="--progress:'+100*n/max+'%"></span>'
export function honorsButton(button,bank){
 const all=achievements(bank),score=medalCount(all)+'/'+medalTotal(all)
 button.innerHTML=icon('cup')+'<span>'+tr('Tủ cúp')+'</span><b>'+score+'</b>'
 button.setAttribute('aria-label',tr('Tủ cúp')+' · '+tr('Thành tựu')+' '+score)
}
export function showAwards(dialog,bank){
 const all=achievements(bank),titles=driverTitles(all)
 const unlocked=titles.filter(t=>t.earned),pending=awardValue(all,bank.legacyRewards.awardCredits)-bank.awardCredits
 dialog.innerHTML='<div class="awardHead"><div><small>APEX RUSH　/　'+tr('Tủ cúp')+'</small><h3 id="awardTitle">'+tr('Thành tựu')+'</h3></div>'+
  '<div class="awardCount">'+icon('cup')+medalCount(all)+' / '+medalTotal(all)+'</div><button aria-label="'+tr('Đóng')+'">×</button></div>'+
  '<div class="shelves">'+['Sự nghiệp','Thử thách'].map((title,i)=>{
   const shelf=all.slice(i*shelfSize,(i+1)*shelfSize)
   return '<button data-shelf="'+i+'">'+tr(title)+' <b>'+medalCount(shelf)+'/'+medalTotal(shelf)+'</b></button>'
  }).join('')+'<button data-shelf="titles">'+tr('Danh hiệu')+' <b>'+unlocked.length+'/'+titles.length+'</b></button></div>'+
  '<div class="gallery"><div id="prizeGrid"></div><div id="prizeInfo"></div></div>'
 const grid=dialog.querySelector('#prizeGrid'),info=dialog.querySelector('#prizeInfo')
 const tabs=dialog.querySelectorAll('[data-shelf]')
 const numerals=['I','II','III','IV','V']
 function highlight(page){
  tabs.forEach((b,j)=>b.setAttribute('aria-pressed',j===page))
 }
 function showTitles(){
  highlight(2)
  grid.querySelectorAll('.medal').forEach(s=>s.setAttribute('aria-pressed',false))
  info.style.setProperty('--metal','#ffdf95')
  info.innerHTML='<div class="discipline">'+icon('crown')+'<div><small>'+tr('Danh hiệu')+'</small><h4>'+
   (unlocked.at(-1)?.title??tr('Tân binh'))+'</h4></div></div>'+
   '<div class="titleList">'+titles.map(t=>'<div class="'+(t.earned?'reached':'')+'"><span>'+t.title+
    '<small>'+(t.earned?'✓ ':'')+t.description+'</small></span><b>+'+credits(t.pay)+'</b></div>').join('')+'</div>'+
   '<div class="tierNote">'+(pending>0?'+'+credits(pending)+' · '+tr('Nhận khi về đích đua đơn hoặc mua trong Garage.') :
    tr('Mỗi bậc huy hiệu và danh hiệu tự động trả thưởng một lần.'))+'</div>'
 }
 function shelf(page){
  const list=all.slice(page*shelfSize,(page+1)*shelfSize)
  grid.dataset.shelf=page
  grid.innerHTML=list.map((a,i)=>
   '<button class="medal'+(a.earned?' earned':'')+'" aria-label="'+a.title+' '+a.level+'/5" aria-pressed="false" data-prize="'+i+'">'+
   '<span style="color:'+(finishes[a.level-1]??'#b8c9db')+'">'+(a.level?numerals[a.level-1]:pad(page*shelfSize+i+1))+'</span><b>'+a.title+'</b></button>').join('')
  const slots=[...grid.children]
  function select(i){
   highlight(page)
   const a=list[i]
   slots.forEach((s,j)=>s.setAttribute('aria-pressed',i===j))
   const extra=a.id==='streak'?tr('Chuỗi hiện tại')+' · '+bank.records.streak:
    a.id==='stock'?tr('Tắt nâng cấp trong Garage để đua bằng xe nguyên bản.'):''
   info.innerHTML='<div class="discipline">'+icon(a.id)+'<div><small>'+tr(page?'Thử thách':'Sự nghiệp')+'　/　'+a.level+' / 5</small><h4>'+a.title+'</h4></div></div>'+
    (page?'<div class="raceRule">'+tr('Đua đơn · Từ 2 vòng · Tiêu chuẩn hoặc Khó')+'</div>':'')+
    '<div class="tierRow" role="group" aria-label="'+tr('Cấp huy hiệu')+'">'+a.tiers.map((t,j)=>
     '<button aria-label="'+t.metal+(t.earned?' · '+tr('Đã đạt'):'')+'" data-tier="'+j+'" style="--metal:'+finishes[j]+'" class="'+(t.earned?'unlocked':'')+'">'+numerals[j]+'</button>'
    ).join('')+'</div><div class="tierDetail" aria-live="polite"></div>'+(extra?'<div class="tierNote">'+extra+'</div>':'')
   const buttons=info.querySelectorAll('[data-tier]')
   function inspect(j){
    buttons.forEach((b,k)=>b.setAttribute('aria-pressed',j===k))
    const tier=a.tiers[j]
    info.style.setProperty('--metal',finishes[j])
    const count=decimal(String(tier.value))+' / '+tier.target
    info.querySelector('.tierDetail').innerHTML='<div class="tally"><strong>'+tier.metal+' · +'+credits(tier.pay)+'</strong>'+
      (tier.earned?icon('check')+tr('Đã đạt'):count)+'</div>'+progress(tier.value,tier.target)+
      '<p>'+tier.description+'</p>'+(j>a.level?'<div class="tierNote">'+tr('Đạt bậc trước để mở khóa')+'</div>':'')
   }
   buttons.forEach((button,j)=>button.onclick=()=>inspect(j))
   inspect(Math.min(a.level,a.tiers.length-1))
  }
  slots.forEach((slot,i)=>{slot.onclick=slot.onfocus=()=>select(i)})
  const next=list.map((a,i)=>({i,fraction:a.level===a.tiers.length?-1:a.value/a.target}))
  select(next.reduce((best,v)=>v.fraction>best.fraction?v:best).i)
 }
 tabs.forEach((b,i)=>b.onclick=i===2?showTitles:()=>shelf(i))
 dialog.querySelector('button').onclick=()=>dialog.close()
 shelf(0)
 dialog.showModal()
}
export function awardNotice({earned,total,backpay}){
 const names=earned.map(a=>a.title+(a.metal?' · '+a.metal:''))
 if(backpay)names.push(tr('Thưởng các mốc cũ'))
 return '<div role="status" class="awardNotice">'+icon('cup')+'<span>+'+credits(total)+' · '+names.join(' · ')+'</span></div>'
}
// Keep earned medals in the result sheet after the entrance sequence.
export function raceAwards(list){
 if(!list.length)return ''
 return '<div class="awardNotice raceAwards" role="status" aria-live="polite">'+
  list.map((a,i)=>'<div class="unlock" style="--delay:'+(520+Math.min(1800,360*i))+'ms;--metal:'+(finishes[a.rank-1]??'#ffdf95')+'">'+
   '<div class="prizeSeal">'+icon(a.id==='title'?'crown':a.id)+'</div>'+
   '<div class="prizeCaption"><small>'+(a.id==='title'?tr('Danh hiệu mới'):tr('Mở khóa thành tựu')+' · '+a.metal)+' · +'+credits(a.pay)+'</small><strong>'+a.title+'</strong>'+
   '<span>'+a.description+'</span></div><div class="prizeCheck">'+icon('check')+'</div></div>').join('')+'</div>'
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
export function missionBoard(track,city,bank,laps,difficulty){
 const list=missions(track),stamps=bank.stamps[track],done=i=>stamps&(1<<i)
 const n=list.filter((_,i)=>done(i)).length
 return '<div class="eyebrow series"><b></b>'+tr('Nhiệm vụ')+'<em>'+pad(track+1)+' / '+pad(bank.stamps.length)+'</em></div>'+
  '<div class="choose"><button data-step="-1" aria-label="'+tr('Chặng trước')+'">‹</button><strong>'+city+'</strong><button data-step="1" aria-label="'+tr('Chặng sau')+'">›</button></div>'+
  '<div class="missionTotal">'+n+' / '+list.length+' '+tr('đã đạt')+progress(n,list.length)+'</div>'+
  list.map((g,i)=>'<div class="contract'+(done(i)?' completed':'')+'"><span>'+icon(done(i)?'check':['flag','drift','air','impact'][i])+'</span><div>'+g.title+'<small>'+(done(i)?tr('Đã đạt')+' · ':'')+g.target+'</small></div><b>+'+credits(g.pay)+'</b></div>').join('')+
  '<p class="aside">'+tr('Thưởng về đích')+' · '+credits(finishPay(6,laps,difficulty))+' – '+credits(finishPay(1,laps,difficulty))+
   '. '+tr('Đạt lại nhiệm vụ trong mỗi cuộc đua đơn để nhận thêm CR.')+'</p>'+
  '<button class="choice" data-shop>'+tr('Nâng cấp xe')+' <small>'+credits(bank.balance)+'　❯</small></button>'
}
