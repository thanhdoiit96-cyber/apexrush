import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const track=Number(process.argv[2])||0,quality=Number(process.argv[3])||0
const gpu=process.argv.includes('--gpu')
const out=join(tmpdir(),'apex-glass-'+track+'-'+quality+(gpu?'-gpu':''))
await mkdir(out,{recursive:true})
const server=await createServer({configFile:false,envDir:false,define:{'import.meta.env.VITE_APEX_API_URL':"''"},server:{host:'127.0.0.1',port:0,hmr:false}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('console',msg=>{if(msg.type()==='error'||/Validation Error|THREE.*Error/.test(msg.text())){console.log(msg.text().slice(0,500));errors.push(msg.text().slice(0,250))}})
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 await page.goto(server.resolvedUrls.local[0]+(gpu?'?qa':'?qa&gl'))
 const wait=mode=>page.waitForFunction(mode=>window.qa?.mode===mode,mode,{timeout:90000})
 await wait('home')
 await page.click('#settings')
 assert.equal(await page.inputValue('#crackedGlass'),'1')
 await page.click('#dialog .primary')
 await page.waitForSelector('#overlay',{state:'hidden'})
 await page.evaluate(settings=>{Object.assign(qa.settings,settings);return qa.start()},{track,quality,muted:true})
 await wait('race')
 console.log('Renderer',await page.evaluate(()=>qa.stats.backend))
 await page.evaluate(()=>{
  const r=qa.race
  r.step=()=>{}
  r.time=9
  r.cars.slice(1).forEach(c=>c.retired=true)
  r.traffic.length=0
  Object.assign(r.cars[0],{distance:45,offset:0,speed:52,rpm:6100,gear:4,boost:.77,nitro:true,throttle:.5})
 })

 async function hit(side,speed){
  await page.evaluate(([side,speed])=>{
   const r=qa.race,c=r.cars[0]
   c.hit=0
   r.impact(c,speed/21,side,speed,false,'rail')
  },[side,speed])
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
 }
 const visible=()=>page.evaluate(()=>qa.glass.filter(p=>p.mesh.visible).length)
 await hit(1,6)
 assert.equal(await visible(),0)
 await hit(1,13)
 await page.waitForFunction(()=>qa.glass[1].radius>.2)
 assert.equal(await visible(),1)
 const first=await page.evaluate(()=>({reach:qa.glass[1].reach,y:qa.glass[1].y}))
 await hit(1,21)
 await page.waitForFunction(reach=>qa.glass[1].radius>reach,first.reach)
 assert.equal(await page.evaluate(()=>qa.glass[1].y),first.y)
 assert.equal(await visible(),1)
 const snap=name=>page.screenshot({path:join(out,name+'.jpg'),quality:90})
 await snap('right')
 await page.keyboard.press('c')
 await hit(-1,22)
 assert.equal(await visible(),2)
 await page.waitForSelector('#hud.in-cabin')
 assert.ok(await page.evaluate(()=>qa.glass.every(p=>p.mesh.parent.name==='Windshield')))
 await page.waitForFunction(()=>qa.glass[0].radius>.5)
 await snap('left')
 await page.keyboard.press('c')
 await page.waitForFunction(()=>{const pane=qa.glass[0];return pane.opacity<.55&&pane.mesh.visible})
 await snap('fade')
 await page.waitForFunction(()=>!qa.glass.some(p=>p.mesh.visible),null,{timeout:60000})
 assert.equal(await visible(),0)
 await page.evaluate(()=>qa.settings.crackedGlass=0)
 await hit(-1,25)
 assert.equal(await visible(),0)
 await page.evaluate(()=>qa.home())
 assert.equal(await page.evaluate(()=>qa.glass.length),0)
 assert.deepEqual(errors,[])
 console.log('Impact sides, fade and toggle verified',out)
}finally{await browser?.close();await server.close()}
