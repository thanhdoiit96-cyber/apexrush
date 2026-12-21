import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {courseCount} from '../src/career.js'
const args=process.argv.slice(2),gpu=!args.includes('--gl')
const quality=Number(args.find(a=>a.startsWith('q='))?.slice(2)??1)
const server=await createServer({configFile:false,envDir:false,define:{'import.meta.env.VITE_APEX_API_URL':"''"},server:{host:'127.0.0.1',port:0,hmr:false}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:800,height:450}})
 const errors=[]
 let failedCar=false
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('console',msg=>{
  if(args.includes('--retry')&&msg.text().startsWith('Race load failed')){failedCar=true;return}
  if(msg.type()==='error'){console.log(msg.text().slice(0,360));errors.push(msg.text())}})
 page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())})
 await page.goto(server.resolvedUrls.local[0]+(gpu?'?qa':'?qa&gl'))
 const wait=mode=>page.waitForFunction(mode=>window.qa?.mode===mode,mode,{timeout:90000})
 await wait('home')

 if(args.includes('--missing-props')){
  await page.route(/\/(gate|light|streetlight|road-marker)\.glb$/,route=>route.fulfill({contentType:'application/octet-stream',body:'missing glTF'}))
 }
 if(args.includes('--retry')){
  await page.route('**/fleet/*-low.glb',route=>route.fulfill({contentType:'application/octet-stream',body:'invalid model'}),{times:1})
  await page.evaluate(async quality=>{
   Object.assign(qa.settings,{track:7,quality,muted:true})
   await qa.start()
  },quality)
  await page.waitForSelector('#loadDetail')
  assert.equal(await page.evaluate(()=>qa.mode),'home')
  assert.ok(failedCar)
  await page.click('#dialog .primary')
  await wait('count')
  assert.equal(await page.evaluate(()=>qa.race.track.id),7)
  console.log('Retry OK')
  await page.evaluate(()=>qa.home())
 }
 const chosen=args.filter(x=>/^\d+$/.test(x)).map(Number)
 for(const track of chosen.length?chosen:Array.from({length:courseCount},(_,i)=>i)){
  try{
   const r=await page.evaluate(async ({track,quality})=>{
    const now=performance.now()
    Object.assign(qa.settings,{track,quality,muted:true})
    window.dispatchEvent(new Event('resize'))
    await qa.start()
    await new Promise(requestAnimationFrame)
    await new Promise(requestAnimationFrame)
    if(!document.getElementById('boot').hidden||qa.race?.track.id!==track)throw Error(document.getElementById('loadStatus').textContent)
    const result=[qa.stats.backend,qa.mode,Math.round(performance.now()-now)]
    qa.home()
    return result
   },{track,quality})
   console.log(track,...r)
  }catch(e){
   console.error(track,e.message.slice(0,1000))
   errors.push(e)
   await page.reload()
   await wait('home')
  }
 }
 if(errors.length)throw Error(errors.length+' errors')
}finally{await browser?.close();await server.close()}
