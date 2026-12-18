// Two isolated browser profiles use a real local Worker with ephemeral D1 and Durable Objects.
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {localBackend} from './cloudflare-local.mjs'

const backend=await localBackend('http://127.0.0.1:5288')
const server=await createServer({server:{host:'127.0.0.1',port:5288,strictPort:true},define:{
 'import.meta.env.VITE_APEX_API_URL':JSON.stringify(backend.url)
}})
await server.listen()
const errors=[],pages=[]
let browser
async function player(n){
 const page=await browser.newPage({viewport:{width:980,height:600}})
 pages.push(page)
 page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,250))})
 const email='pilot'+n+'@example.invalid'
 await page.goto(server.resolvedUrls.local[0]+'?qa&gl')
 await page.waitForFunction(()=>window.qa?.mode==='home',null,{timeout:60000})
 await page.evaluate(()=>{qa.settings.quality=0;qa.settings.muted=true})
 await page.click('#multiple')
 if(n===2)await page.click('#onlineTab1')
 await page.click('#toggleAuth')
 await page.fill('#loginEmail',email)
 await page.fill('#loginPass','test-only')
 await page.press('#loginPass','Enter')
 if(n===1){
  await page.click('#signOut')
  await page.fill('#loginEmail',email)
  await page.fill('#loginPass','test-only')
  await page.press('#loginPass','Enter')
 }
 await page.fill('#nickname','Pilot '+n)
 return page
}
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 const a=await player(1)
 for(const [width,height] of [[375,760],[768,420],[1024,640],[1366,768]]){
  await a.setViewportSize({width,height})
  const fits=await a.evaluate(()=>{
   const nav=document.querySelector('#multiple').getBoundingClientRect()
   const wallet=document.querySelector('#wallet').getBoundingClientRect()
   const d=document.querySelector('#online')
   return nav.right<=innerWidth&&(nav.right<=wallet.left||nav.top>=wallet.bottom)&&d.scrollWidth<=d.clientWidth
  })
  assert.ok(fits,'Menu overflow at '+width)
 }
 await a.setViewportSize({width:980,height:600})
 await a.selectOption('#onlineTrack','1')
 await a.selectOption('#onlineLaps','2')
 await a.fill('#roomPass','apex')
 await a.click('#online form button')
 const code=await a.innerText('.share strong')
 const b=await player(2)
 await b.fill('#roomCode',code.toLowerCase())
 await b.fill('#roomPass','wrong')
 await b.click('#online form button')
 await b.waitForFunction(()=>document.querySelector('#onlineStatus').textContent.includes('chưa đúng'))
 await b.fill('#roomPass','apex')
 await b.click('#online form button')
 await a.click('#launch',{timeout:15000})
 await Promise.all(pages.map(p=>p.waitForFunction(()=>qa.mode==='race',null,{timeout:90000})))
 assert.deepEqual(await b.evaluate(()=>[qa.race.track.id,qa.race.laps,qa.race.cars.length]),[1,2,2])
 await a.keyboard.press('Escape')
 await a.waitForSelector('#continueRace',{timeout:5000})
 await a.click('#continueRace')
 await a.keyboard.down('w')
 await b.waitForFunction(()=>qa.race.cars[1].distance>0)
 await a.keyboard.up('w')
 assert.match(await b.innerText('#goals'),/Pilot 1/i)
 console.log('Remote car moved')
 for(const p of pages){
  await p.evaluate(()=>Object.assign(qa.race.cars[0],{distance:qa.race.goal-.01,speed:30}))
  await p.waitForSelector('#backHome')
 }
 await a.waitForFunction(()=>document.querySelector('#onlineStatus').textContent.includes('Tất cả'))
 for(const p of pages){
  await p.click('#backHome')
  assert.deepEqual(await p.evaluate(()=>[qa.mode,qa.settings.track,qa.settings.laps]),['home',0,1])
 }
 await a.click('#go')
 await a.waitForFunction(()=>qa.mode==='count'||qa.mode==='race')
 assert.equal(await a.evaluate(()=>qa.race.cars.length),6)
 assert.deepEqual(errors,[])
 console.log('Two players, online results and return to solo OK')
} catch(e){
 for(const p of pages)console.log(await p.evaluate(()=>[window.qa?.mode,document.querySelector('#online')?.innerText,document.querySelector('#boot')?.innerText]))
 throw e
} finally{
 await browser?.close()
 await server.close()
 await backend.close()
}
