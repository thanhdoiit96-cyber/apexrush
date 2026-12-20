// Render the menu artwork from the playable courses, with the HUD and grid hidden.
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
const ids=process.argv.slice(2).filter(v=>/^\d+$/.test(v)).map(Number)
const path='public/circuits'
await mkdir(path,{recursive:true})
const server=await createServer({configFile:false,envDir:false,define:{'import.meta.env.VITE_APEX_API_URL':"''"},server:{host:'127.0.0.1',port:5288,hmr:false}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:960,height:480},reducedMotion:'reduce'})
 await page.addInitScript(()=>{let n=34087;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)})
 page.on('pageerror',err=>console.error(err.stack))
 await page.goto(server.resolvedUrls.local[0]+'?qa'+(process.argv.includes('--gl')?'&gl':''))
 await page.waitForFunction(()=>window.qa?.mode==='home',null,{timeout:90000})
 const stations=[58,86,106,101,92,118,91,96,65,10,16]
 for(const [track,distance] of stations.entries()){
  if(ids.length&&!ids.includes(track))continue
  await page.evaluate(async track=>{
   Object.assign(qa.settings,{track,quality:2,muted:true})
   await qa.start()
  },track)
  await page.keyboard.press('Escape')
  await page.evaluate(async d=>{
   const r=qa.race
   document.getElementById('overlay').hidden=document.getElementById('hud').hidden=true
   r.traffic=[]
   for(const c of r.cars)c.retired=true
   r.cars[0].distance=d
   await new Promise(resolve=>requestAnimationFrame(resolve))
   const shot=r.track.id===9?'gorge':undefined
   qa.drawRace(.8,shot)
   await new Promise(resolve=>requestAnimationFrame(resolve))
   qa.drawRace(0,shot)
  },distance)
  await page.screenshot({path:path+'/'+track+'.jpg',quality:89})
  console.log('Rendered',track)
  await page.evaluate(()=>qa.home())
 }
}finally{await browser?.close();await server.close()}
