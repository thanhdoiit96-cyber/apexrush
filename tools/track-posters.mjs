// Render the menu artwork from the playable courses, with the HUD and grid hidden.
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
const path='public/circuits'
await mkdir(path,{recursive:true})
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:5288,hmr:false}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:800,height:400}})
 await page.goto(server.resolvedUrls.local[0]+'?qa')
 await page.waitForFunction(()=>window.qa?.mode==='home')
 const stations=[112,86,106,96,92,118,79,73]
 for(const [track,distance] of stations.entries()){
  await page.evaluate(async track=>{
   Object.assign(qa.settings,{track,quality:2,muted:true})
   await qa.start()
  },track)
  await page.keyboard.press('Escape')
  await page.evaluate(d=>{
   const r=qa.race
   document.getElementById('overlay').hidden=document.getElementById('hud').hidden=true
   r.traffic=[]
   for(const c of r.cars)c.retired=true
   r.cars[0].distance=d
   qa.drawRace(.8)
   qa.drawRace(0)
  },distance)
  await page.screenshot({path:path+'/'+track+'.jpg',quality:89})
  console.log('Rendered',track)
  await page.evaluate(()=>qa.home())
 }
}finally{await browser?.close();await server.close()}
