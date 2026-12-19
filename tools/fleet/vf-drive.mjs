// Run an isolated Vite build in dev mode. No account or remote writes.
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {cars} from '../../src/cars.js'
const out='evidence/V-Line/game'
await mkdir(out,{recursive:true})
const server=await createServer({configFile:false,envDir:false,define:{'import.meta.env.VITE_APEX_API_URL':"''"},server:{host:'127.0.0.1',port:5297,hmr:false,strictPort:true}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
 const gl=process.argv.includes('gl'),errors=[],report=[]
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 p.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,240));console.error(errors.at(-1))}})
 await p.goto(server.resolvedUrls.local[0]+'?qa'+(gl?'&gl':''))
 const wait=(fn,arg)=>p.waitForFunction(fn,arg,{timeout:120000})
 await wait(()=>window.qa?.mode==='home')
 await p.evaluate(()=>{qa.settings.career.owned.fill(true);qa.settings.muted=true})
 for(const i of [15,14]){
  const spec=cars[i],track=[0,3,1][i-13]
  const shot=label=>p.screenshot({path:out+'/'+spec.key+'-'+label+(gl?'-gl':'')+'.jpg',quality:94})
  await p.click('[data-tab="1"]')
  await p.keyboard.press('g')
  await p.click('[data-car="'+i+'"]')
  await wait(name=>qa.model.root.name===name,spec.name)
  await p.waitForTimeout(450)
  await shot('garage')
  await p.click('.car-credit')
  assert.ok((await p.innerText('#dialog')).includes(spec.credit))
  assert.deepEqual(await p.locator('#dialog a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),
   ['https://creativecommons.org/licenses/by/4.0/','/modern-cars.txt'])
  await shot('credits')
  await p.click('#dialog button')
  assert.ok(await p.locator('.car-credit:focus').count())
  await p.click('#inspect')
  await p.waitForTimeout(500)
  assert.equal(await p.innerText('#inspect').then(s=>s.toLowerCase()),'xem ngoại thất')
  await shot('cabin')
  await p.click('#inspect')
  for(const [view,label] of [[-1,'nose'],[1,'tail']]){
   await p.click('[data-end="'+view+'"]')
   await p.waitForTimeout(240)
   await shot(label)
  }
  await p.click('[data-end="0"]')
  await p.evaluate(t=>{qa.settings.track=t},track)
  await p.click('#go')
  await wait(()=>qa.mode==='count'||qa.mode==='race')
  await p.keyboard.down('w')
  await wait(()=>qa.mode==='race'&&qa.race.time>2.3&&qa.race.cars[0].speed>7)
  await shot('race')
  for(let k=0;k<3;k++)await p.keyboard.press('c')
  await wait(()=>document.querySelector('#hud.in-cabin'))
  await p.waitForTimeout(600)
  assert.ok(await p.locator('#meter').isHidden())
  await shot('driver')
  await p.keyboard.press('c')
  await wait(()=>!document.querySelector('#hud.in-cabin'))
  assert.ok(await p.locator('#meter').isVisible())
  const info=await p.evaluate(()=>({name:qa.model.root.name,track:qa.race.track.id,backend:qa.stats.backend,electric:qa.race.specs[0].electric,speed:qa.race.cars[0].speed}))
  console.log(info)
  assert.equal(info.name,spec.name)
  assert.equal(info.track,track)
  assert.ok(info.electric&&info.speed>0)
  report.push(info)
  await p.keyboard.up('w')
  await p.evaluate(()=>qa.home())
 }
 await writeFile(out+'/results'+(gl?'-gl':'')+'.json',JSON.stringify({report,errors},null,2))
 assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
