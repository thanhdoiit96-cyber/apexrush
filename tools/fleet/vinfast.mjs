import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {cars} from '../../src/cars.js'
const server=await createServer({server:{host:'127.0.0.1',port:5295,strictPort:true,hmr:false},configFile:false})
await server.listen()
let browser
try{
 await mkdir('evidence/fleet',{recursive:true})
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:820,height:468}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(server.resolvedUrls.local[0]+'tools/car-review.html?fallback')
 await page.waitForFunction(()=>window.review)
 for(const [index,s] of cars.entries()){
  if(!s.suv&&s.key!=='vf3'&&s.key!=='luxa')continue
  for(const v of [1,0,5,7,2]){
   const result=await page.evaluate(([i,v])=>review(i,v),[index,v])
   assert.equal(result.name,s.name)
   await page.screenshot({path:'evidence/fleet/'+s.key+'-'+v+'.jpg',quality:94})
  }
  console.log(s.name)
 }
 const base=server.resolvedUrls.local[0]+'evidence/fleet/'
 await page.setViewportSize({width:1200,height:1200})
 await page.setContent('<style>body{margin:0;background:#091021;font:italic bold 24px Arial;color:white}header{color:#deff35;padding:18px 24px;display:flex;justify-content:space-between}h2{margin:0;padding:8px 24px;font-size:21px}img{width:50%;vertical-align:top}</style><header>APEX RUSH <span>GARAGE / 13–16</span></header>'+
  cars.filter(s=>s.suv||s.key==='vf3'||s.key==='luxa').map(s=>'<h2>'+s.name+'</h2>'+[1,0].map(v=>'<img src="'+base+s.key+'-'+v+'.jpg">').join('')).join(''))
 await page.screenshot({path:'evidence/fleet/VinFast.jpg',quality:94,fullPage:true})
 assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
