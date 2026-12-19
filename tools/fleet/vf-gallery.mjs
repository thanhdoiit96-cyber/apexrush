import {chromium} from 'playwright-core'
import {readFile,writeFile,copyFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import roster from './sources/v-line/vinfast.json' with {type:'json'}
const models=roster.filter(s=>s.suv)
const dir=new URL('../../evidence/V-Line/',import.meta.url)
const out=path=>new URL(path,dir)
const names=['front','front-left','left','rear-left','rear','rear-right','right','front-right','top','cockpit']
const labels=['Trước','Chéo trước trái','Trái','Chéo sau trái','Sau','Chéo sau phải','Phải','Chéo trước phải','Trên']
const order=[1,0,7,2,8,6,3,4,5]
const pad=n=>String(n).padStart(2,'0')
const image=(n,i)=>'VF'+n+'/'+pad(i+1)+'-'+names[i]+'.png'
const tones=['GARNET','FJORD','PORCELAIN']
await mkdir(out('source/tools/fleet/sources/v-line/'),{recursive:true})
await mkdir(out('GLB/'),{recursive:true})
await copyFile(new URL('V-Line.md',import.meta.url),out('Prompts.md'))
for(const f of ['tools/fleet/sources/v-line/vinfast.json','tools/fleet/vf.py','tools/fleet/vf-gallery.mjs','tools/fleet/V-Line.md']){
 await copyFile(new URL('../../'+f,import.meta.url),out('source/'+f))
}
// Include a matched before/after viewer when earlier studio frames are available.
const previous=await Promise.all(models.map(({key})=>readFile(out('../vf-before/'+key+'.png')).catch(err=>{
 if(err.code!=='ENOENT')throw err
 return null
})))
const compare=previous.every(Boolean)
if(compare){
 await mkdir(out('before/'),{recursive:true})
 for(const {suv:n,key} of models)await writeFile(out('before/'+key+'.png'),previous[n-8])
}
const panels=[]
for(const s of models){
 const n=s.suv
 for(const suffix of ['','-low']){
  const name=s.key+suffix+'.glb'
  const source=await readFile(new URL('./sources/v-line/'+name,import.meta.url))
  // For general viewers, hide optional racing stripes and the accessory wing
  // on the default scene. Preserve the nodes for the game's customization UI.
  const offset=20+source.readUInt32LE(12)
  const doc=JSON.parse(source.toString('utf8',20,offset))
  const scene=doc.scenes[doc.scene??0]
  scene.nodes=scene.nodes.filter(i=>doc.nodes[i].extras?.finish!=='Stripe'&&doc.nodes[i].extras?.part!=='Wing')
  const text=Buffer.from(JSON.stringify(doc))
  const padding=Buffer.alloc((4-text.length%4)%4,32)
  const file=Buffer.concat([source.subarray(0,20),text,padding,source.subarray(offset)])
  file.writeUInt32LE(file.length,8)
  file.writeUInt32LE(text.length+padding.length,12)
  await writeFile(out('GLB/'+name),file)
 }
 const dims=[s.length,s.width,s.roof,s.base].map(v=>Math.round(1000*v))
 for(const i of [...order,9]){
  const file=await readFile(out(image(n,i)))
  assert.equal(file.readUInt32BE(16),1440)
  assert.equal(file.readUInt32BE(20),900)
 }
 const title='<div class="label"><i></i> APEX RUSH &nbsp; / &nbsp; V–LINE &nbsp; + &nbsp; '+tones[n-7]+'</div><h1>VF '+n+' <span>Concept</span></h1>'
 const meta=dims.map((d,j)=>'<div><small>'+['DÀI','RỘNG','CAO','CƠ SỞ'][j]+'</small><b>'+d+' <em>mm</em></b></div>').join('')
 const frames=order.map(i=>'<button class="tile" data-id="'+i+'"><img src="'+image(n,i)+'" alt="VF '+n+' · '+labels[i]+'"><footer><b>'+pad(i+1)+'</b>'+labels[i]+'<small>'+(i%2?'69 MM':'ORTHO')+'</small></footer></button>').join('')
 panels.push('<section id="vf'+n+'" style="--tone:'+s.color+'"><header><div>'+title+'</div><aside>'+meta+'</aside></header><main>'+frames+'</main></section>')
}
const html=`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Apex Rush · V–Line</title>
<style>
*{box-sizing:border-box}body{background:#0c1016;margin:0;color:#f1f5fa;font:15px Arial,sans-serif}
nav{display:flex;align-items:center;gap:12px;background:#151b24;flex-wrap:wrap;padding:16px 3vw}
a,button{color:inherit;background:none;border:0;cursor:pointer;text-decoration:none;font:inherit}
nav button,nav a{padding:8px 14px;border:1px solid #48505d}nav a:first-of-type{margin-left:auto}
button[aria-pressed=true],nav button:hover,nav a:hover{background:#d8f64a;color:#141922}
section{max-width:2100px;margin:auto;padding:2vw 2.4vw;background:#0c1016}
header,aside,footer,.label{display:flex;align-items:center}header{justify-content:space-between;gap:14px;margin-bottom:1.6vw}
.label{font-weight:bold;letter-spacing:.16em;color:#bdc8d5;font-size:clamp(10px,.87vw,17px)}
i{width:3vw;height:1vw;background:var(--tone);margin-right:1vw;transform:skew(-22deg)}
h1{font:italic 900 clamp(34px,4vw,88px)/1 Arial;margin:.55vw 0 0;letter-spacing:-.05em}h1 span{font-weight:400;color:#9ba9b9}
aside{gap:2vw}aside div{border-left:1px solid #495364;padding-left:1vw}small{color:#95a5b8;letter-spacing:.1em;font:600 clamp(9px,.77vw,15px) Arial}
aside b{display:block;font-size:clamp(15px,1.55vw,33px);margin-top:.5vw}em{font:normal .58em Arial;color:#b3c0cf}
main{display:grid;grid-template-columns:repeat(3,1fr);gap:.8vw}
.tile{background:#19212d;padding:0;text-align:left}.tile:hover{outline:2px solid #d8f64a}
img{width:100%;display:block}footer{padding:.66vw 1vw;gap:1vw;font-weight:600;font-size:clamp(12px,1.03vw,23px)}
footer b{color:#acbece;font:500 .93em Consolas}footer small{margin-left:auto}
dialog{background:#0e1520;color:white;border:1px solid #475162;padding:0;width:min(96vw,1440px);max-height:96vh}
dialog::backdrop{background:#060b11ee}dialog img{max-height:80vh;object-fit:contain}dialog footer{justify-content:space-between;padding:14px}
@media(max-width:730px){header{align-items:start;flex-direction:column;margin:18px 0}main{grid-template-columns:1fr 1fr;gap:8px}footer{padding:9px}footer small{display:none}aside{gap:5vw}nav a:first-of-type{margin-left:0}}
#comparison{margin:1vw auto;width:min(92vw,1250px);background:#151b24;padding:12px}
#comparison summary{padding:14px;color:#d8f64a;cursor:pointer}
#comparison figure{margin:0;position:relative;--cut:48%}
#comparison .old{position:absolute;inset:0;clip-path:inset(0 calc(100% - var(--cut)) 0 0)}
#comparison figure::after{position:absolute;top:0;bottom:0;left:var(--cut);content:"";width:2px;background:#ddff31}
#comparison input{width:100%;margin:12px 0;accent-color:#ddff31}
#comparison label{display:flex;gap:16px;align-items:center;padding:6px}
</style>
<nav><button>VF 8</button><button>VF 9</button><a href="Prompts.md">Prompt</a><a id="blend">Blender</a><a id="glb">GLB</a><a id="sheet">Bảng 9 góc</a><a id="cabin">Khoang lái</a><a id="drive">Trên đường đua</a></nav>
${panels.join('')}
${compare?'<details id="comparison"><summary>So sánh trước và sau ở cùng góc máy</summary><figure><img alt="Bản mới" id="after"><img class="old" alt="Bản cũ" id="before"></figure><label>Trước<input type="range" aria-label="Tỉ lệ ảnh cũ" value="48" min="0" max="100">Sau</label></details>':''}
<dialog><img alt=""><footer><button id="prev">←</button><a download id="original"></a><button id="next">→</button><button id="close">Đóng ×</button></footer></dialog>
<script>
const q=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],modal=q('dialog')
let current=0
function show(n){
 all('section').forEach((s,i)=>s.hidden=i+8!==n)
 all('nav button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i+8===n)))
 q('#blend').href='VF'+n+'/VF'+n+'.blend'
 q('#glb').href='GLB/vf'+n+'.glb'
 q('#sheet').href='VF'+n+'-sheet.jpg'
 q('#cabin').href='VF'+n+'/10-cockpit.png'
 q('#drive').href='game/vf'+n+'-driver.jpg'
 if(q('#comparison')){
  q('#before').src='before/vf'+n+'.png'
  q('#after').src='VF'+n+'/02-front-left.png'
  q('#comparison input').oninput=e=>q('#comparison figure').style.setProperty('--cut',e.target.value+'%')
 }
}
function view(i){
 current=(i+9)%9
 const src=q('section:not([hidden]) [data-id="'+current+'"] img')
 q('dialog img').src=q('#original').href=src.src
 q('#original').textContent=src.alt+'  ↓ PNG'
 if(!modal.open)modal.showModal()
}
all('nav button').forEach((b,i)=>b.onclick=()=>show(8+i))
all('.tile').forEach(b=>b.onclick=()=>view(+b.dataset.id))
q('#prev').onclick=()=>view(current-1)
q('#next').onclick=()=>view(current+1)
q('#close').onclick=()=>modal.close()
document.onkeydown=e=>{if(modal.open&&['ArrowLeft','ArrowRight'].includes(e.key))view(current+(e.key==='ArrowLeft'?-1:1))}
show(8)
</script></html>`
await writeFile(out('index.html'),html)
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await b.newPage({viewport:{width:2100,height:1700}})
 await p.goto(out('index.html').href)
 await p.evaluate(()=>Promise.all([...document.images].filter(img=>img.src).map(i=>i.decode())))
 for(const {suv:n} of models){
  await p.getByRole('button',{name:'VF '+n,exact:true}).click()
  if(compare){
   await p.locator('summary').click()
   await p.locator('#comparison input').press('ArrowRight')
   await p.evaluate(()=>Promise.all([document.getElementById('before').decode(),document.getElementById('after').decode()]))
   await p.locator('summary').click()
  }
  await p.mouse.move(2,2)
  await p.locator('#vf'+n).screenshot({path:'evidence/V-Line/VF'+n+'-sheet.jpg',quality:96})
  await p.locator('#vf'+n+' .tile').first().click()
  await p.keyboard.press('ArrowRight')
  assert.match(await p.locator('dialog img').getAttribute('src'),/03-left.png$/)
  await p.keyboard.press('Escape')
  for(const id of ['cabin','drive']){
   const url=await p.locator('#'+id).evaluate(a=>a.href)
   assert.ok(url.toLowerCase().includes('vf'+n))
   await p.evaluate(async url=>{const img=new Image();img.src=url;await img.decode()},url)
  }
 }
}finally{await b.close()}
