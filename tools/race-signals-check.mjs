// Hold the car in a running race so each banner can be inspected at a fixed distance.
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const out=join(tmpdir(),'apex-signals')
await mkdir(out,{recursive:true})
const server=await createServer({configFile:false,envDir:false,define:{'import.meta.env.VITE_APEX_API_URL':"''"},server:{host:'127.0.0.1',port:0,hmr:false}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 await page.goto(server.resolvedUrls.local[0]+'?qa&gl')
 const wait=mode=>page.waitForFunction(mode=>window.qa?.mode===mode,mode,{timeout:90000})
 await wait('home')
 await page.evaluate(()=>{Object.assign(qa.settings,{track:10,quality:0,muted:true});return qa.start()})
 await wait('race')
 await page.evaluate(()=>{
  const r=qa.race
  r.step=()=>{}
  r.time=9
  r.cars.slice(1).forEach(c=>c.retired=true)
  r.traffic.length=1
  Object.assign(r.cars[0],{distance:45,offset:0,speed:52,rpm:6100,gear:4,boost:.77,nitro:true,throttle:.5})
  Object.assign(r.traffic[0],{speed:21,distance:300,lane:1,offset:1})
 })
 async function check(kind,width=1280,height=720){
  await page.setViewportSize({width,height})
  await page.waitForSelector('#message[data-kind='+kind+']:visible')
  await page.waitForTimeout(400)
  const bounds=await page.evaluate(()=>{
   const rect=id=>document.getElementById(id).getBoundingClientRect()
   const r=rect('message'),clock=rect('clock'),goals=rect('goals')
   return [r.top-clock.bottom,r.left,innerWidth-r.right,Math.max(goals.left-r.right,r.top-goals.bottom)]
  })
  await page.screenshot({path:join(out,kind+width+'.jpg'),quality:91})
  console.log(kind,width,bounds)
  assert.ok(bounds.every(n=>n>=0))
 }
 await check('nitro')
 await page.evaluate(()=>Object.assign(qa.race.cars[0],{drift:true,driftTime:2.3}))
 await check('drift')
 await page.evaluate(()=>{qa.race.traffic[0].distance=85})
 for(const [w,h] of [[1280,720],[844,390],[320,568],[390,844]])await check('hazard',w,h)
 assert.ok(await page.locator('#message.urgent').isVisible())
 await page.evaluate(()=>{qa.race.traffic[0].distance=42})
 await check('drift',390,844)
 assert.deepEqual(errors,[])
 console.log('Race banners verified',out)
}finally{await browser?.close();await server.close()}
