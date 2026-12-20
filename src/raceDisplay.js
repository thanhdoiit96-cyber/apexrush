import {recordKey} from './profile.js'
import {achievements,newAwards} from './achievements.js'
import {awardNotice} from './milestones.js'
import {tr} from './i18n.js'
import * as T from 'three/webgpu'
import {credits,missions,settle} from './career.js'
import {$,format,modal,settings,save} from './ui.js'
import {events} from './lighting.js'

let earned,receipt,record,saved,side,lastTick=-1,lastKills=0,alertUntil=0
const ease=x=>T.MathUtils.smoothstep(x,0,1)
const temp=new T.Vector3()
export function resetDisplay(){
 receipt=null;lastTick=-1;lastKills=alertUntil=0
 $('hud').classList.remove('coasting','wrecked')
 $('arrival').hidden=true
 $('goals').innerHTML=''
}
export function showProgress(race,p){
 if(receipt)return
 const tick=Math.floor(race.time*10)
 if(tick!==lastTick){
  lastTick=tick
  const goals=missions(race.track.id,p)
  const html=goals.map((g,i)=>'<div class="'+(g.ok&&i?'met':'')+'"><span>'+g.tag+'</span><b>'+(i?g.value+' / '+g.target:g.target)+'</b></div>').join('')
  if($('goals').innerHTML!==html)$('goals').innerHTML=html
 }
 if(p.kills>lastKills){alertUntil=race.time+1.65;lastKills=p.kills}
 $('hud').classList.toggle('wrecked',!!p.wreck)
 if(p.wreck){
  const left=Math.max(0,p.wreck.duration-p.wreck.age)
  $('message').textContent=(p.speed>1?tr('MẤT KIỂM SOÁT'):tr('HỒI SINH'))+'　'+left.toFixed(1)+' s'
 }else if(p.recovery>1.1)$('message').textContent=tr('ĐÃ HỒI SINH')
 else if(race.time<alertUntil)$('message').textContent=tr('PHÁ XE')+'　× '+lastKills
}
export function crossLine(race){
 const p=race.cars[0],track=race.track.id
 const before=achievements(settings.career)
 receipt=settle(settings.career,race)
 earned=newAwards(before,achievements(settings.career))
 const key=recordKey(track)
 record=!settings.best[key]||p.bestLap<settings.best[key]
 if(record)settings.best[key]=p.bestLap
 saved=save()
 side=p.offset>0?-1:1
 $('arrivalCity').textContent=events[track][0]+'　/　'+format(receipt.finishTime)
 $('arrivalRank').textContent=receipt.rank===1?tr('Chiến thắng'):tr('Về đích')+'　#'+receipt.rank
 $('arrivalPay').textContent='+'+credits(receipt.total)
 $('hud').classList.add('coasting')
 $('arrival').hidden=false
}
// Start in the live chase view. Sweep toward the wider side of the road,
// then hold a low three-quarter front view without crossing the barrier.
export function dolly(race,camera,aim,here,p){
 const t=race.coastTime
 const blend=ease(t/.82),arc=ease((t-.26)/3.11)
 const angle=arc*2.58*side
 const z=-Math.cos(angle)*(6.7-1.17*arc)
 const x=Math.sin(angle)*Math.min(5.1,race.track.width*.5-1.16)
 temp.copy(here.pos).addScaledVector(here.forward,z).addScaledVector(here.right,x)
 temp.y+=1.32+.71*(1-arc)+1.42*Math.sin(arc*Math.PI)+p.height
 camera.position.lerp(temp,blend)
 temp.copy(here.pos).addScaledVector(here.forward,.24)
 temp.y+=.69+p.height
 aim.lerp(temp,blend)
 camera.up.lerp(temp.set(0,1,0),blend)
 camera.lookAt(aim)
 return 53-15*arc
}
export function showResults(race,actions){
 const p=race.cars[0],r=receipt
 const standings=r.table.map(c=>'<div class="placing '+(c.id?'':'you')+'"><b>'+c.rank+'</b><span>'+(c.id?c.name:tr('BẠN'))+'</span><em>'+(c.time===null?'− '+c.gap+' m':format(c.time))+'</em></div>').join('')
 const list=r.goals.map(g=>'<div class="breakdown '+(g.ok?'met':'')+'"><div>'+g.title+'<small>'+g.value+' / '+g.target+'</small></div><b>'+(g.ok?'+'+credits(g.pay):'—')+'</b></div>').join('')
 const html='<div class="eyebrow">'+events[race.track.id][0]+' / '+(record?tr('Kỷ lục vòng mới'):tr('Kết quả'))+'</div>'+
  '<div class="summary"><h3>'+tr('Hạng')+' '+r.rank+' / 6</h3><strong>+'+credits(r.total)+'</strong></div>'+
  '<div class="boards"><div>'+standings+'<p>'+tr('Vòng tốt nhất')+'　'+format(p.bestLap)+'</p></div>'+
  '<div><div class="breakdown"><div>'+tr('Thưởng về đích')+'</div><b>+'+credits(r.base)+'</b></div>'+list+
  '<p>'+tr('Số dư')+'　'+credits(r.balance)+(saved?'':' · '+tr('Chưa lưu'))+'</p></div></div>'
 modal(html+awardNotice(earned),actions)
}
