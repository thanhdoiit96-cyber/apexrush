// Two isolated browser profiles use a real local Worker with ephemeral D1 and Durable Objects.
import {prices} from '../src/career.js'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {gameProxy} from '../vite.config.js'
import {localBackend} from './cloudflare-local.mjs'

const backend=await localBackend('http://127.0.0.1:5288')
const server=await createServer({server:{host:'127.0.0.1',port:5288,strictPort:true,hmr:false,proxy:gameProxy(backend.url)},define:{
 'import.meta.env.VITE_APEX_API_URL':JSON.stringify(backend.url)
}})
await server.listen()
const errors=[],pages=[]
let browser
async function player(n,invitation,join){
 const page=await browser.newPage({viewport:{width:980,height:600}})
 pages.push(page)
 page.on('pageerror',e=>{errors.push(String(e));console.error(e)})
 page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,250))})
 const email='pilot'+n+'@example.invalid'
 await page.goto((join?join+'&':server.resolvedUrls.local[0]+'?')+'qa&gl'+(invitation?'&ref='+invitation:''))
 await page.waitForFunction(()=>window.qa?.mode==='home',null,{timeout:60000})
 await page.evaluate(()=>{qa.settings.quality=0;qa.settings.muted=true})
 if(!join)await page.click(n===1?'#account':'#multiple')
 await page.waitForSelector('#loginEmail')
 assert.equal(await page.locator('#onlineTab1').count(),0)
 await page.click('#toggleAuth')
 await page.fill('#loginEmail',email)
 await page.fill('#loginPass','test-only')
 await page.press('#loginPass','Enter')
 if(n===1){
  await page.waitForSelector('#online',{state:'hidden'})
  await page.click('#settings')
  await page.selectOption('#laps','3')
  await page.click('#applySettings')
  await page.click('#account')
  await page.click('#signOut')
  await page.waitForSelector('#loginEmail')
  assert.equal(await page.evaluate(()=>qa.settings.laps),2)
  await page.fill('#loginEmail',email)
  await page.fill('#loginPass','test-only')
  await page.press('#loginPass','Enter')
  await page.waitForSelector('#online',{state:'hidden'})
  assert.equal(await page.evaluate(()=>qa.settings.laps),3)
  await page.click('#multiple')
 }else if(!join)await page.click('#onlineTab1')
 await page.fill('#nickname','Pilot '+n)
 return page
}
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding']})
 const first=await player(1)
 await first.click('#exitOnline')
 await first.click('[data-tab="1"]')
 // Earn enough for the VF 9 on the local test account.
 await first.evaluate(balance=>{
  Object.assign(qa.settings.career,{balance,races:32})
  Object.assign(qa.settings.career.records,{laps:64,wins:12,hard:4,streak:3,bestStreak:6,rolls:7})
 },prices[15]+300)
 await first.click('#pickCar')
 await first.click('[data-car="15"]')
 await first.click('#go')
 await first.click('#dialog .primary')
 await first.click('#multiple')
 await first.fill('#nickname','Pilot 1')
 await first.click('#exitOnline')
 await first.click('#multiple')
 await first.waitForSelector('#nickname')
 const state=await first.context().storageState()
 state.origins=[] // Exercise recovery from D1 with a cookie and no cached settings.
 const cookie=state.cookies.find(c=>c.name==='apex_session')
 assert.ok(cookie?.httpOnly&&cookie.expires>Date.now()/1000+29*86400)
 await first.context().close()
 const a=await browser.newPage({viewport:{width:980,height:600},storageState:state})
 pages[0]=a
 await a.addInitScript(()=>{
  window.raceSockets=[]
  window.WebSocket=class extends WebSocket{
   constructor(...args){
    super(...args)
    if(this.url.includes('/socket/')){
     window.raceSockets.push(this)
     this.addEventListener('close',e=>this.lastClose=[e.code,e.reason])
    }
   }
  }
 })
 a.on('pageerror',e=>errors.push(String(e)))
 await a.goto(server.resolvedUrls.local[0]+'?qa&gl')
 await a.waitForFunction(()=>window.qa?.mode==='home',null,{timeout:60000})
 await a.evaluate(()=>{qa.settings.quality=0;qa.settings.muted=true})
 // The first purchase also settles eight old medals and one driver title.
 assert.deepEqual(await a.evaluate(()=>[qa.settings.car,qa.settings.career.balance,qa.settings.career.awardCredits,qa.settings.career.owned[15],qa.settings.nickname]),[15,12460,12160,true,'Pilot 1'])
 assert.deepEqual(await a.evaluate(()=>{
  const r=qa.settings.career.records
  return [r.laps,r.wins,r.hard,r.streak,r.bestStreak,r.rolls]
 }),[64,12,4,3,6,7])
 console.log('VF 9, credits, nickname and achievement records restored from D1 without local storage')
 await a.click('#multiple')
 await a.waitForSelector('#nickname')
 assert.equal(await a.innerText('.identity span'),'pilot1@example.invalid')
 await a.fill('#nickname','Pilot 1')
 console.log('Recovered session after closing the original browser context')
 await a.click('#exitOnline')
 await a.click('#invite')
 await a.waitForSelector('#copyURL:enabled')
 const invite=new URL(await a.inputValue('#inviteURL')).searchParams.get('ref')
 assert.match(invite,/^[0-9a-f]{20}$/)
 await a.click('#exitOnline')
 await a.click('#multiple')
 await a.waitForSelector('#nickname')
 for(const [width,height] of [[375,760],[768,420],[1024,640],[1366,768]]){
  await a.setViewportSize({width,height})
  const fits=await a.evaluate(()=>{
   const nav=document.querySelector('#multiple').getBoundingClientRect()
   const wallet=document.querySelector('#wallet').getBoundingClientRect()
   const d=document.querySelector('#online')
   return nav.right<=innerWidth&&(nav.right<=wallet.left||nav.top>=wallet.bottom)&&d.scrollWidth<=d.clientWidth
  })
  if(!fits)console.log(await a.evaluate(()=>['#wallet','#multiple','#online','#settings'].map(sel=>{
   const el=document.querySelector(sel)
   return [sel,el.getBoundingClientRect().toJSON(),el.scrollWidth,el.clientWidth]
  })))
  assert.ok(fits,'Menu overflow at '+width)
 }
 await a.setViewportSize({width:980,height:600})
 await a.click('#exitOnline')
 await a.click('[data-tab="1"]')
 await a.click('#carPrev')
 await a.click('#multiple')
 await a.click('#online form button[type=submit]')
 await a.waitForFunction(()=>document.getElementById('onlineStatus')?.textContent.includes('mở khóa'))
 await a.click('#exitOnline')
 await a.click('#carNext')
 await a.click('#multiple')
 await a.fill('#nickname','Pilot 1')
 console.log('Locked car blocked before creating a room')
 await a.selectOption('#onlineTrack','10')
 await a.selectOption('#onlineLaps','2')
 await a.fill('#roomPass','apex')
 await a.click('#online form button[type=submit]')
 const code=await a.innerText('.share strong')
 const link=await a.inputValue('#raceLink')
 assert.deepEqual([...new URL(link).searchParams],[['room',code]])
 const b=await player(2,invite,link)
 assert.equal(await b.inputValue('#roomCode'),code)
 assert.equal(await b.inputValue('#roomPass'),'')
 console.log('Room link survived sign-up without exposing the password')
 const referral=await backend.db.prepare('SELECT count(*) AS n FROM referrals').first()
 assert.equal(referral.n,1)
 await b.waitForFunction(()=>document.querySelector('#available')?.textContent.includes('Chưa có phòng'))
 assert.equal(await b.locator('.openRoom').count(),0)
 await b.fill('#roomCode',code.toLowerCase())
 await b.fill('#roomPass','wrong')
 await b.click('#online form button[type=submit]')
 await b.waitForFunction(()=>document.querySelector('#onlineStatus').textContent.includes('chưa đúng'))
 await b.fill('#roomPass','apex')
 await b.click('#online form button[type=submit]')
 await a.click('#launch',{timeout:15000})
 await Promise.all(pages.map(p=>p.waitForFunction(()=>qa.mode==='race',null,{timeout:90000})))
 assert.deepEqual(await b.evaluate(()=>[qa.race.track.id,qa.race.laps,qa.race.cars.length]),[10,2,2])
 await a.keyboard.press('Escape')
 await a.waitForSelector('#continueRace',{timeout:5000})
 await a.click('#continueRace')
 await a.keyboard.down('w')
 await b.waitForFunction(()=>qa.race.cars[1].distance>qa.race.cars[1].grid.distance+2)
 await a.keyboard.up('w')
 assert.match(await b.innerText('#goals'),/Pilot 1/i)
 console.log('Remote car moved')
 await Promise.all(pages.map(p=>p.waitForSelector('#goals .ping',{timeout:12000})))
 const seq=await b.evaluate(()=>qa.race.cars[1].sample.seq)
 await a.evaluate(()=>window.raceSockets.at(-1).close(4001,'test interruption'))
 await a.waitForFunction(()=>window.raceSockets.length>=2&&window.raceSockets.at(-1).readyState===1,null,{timeout:15000})
 await b.waitForFunction(seq=>qa.race.cars[1].sample.seq>seq+3,seq,{timeout:15000})
 assert.equal(await a.evaluate(()=>qa.mode),'race')
 console.log('Heartbeat, reconnect and new driving samples OK')
 for(const p of pages){
  await p.evaluate(()=>Object.assign(qa.race.cars[0],{distance:qa.race.goal-.01,speed:30}))
  await p.waitForSelector('#backHome')
 }
 await a.waitForFunction(()=>document.querySelector('#onlineStatus').textContent.includes('Tất cả'))
 for(const p of pages){
  await p.click('#backHome')
  assert.deepEqual(await p.evaluate(()=>[qa.mode,qa.settings.track,qa.settings.laps]),['home',0,2])
 }
 await a.click('#multiple')
 await a.fill('#nickname','Pilot 1')
 await a.click('#online form button[type=submit]')
 const publicCode=await a.innerText('.share strong')
 await b.click('#multiple')
 await b.click('#onlineTab1')
 const card=b.locator('[data-room="'+publicCode+'"]')
 await card.waitFor({timeout:8000})
 assert.match(await card.innerText(),/Pilot 1/i)
 await card.click()
 await b.waitForSelector('#drivers')
 assert.equal(await b.innerText('.share strong'),publicCode)
 await b.click('#leaveRoom')
 await a.click('#leaveRoom')
 // Record a valid post-registration solo result and flush via Account.
 await b.evaluate(async()=>{
  const {save,settings}=await import('/src/ui.js')
  settings.career.races++
  settings.career.balance+=600
  save()
 })
 await b.click('#account')
 await b.waitForSelector('#signOut')
 await b.click('#exitOnline')
 await a.click('#invite')
 await a.click('#claimInvite')
 await a.waitForFunction(()=>qa.settings.career.balance===13660)
 await a.waitForSelector('#copyURL:enabled')
 assert.equal(await a.locator('#claimInvite').count(),0)
 await a.click('#exitOnline')
 await a.click('#multiple')
 await a.click('#signOut')
 await a.waitForSelector('#loginEmail')
 await a.click('#exitOnline')
 await a.click('#multiple')
 await a.waitForSelector('#loginEmail')
 await a.click('#exitOnline')
 console.log('Public rooms, invite credit, one-click join and logout OK')
 await a.click('#go')
 await a.waitForFunction(()=>qa.mode==='count'||qa.mode==='race')
 assert.equal(await a.evaluate(()=>qa.race.cars.length),6)
 assert.deepEqual(errors,[])
 console.log('Two players, online results and return to solo OK')
} catch(e){
 for(const p of pages)console.log(await p.evaluate(()=>[window.qa?.mode,window.raceSockets?.map(s=>[s.readyState,s.lastClose]),document.querySelector('#online')?.innerText,document.querySelector('#boot')?.innerText]))
 throw e
} finally{
 await browser?.close()
 await server.close()
 await backend.close()
}
