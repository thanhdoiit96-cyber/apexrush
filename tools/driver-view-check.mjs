// Exercise camera switching using the real key handler on a running grid.
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const args=process.argv.slice(2),gl=args.includes('--gl')
const track=Number(args.find(x=>x.startsWith('--track='))?.split('=')[1]??10)
const cars=args.filter(x=>/^\d+$/.test(x)).map(Number)
const out=join(tmpdir(),'apex-driver'+(gl?'-gl':'')+(track===10?'':'-'+track))
await mkdir(out,{recursive:true})
const server=await createServer({configFile:false,envDir:false,define:{'import.meta.env.VITE_APEX_API_URL':"''"},server:{host:'127.0.0.1',port:0,hmr:false}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']})
 const p=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
 const errors=[]
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'||/Validation Error/.test(m.text()))errors.push(m.text().slice(0,256))})
 await p.goto(server.resolvedUrls.local[0]+'?qa'+(gl?'&gl':''))
 await p.waitForFunction(()=>window.qa?.mode==='home',null,{timeout:90000})
 for(const car of cars.length?cars:[1,15]){
  await p.evaluate(async ({car,track})=>{
   Object.assign(qa.settings,{car,track,quality:2,muted:true})
   qa.settings.career.owned.fill(true)
   await qa.start()
  },{car,track})
  await p.waitForFunction(()=>qa.mode==='race',null,{timeout:90000})
  const shot=async name=>{
   await p.waitForTimeout(390)
   await p.screenshot({path:join(out,car+'-'+name+'.jpg'),quality:93})
  }
  await p.evaluate(()=>{
   const r=qa.race
   r.step=dt=>{r.time+=dt;if(r.cars[0].nitro)r.cars[0].distance+=dt*r.cars[0].speed}
   r.time=5;r.traffic=[]
   r.cars.slice(1).forEach(c=>c.retired=true)
   Object.assign(r.cars[0],{distance:48,speed:48,rpm:6540,gear:4,clutch:1,throttle:1})
  })
  await p.keyboard.press('c')
  await p.waitForSelector('#hud.in-cabin')
  assert.ok(await p.locator('#meter').isHidden())
  await shot('wheel')
  await p.evaluate(()=>Object.assign(qa.race.cars[0],{steer:.6,tireAngle:.12}))
  await shot('turn')
  for(let i=0;i<3;i++)await p.keyboard.press('c')
  await p.waitForFunction(()=>!document.querySelector('#hud.in-cabin'))
  assert.ok(await p.locator('#meter').isVisible())
  await p.evaluate(()=>Object.assign(qa.race.cars[0],{nitro:true,tireAngle:0,steer:0}))
  await shot('jet')
  await p.evaluate(()=>Object.assign(qa.race.cars[0],{yaw:.38,steer:.87,drift:true}))
  await shot('drift')
  console.log('Camera and boost',car,await p.evaluate(()=>qa.stats.backend),out)
  await p.evaluate(()=>qa.home())
 }
 assert.deepEqual(errors.slice(0,3),[])
}finally{await browser?.close();await server.close()}
