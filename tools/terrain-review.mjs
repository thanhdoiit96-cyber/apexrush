// Build an offline review from real visual-profile captures. Keep captures
// and the generated report in the OS temporary directory, outside dist.
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {writeFile,readFile,readdir} from 'node:fs/promises'
import {createTrack} from '../src/tracks.js'
import {events} from '../src/lighting.js'

const root=tmpdir(),out=join(root,'apex-terrain.html')
const folder=tag=>join(root,'apex-'+tag)
const jpg=async(tag,file)=>'data:image/jpeg;base64,'+(await readFile(join(folder(tag),file))).toString('base64')
const frames=async(tag,id)=>{
 const files=(await readdir(folder(tag))).filter(f=>f.startsWith(id+'-')&&f.endsWith('.jpg'))
 return Promise.all(files.sort((a,b)=>a.localeCompare(b,'en',{numeric:true})).map(async name=>({
  d:parseInt(name.split('-')[1]),src:await jpg(tag,name)
 })))
}
const tracks=[]
for(const [id,[city,location,weather]] of events.entries()){
 const t=createTrack(id),heights=[],grades=[]
 let climb=0
 for(let d=0;d<t.length;d++){
  const g=t.grade(d)
  heights.push(t.sample(d).pos.y)
  grades.push(100*g/Math.sqrt(1-g*g))
  if(g>0)climb+=g
 }
 const min=Math.min(...heights),max=Math.max(...heights)
 const points=heights.map((v,i)=>i%12===0?i+','+(94-87*(v-min)/(max-min)).toFixed(1):'').filter(Boolean).join(' ')
 const current=await frames('road-final',id),prior=await frames('road-before',id)
 if(!current.length||!prior.length)throw Error('Missing visual-profile captures for '+city)
 const wheel={0:'driver-gl-0',2:'driver-2',7:'driver-7',10:'driver-gl'}[id]
 if(wheel){
  const src=await jpg(wheel,'1-wheel.jpg').catch(error=>{
   if(error.code!=='ENOENT')throw error
  })
  if(src)current.push({src,d:48,wheel:true})
 }
 tracks.push({city,location,weather,points,min:Math.round(min),max:Math.round(max),length:Math.round(t.length),
  up:Math.max(...grades).toFixed(1),down:Math.min(...grades).toFixed(1),climb:Math.round(climb),current,prior:prior[0]})
}
const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Apex Rush · Địa hình 11 đường đua</title><style>
*{box-sizing:border-box}body{background:#070e18;color:#edf6ff;margin:0;font:15px/1.45 system-ui,sans-serif}main{max-width:1190px;margin:auto;padding:22px}
header,nav,footer{display:flex;align-items:center;gap:8px;flex-wrap:wrap}header{justify-content:space-between;margin-bottom:18px}
header b{color:#77efd4;letter-spacing:2px;font-style:italic}small,footer{color:#91aabe;font-size:13px}
nav{margin-bottom:16px}button{font:inherit;font-size:14px;font-weight:600;background:#152334;color:#c4d6e7;border:1px solid #26374c;border-radius:7px;padding:8px 13px;cursor:pointer}
button:hover{border-color:#77efd4}button[aria-pressed=true]{background:#77efd4;border-color:#77efd4;color:#07191f}
article{display:grid;grid-template-columns: minmax(0,2.65fr) minmax(260px,1fr);gap:18px}img{width:100%;aspect-ratio:16/9;display:block;border-radius:10px;background:#102333}
aside{padding:18px;background:#0f1b2a;border-radius:10px;display:flex;flex-direction:column;justify-content:center}
h1{font-size:clamp(24px,2.3vw,34px);font-style:italic;line-height:1.2;margin:0 0 6px}
dl{display:grid;grid-template-columns:auto auto;margin:15px 0 0;gap:7px}dd{margin:0;color:#77efd4;text-align:right;font-variant-numeric:tabular-nums}svg{background:linear-gradient(transparent,#77efd411);margin:16px 0 4px;width:100%;height:92px}
footer{margin-top:10px}#angles{margin:14px 0 4px}p{margin:0;color:#aec5db}
@media(max-width:820px){article{grid-template-columns:1fr}main{padding:14px}button{font-size:13px;padding:6px 9px}}
</style><main><header><b>APEX RUSH</b><small>11 ĐƯỜNG ĐUA　 /　 ĐỊA HÌNH & ÁNH SÁNG</small></header>
<nav id="maps" aria-label="Đường đua"></nav><article><section><img id="view" alt=""><nav id="angles" aria-label="Góc chụp"></nav><small id="note"></small></section>
<aside><h1></h1><p></p><svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Trắc dọc đường đua"><polyline fill="none" stroke="#6ef2d0" vector-effect="non-scaling-stroke" stroke-width="2"/><circle r="3" fill="#ffbc67"/></svg>
<small>Cao độ dọc một vòng · Trục đứng tự điều chỉnh</small><dl></dl></aside></article>
<footer>Ảnh chụp trong game. Cao độ được thiết kế cho gameplay, tính bằng mét theo mốc riêng từng đường đua.</footer></main>
<script>
const tracks=${JSON.stringify(tracks)}
const el=s=>document.querySelector(s)
function choices(where,items,select){
 const bar=el(where)
 bar.replaceChildren()
 items.forEach((label,i)=>{
  const b=document.createElement('button')
  b.textContent=label
  b.onclick=()=>{for(const k of bar.children)k.setAttribute('aria-pressed',k===b);select(i)}
  bar.append(b)
 })
 bar.firstChild.click()
}
choices('#maps',tracks.map(t=>t.city),i=>{
 const t=tracks[i]
 el('h1').textContent=t.city
 el('p').textContent=t.location+' · '+t.weather
 el('dl').innerHTML=[['Một vòng',t.length+' m'],['Cao độ',t.min+' → '+t.max+' m'],['Tổng leo dốc',t.climb+' m'],['Dốc lên lớn nhất',t.up+'%'],['Dốc xuống lớn nhất',t.down+'%']].map(([label,x])=>'<dt>'+label+'</dt><dd>'+x+'</dd>').join('')
 el('svg').setAttribute('viewBox','0 0 '+t.length+' 100')
 const line=el('polyline')
 line.setAttribute('points',t.points)
 choices('#angles',[...t.current.map(c=>c.wheel?'Vô-lăng':c.d+' m'),'Trước nâng cấp'],j=>{
  const frame=t.current[j]||t.prior
  el('img').src=frame.src
  el('img').alt=t.city+' · '+frame.d+' m'
  const marker=el('circle')
  let lo=0,hi=line.getTotalLength()
  for(let k=0;k<16;k++){const mid=(lo+hi)/2;if(line.getPointAtLength(mid).x<frame.d)lo=mid;else hi=mid}
  const p=line.getPointAtLength(hi)
  marker.setAttribute('transform','translate('+p.x+' '+p.y+') scale('+(t.length/300)+' 1)')
  el('#note').textContent=(frame===t.prior?'Trước nâng cấp':'Bản mới')+' · Gần mốc '+frame.d+' m · '+(frame.wheel?'Camera người lái':'Camera đuổi theo xe')
 })
})
</script></html>`
await writeFile(out,html)
console.log(out)
