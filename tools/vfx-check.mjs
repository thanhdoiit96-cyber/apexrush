import {courseCount} from '../src/career.js'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({server:{host:'127.0.0.1',port:5274,hmr:false},cacheDir:'node_modules/.vite-vfx',logLevel:'silent'})
await server.listen()
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[],gl=process.argv.includes('--gl')
  p.on('pageerror',e=>{errors.push(String(e));if(errors.length<3)console.error(String(e))})
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,320));if(errors.length<5)console.error(m.text().slice(0,320))}})
  const snap=name=>p.screenshot({path:'evidence/vfx-'+(gl?'gl-':'')+name+'.jpg',quality:95})
  await p.goto(server.resolvedUrls.local[0]+'?qa'+(gl?'&gl':''))
  await p.waitForFunction(()=>window.qa?.mode==='home')
  for(const id of process.argv.includes('--all')?Array.from({length:courseCount},(_,i)=>i):[0,1]){
    await p.evaluate(id=>{qa.settings.track=id;qa.settings.muted=true},id)
    await p.click('#go')
    await p.waitForFunction(()=>qa.mode==='race')
    await p.evaluate(()=>{
      const r=qa.race,c=r.cars[0]
      // Exercise deliberate events on the live track while holding the
      // underlying simulation for repeatable capture of the rendered effects.
      r.step=()=>{}
      c.distance=80;c.offset=0;c.speed=0
      for(const b of r.cars.slice(1))b.distance=182+b.id*12
    })
    await p.waitForTimeout(420)
    await snap('road-'+id)
    if(id<2){
      await p.evaluate(()=>{
        const r=qa.race,c=r.cars[0]
        r.time=9
        c.drift=true;c.slip=.94;c.speed=33;c.yaw=.36;c.steer=.84
        r.step=(dt)=>{r.time+=dt;c.distance+=c.speed*dt;c.offset=2.2*Math.sin(c.distance/12)}
      })
      await p.waitForTimeout(950)
      await snap('drift-'+id)
      await p.evaluate(()=>{
        const r=qa.race,c=r.cars[0]
        r.step=()=>{};c.drift=false;c.slip=0;c.yaw=0;c.speed=26
        r.wreckCar(c,1,1)
        c.wreck.age=.08
      })
      await p.waitForTimeout(130)
      await snap('burst-'+id)
      await p.evaluate(()=>{
        const c=qa.race.cars[0]
        c.wreck.age=1.72;c.speed=0;c.hit=0
      })
      await p.waitForTimeout(1000)
      await snap('burn-'+id)
      await p.evaluate(()=>{
        const r=qa.race,c=r.cars[0]
        c.wreck=null;r.time=.02;c.distance=0;c.damage=0
      })
      await p.waitForTimeout(250)
      await snap('reset-'+id)
    }
    console.log('Track',id,await p.evaluate(()=>qa.stats.backend),errors.slice(0,2))
    await p.evaluate(()=>qa.home())
    await p.waitForFunction(()=>qa.mode==='home')
  }
  assert.deepEqual(errors.slice(0,3),[])
}finally{await browser.close();await server.close()}
