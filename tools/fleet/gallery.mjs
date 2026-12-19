import {mkdir,writeFile,readFile} from 'node:fs/promises'
import specs from '../../src/fleet.json' with {type:'json'}
const out=new URL('../../evidence/fleet/',import.meta.url)
await mkdir(out,{recursive:true})
const labels=['Chéo sau phải','Chéo trước phải','Sau','Chéo sau trái','Chéo trước trái','Phải','Trái','Trước','Trên']
const views=[1,7,4,5,8,6,0,2,3]
const cards=await Promise.all(specs.map(async (s,i)=>{
 const files=[...views.map(v=>[v+'.jpg',labels[v]]),['garage.jpg','Garage'],['race.jpg','Đường đua']]
 if(!s.imported)files.push(['design.png','Bảng thiết kế'])
 if(s.key==='p1gtr')files.push(['doors.jpg','Cửa cánh bướm'])
 const slides=await Promise.all(files.map(async ([file,label])=>{
  const data=await readFile(new URL(s.key+'-'+file,out))
  return {label,url:'data:image/'+(file.endsWith('png')?'png':'jpeg')+';base64,'+data.toString('base64')}
 }))
 return {...s,slides}
}))
const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Apex Rush · Bộ sưu tập xe</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#080f1b;color:#f8f9ff;font:15px Arial,sans-serif}
main{margin:auto;max-width:1250px;padding:24px 4vw}nav,header,footer{display:flex;align-items:center;flex-wrap:wrap;gap:8px}header{justify-content:space-between;border-bottom:1px solid #28313d;padding-bottom:16px}b,h1{font-style:italic;font-weight:1000}b{font-size:22px}em{color:#e2ff2c}h1{font-size:clamp(26px,4vw,52px);margin:0}section{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;padding:22px 0 6px}p,small{color:#b8c9de;margin:0;line-height:1.6}button{font:inherit;cursor:pointer;border:1px solid #2a3649;background:#111b29;color:#ccd6e5;padding:9px 13px}button:hover,button:focus-visible{border-color:#e2ff2c}button[aria-pressed=true]{background:#dcfb29;color:#09111b}nav button{font-size:12px;font-weight:bold}img{width:100%;height:min(59vh,62vw);object-fit:contain;display:block}footer{justify-content:center;margin:14px 0}footer button{font-size:13px}#label{text-align:center;margin:6px 0;font-weight:bold}
</style><main><header><b>APEX<em>RUSH</em></b><nav></nav></header>
<section><h1></h1><p></p></section><img alt=""><div id="label"></div><footer></footer><small>Phím ← → đổi góc nhìn · Phím ↑ ↓ đổi xe · Bảng thiết kế là hình tham chiếu tạo trước khi dựng 3D.</small></main>
<script>
const cars=${JSON.stringify(cards)}
let car=0,view=0
function show(c,v){
 car=(c+cars.length)%cars.length
 const spec=cars[car],list=spec.slides
 view=(v+list.length)%list.length
 const s=list[view],img=document.querySelector('img')
 img.src=s.url
 img.alt=spec.name+' · '+s.label
 document.querySelector('h1').textContent=spec.name
 document.querySelector('p').textContent=[spec.length,spec.width,spec.roof].map(n=>n.toFixed(2)).join(' × ')+' m  ·  Chiều dài cơ sở '+spec.base.toFixed(2)+' m'
 document.querySelector('#label').textContent=s.label
 for(const [bar,data,index] of [['nav',cars,car],['footer',list,view]]){
  document.querySelector(bar).replaceChildren(...data.map((item,i)=>{
   const b=document.createElement('button')
   b.setAttribute('aria-pressed',i===index)
   b.textContent=item.name||item.label
   b.onclick=()=>item.name?show(i,Math.min(view,11)):show(car,i)
   return b
  }))
 }
}
document.onkeydown=event=>{
 const delta={ArrowRight:[0,1],ArrowLeft:[0,-1],ArrowUp:[-1,0],ArrowDown:[1,0]}[event.key]
 if(delta){event.preventDefault();show(car+delta[0],view+delta[1])}
}
show(0,0)
</script></html>`
await writeFile(new URL('Apex-Rush.html',out),html)
