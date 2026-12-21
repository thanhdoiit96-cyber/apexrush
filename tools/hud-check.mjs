// Run against the local build, with no online account or external writes.
import {chromium} from 'playwright-core'
import {preview} from 'vite'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

const out='evidence/instruments'
await mkdir(out,{recursive:true})
const server=await preview({preview:{host:'127.0.0.1',port:5277,strictPort:true},logLevel:'silent'})
let browser
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--enable-unsafe-webgpu']})
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 const shot=async id=>{
  await page.waitForTimeout(450)
  await page.screenshot({path:out+'/'+id+'.jpg',quality:92})
 }
 const wait=mode=>page.waitForFunction(mode=>window.qa?.mode===mode,mode,{timeout:90000})
 const resize=(width,height)=>page.setViewportSize({width,height})
 await page.goto(server.resolvedUrls.local[0]+'?qa'+(process.argv.includes('--gl')?'&gl':''))
 await wait('home')
 console.log(await page.evaluate(()=>qa.stats.backend))
 await shot('home')
 await page.click('#settings')
 assert.equal(await page.locator('[name=hud]').count(),3)
 assert.equal(await page.locator('[name=hud]:checked').inputValue(),'classic')
 await shot('settings')
 for(const [w,h] of [[390,844],[844,390],[320,568],[1366,768]]){
  await resize(w,h)
  await shot('settings-'+w)
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.settingsBody,.instrumentOption,.raceFields,.settingsHead,.mixer')].every(el=>el.scrollWidth<=el.clientWidth+1)))
 }
 await page.click('#tab-graphics')
 await page.selectOption('#quality','0')
 await page.click('#tab-game')
 for(const [hud,language] of [['compact','en'],['digital','vi']]){
  await page.selectOption('#language',language)
  await page.check('[name=hud][value='+hud+']')
  await page.click('#dialog .primary')
  const check=async()=>assert.deepEqual(await page.evaluate(()=>[qa.settings.hud,qa.settings.language,document.documentElement.lang]),[hud,language,language])
  await check()
  await page.reload()
  await wait('home')
  await check()
  assert.equal(await page.locator('#go').innerText(),language==='en'?'START RACE':'BẮT ĐẦU ĐUA')
  if(language==='en'){
   for(const [w,h] of [[390,844],[844,390],[1366,768]]){
    await resize(w,h)
    await shot('en-'+w)
   }
   for(const n of [1,2,3,0]){
    await page.click('[data-tab="'+n+'"]')
    await shot('tab-'+n)
    const content=await page.innerText('#home')
    assert.doesNotMatch(content,/[À-ÖØ-öø-ɏḀ-ỹ]/u)
    if(n===1){
     await page.click('#honors')
     await shot('achievements-en')
     assert.equal(await page.innerText('#awardTitle'),'ACHIEVEMENTS')
     assert.doesNotMatch(await page.innerText('#awards'),/[À-ÖØ-öø-ɏḀ-ỹ]/u)
     await page.keyboard.press('Escape')
    }
   }
   await page.click('#multiple')
   await page.waitForSelector('#online[open]')
   assert.match(await page.innerText('#online'),/SIGN IN/)
   await page.click('#exitOnline')
   await page.keyboard.press('g')
   assert.equal(await page.innerText('#collectionTitle'),'SELECT CAR')
   await page.keyboard.press('Escape')
   await page.click('#settings')
   await shot('settings-en')
   await page.click('#dialog .primary')
  }
  if(!process.argv.includes('--menus')){
   if(hud==='digital'){
    await page.evaluate(()=>{qa.settings.career.owned[13]=true})
    await page.keyboard.press('g')
    await page.click('[data-car="13"]')
    await page.waitForFunction(()=>qa.model.root.name==='VinFast VF 3')
   }
   await page.click('#go')
   await wait('count')
   await page.keyboard.down('w')
   await page.waitForFunction(()=>qa.mode==='race'&&qa.race.cars[0].speed>22,null,{timeout:60000})
   await shot(hud)
   assert.equal(await page.getAttribute('#meter','data-hud'),hud)
   assert.ok(+await page.textContent('#meter #speed')>60)
   if(hud==='digital')assert.equal(await page.textContent('#meter #gear'),'D')
   else{
    assert.ok(+await page.textContent('#meter #gear')>=1)
    assert.equal(await page.getAttribute('#rpmArc','fill'),'none')
   }
   assert.match(await page.textContent('#throttleLabel'),language==='en'?/^GAS /:/^GA /)
   await page.keyboard.up('w')
   for(const [width,height] of [[390,844],[844,390]]){
    await resize(width,height)
    await shot(hud+'-'+width)
    const fits=await page.evaluate(()=>{
     const gauge=document.querySelector('#meter').getBoundingClientRect()
     const radar=document.querySelector('#radar').getBoundingClientRect()
     return gauge.right<=innerWidth&&gauge.bottom<=innerHeight&&gauge.left>radar.right
    })
    assert.ok(fits,hud+' at '+width)
   }
   await resize(1366,768)
   await page.click('#pause')
   await shot(hud+'-pause')
   assert.equal(await page.locator('#dialog input[type=range]').count(),3)
   await page.click('#dialog button:last-child')
   await wait('home')
  }
  console.log(hud,language,'OK')
  await page.click('#settings')
 }
 assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
