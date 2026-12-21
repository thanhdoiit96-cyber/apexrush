import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
const p=await browser.newPage({viewport:{width:1280,height:720}})
const errors=[],cars=[],presets=[]
p.on('pageerror',e=>errors.push(String(e)))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
const wait=mode=>p.waitForFunction(state=>window.qa?.mode===state,mode)
try{
 await p.goto((process.env.APEX_URL||'http://127.0.0.1:5189/')+'?qa')
 await wait('home')
 await p.click('[data-tab="1"]')
 for(let i=0;i<16;i++){
  cars.push(await p.locator('#model').innerText())
  await p.click('#carNext')
 }
 assert.equal(new Set(cars).size,16)
 for(const [key,v] of [['finish','pearl'],['livery','true'],['spoiler','false'],['wheels','2'],['caliper','#0ac4bd'],['flame','#ff6309']]){
  await p.click('[data-set="'+key+'"][data-value="'+v+'"]')
 }
 for(const q of [0,2]){
  await p.click('#settings')
  await p.click('#tab-audio')
  await p.check('#sound')
  await p.click('#tab-graphics')
  await p.selectOption('#quality',String(q))
  await p.click('#tab-game')
  await p.selectOption('#difficulty',String(q))
  await p.selectOption('#laps','2')
  await p.locator('#dialog .primary').click()
  await p.click('[data-tab="2"]')
  await p.click('[data-map="'+(q===0?4:7)+'"]')
  await p.reload()
  await wait('home')
  const settings=await p.evaluate(()=>qa.settings)
  assert.equal(settings.quality,q);assert.equal(settings.tune.livery,true);assert.equal(settings.muted,true)
  await p.click('#go');await wait('count')
  await p.keyboard.down('w');await wait('race')
  await p.waitForFunction(()=>qa.race.cars[0].distance>16)
  await p.screenshot({path:'evidence/quality-'+q+'.jpg',quality:92})
  await p.keyboard.up('w');await p.keyboard.press('r')
  await p.keyboard.press('Escape');await wait('paused')
  const snapshot=await p.evaluate(()=>[qa.race.cars[0].distance,qa.race.laps,qa.race.difficulty,qa.race.track.id])
  assert.ok(snapshot[0]<3);assert.equal(snapshot[1],2);assert.equal(snapshot[2],q)
  presets.push({settings,snapshot})
  await p.keyboard.press('Escape');await wait('race')
  await p.keyboard.press('Escape');await wait('paused')
  await p.getByText('Về garage',{exact:true}).click()
  await wait('home')
 }
 assert.deepEqual(errors,[])
 console.log(cars,presets.map(x=>x.snapshot))
}finally{
 writeFileSync('evidence/options.json',JSON.stringify({errors,cars,presets},null,2))
 await browser.close()
}
