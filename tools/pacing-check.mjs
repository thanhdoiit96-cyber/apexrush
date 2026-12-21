import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const gpu=process.argv.includes('--gpu')
const out=join(tmpdir(),'apex-pacing')
await mkdir(out,{recursive:true})
const server=await createServer({configFile:false,envDir:false,define:{'import.meta.env.VITE_APEX_API_URL':"''"},server:{host:'127.0.0.1',port:0,hmr:false}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 // Drive the game with a repeatable 120 Hz clock after checking real frames.
 await page.route('**/src/main.js*',async route=>{
  const response=await route.fetch()
  const body=(await response.text()).replace('renderer.setAnimationLoop(frame)',`
   renderer.setAnimationLoop(frame)
   qa.samplePacing=()=>{
    renderer.setAnimationLoop(null)
    const draw=drawRace
    const rows=[]
    for(const cap of [30,45,60,90,120,144,0]){
     s.fpsLimit=cap
     let draws=0,elapsed=0
     const before=race.time
     drawRace=dt=>{draws++;elapsed+=dt}
     for(let i=0;i<120;i++)frame(prev+1000/120)
     rows.push({cap,draws,elapsed,simulation:race.time-before})
    }
    drawRace=draw
    return rows
   }
  `)
  await route.fulfill({response,body})
 })
 await page.goto(server.resolvedUrls.local[0]+(gpu?'?qa':'?qa&gl'))
 const wait=mode=>page.waitForFunction(mode=>window.qa?.mode===mode,mode,{timeout:90000})
 await wait('home')

 await page.click('#settings')
 await page.click('#tab-graphics')
 assert.equal(await page.inputValue('#fpsLimit'),'-1')
 assert.match(await page.innerText('#fpsHint'),/(30|60) FPS/)
 await page.screenshot({path:join(out,'settings.jpg'),quality:92})
 await page.selectOption('#fpsLimit','30')
 await page.selectOption('#quality','0')
 await page.selectOption('#language','en')
 await page.click('#dialog .primary')
 await page.reload()
 await wait('home')
 await page.click('#settings')
 await page.click('#tab-graphics')
 assert.equal(await page.inputValue('#fpsLimit'),'30')
 assert.match(await page.innerText('#fpsHint'),/Recommended for this device/i)
 await page.setViewportSize({width:390,height:844})
 await page.locator('#fpsLimit').scrollIntoViewIfNeeded()
 await page.screenshot({path:join(out,'mobile.jpg'),quality:92})
 await page.click('#dialog .primary')
 await page.setViewportSize({width:800,height:450})
 await page.evaluate(()=>{qa.settings.muted=true;return qa.start()})
 await wait('race')
 const rows=await page.evaluate(()=>qa.samplePacing())
 console.table(rows)
 for(const row of rows){
  assert.ok(Math.abs(row.draws-Math.min(row.cap||120,120))<=1)
  assert.ok(Math.abs(row.simulation-1)<.01)
  assert.ok(Math.abs(row.elapsed-1)<.04)
 }
 assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
