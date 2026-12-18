import { chromium } from 'playwright-core'
import { mkdir,writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import specs from '../../src/fleet.json' with {type:'json'}
const dir='evidence/fleet'
await mkdir(dir,{recursive:true})
const base=process.env.APEX_URL||'http://127.0.0.1:5188/'
const race=process.argv.includes('race'),gl=process.argv.includes('gl')
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const errors=[],report=[]
try{
 const page=await browser.newPage({viewport:{width:1200,height:720}})
 page.on('pageerror',e=>{console.error(e);errors.push(String(e))})
 page.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,220));errors.push(m.text().slice(0,220))}})
 const snap=name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:93})
 if(!race){
  await page.goto(base+'tools/car-review.html?'+(gl?'fallback':'gpu'))
  await page.waitForFunction(()=>!!window.review)
  for(const [i,s] of specs.entries()){
   const views=process.argv.includes('all')?[0,1,2,3,4,5,6,7,8]:[0,1]
   for(const v of views){
    await page.evaluate(([i,v])=>review(i+8,v),[i,v])
    await snap(s.key+'-'+v)
   }
   console.log(s.name)
  }
 }else{
  await page.goto(base+'?qa'+(gl?'&gl':''))
  await page.waitForFunction(()=>window.qa?.mode==='home')
  await page.click('[data-tab="1"]')
  for(let j=0;j<7;j++)await page.click('#carNext')
  for(const [i,s] of specs.entries()){
   await page.click('#carNext')
   await page.waitForFunction(name=>qa.model.root.name===name,s.name)
   assert.equal(await page.evaluate(()=>qa.settings.tune.color),s.color)
   await page.waitForTimeout(400)
   if(!gl)await snap(s.key+'-garage')
   if(s.key==='vortex'){
    await page.click('#inspect')
    await page.waitForTimeout(850)
    if(!gl)await snap('vortex-doors')
    await page.click('#inspect')
   }
   if(s.key==='kairo'){
    await page.click('[data-set="kit"][data-value="false"]')
    assert.equal(await page.evaluate(()=>qa.settings.tune.kit),false)
    await page.click('[data-set="kit"][data-value="true"]')
   }
   await page.evaluate(t=>{qa.settings.track=t},[0,1,3,5,6][i])
   await page.click('#go')
   await page.waitForFunction(()=>qa.mode==='count'||qa.mode==='race',null,{timeout:90000})
   await page.keyboard.down('w')
   await page.waitForFunction(()=>qa.mode==='race'&&qa.race.time>.8,null,{timeout:90000})
   await page.keyboard.down('Shift')
   await page.waitForTimeout(650)
   await snap(s.key+'-race'+(gl?'-gl':''))
   const info=await page.evaluate(()=>({name:qa.model.root.name,speed:qa.race.cars[0].speed,backend:qa.stats.backend,electric:qa.race.specs[0].electric}))
   console.log(info)
   report.push(info)
   assert.equal(info.electric,s.type==='Electric')
   assert.ok(info.speed>0)
   await page.keyboard.up('Shift')
   await page.keyboard.up('w')
   await page.evaluate(()=>qa.home())
   await page.click('[data-tab="1"]')
  }
  await writeFile(dir+'/review'+(gl?'-gl':'')+'.json',JSON.stringify({report,errors},null,2))
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
