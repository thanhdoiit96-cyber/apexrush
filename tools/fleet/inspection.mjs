import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {cars} from '../../src/cars.js'

const folder='evidence/detail/'+(process.argv.includes('before')?'before':'after')
await mkdir(folder,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:5260,hmr:false},configFile:false})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1080,height:540}})
 const errors=[],rows=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 const base=server.resolvedUrls.local[0]
 if(!process.argv.includes('before')){
  let release
  const hold=new Promise(resolve=>release=resolve)
  await page.route('**/vesper.glb',async route=>{await hold;await route.continue()})
  await page.goto(base,{waitUntil:'domcontentloaded'})
  await page.waitForFunction(()=>document.querySelector('#loadProgress').value===27)
  await page.locator('#boot img').evaluate(img=>img.decode())
  for(const [width,height,label] of [[1440,810,'launch'],[390,844,'mobile']]){
   await page.setViewportSize({width,height})
   await page.screenshot({path:'evidence/detail/'+label+'.jpg',quality:93})
  }
  await page.setViewportSize({width:1080,height:540})
  release()
  await page.locator('#boot').waitFor({state:'hidden'})
  await page.setViewportSize({width:1280,height:720})
  await page.click('[data-tab="1"]')
  for(const end of [-1,1,0]){
   await page.click('[data-end="'+end+'"]')
   await page.waitForTimeout(260)
   assert.equal(await page.getAttribute('#views [aria-pressed=true]','data-end'),String(end))
   if(end)await page.screenshot({path:'evidence/detail/garage-'+(end<0?'front':'rear')+'.jpg',quality:93})
  }
 }
 await page.goto(base+'tools/car-review.html?gpu')
 await page.waitForFunction(()=>window.review)
 for(const i of cars.keys()){
  for(const [side,angle] of [['front',9],['rear',10]]){
   const stat=await page.evaluate(([i,a])=>review(i,a),[i,angle])
   if(side==='front')rows.push(stat)
   await page.screenshot({path:folder+'/'+i+'-'+side+'.jpg',quality:94})
  }
 }
 await page.setViewportSize({width:960,height:100})
 for(let j=0,first=0;first<cars.length;j++,first+=4){
  await page.setContent('<style>body{margin:0;background:#090f19;color:white;font:700 13px Arial}img{width:480px;vertical-align:top}div{padding:6px 12px}</style>'+
   cars.slice(first,first+4).map((car,k)=>'<div>'+car.name+'</div>'+['front','rear'].map(s=>'<img src="'+base+folder+'/'+(first+k)+'-'+s+'.jpg">').join('')).join(''))
  await page.screenshot({path:folder+'/sheet-'+j+'.jpg',fullPage:true,quality:93})
 }
 if(!process.argv.includes('before')){
  const template=await readFile(new URL('compare.html',import.meta.url),'utf8')
  const path='evidence/detail/compare.html'
  await writeFile(path,template.replace('CAR_NAMES',JSON.stringify(cars.map(c=>c.name))))
  await page.goto(base+path)
  await page.selectOption('select',String(cars.length-1))
  await page.click('[data-side=rear]')
  await page.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(m=>m.decode())))
  assert.ok(await page.locator('img').last().evaluate((m,i)=>m.src.endsWith('after/'+i+'-rear.jpg'),cars.length-1))
 }
 console.table(rows)
 await writeFile(folder+'/render.json',JSON.stringify({rows,errors},null,2))
 assert.deepEqual(errors,[])
}finally{
 await browser?.close()
 await server.close()
}
