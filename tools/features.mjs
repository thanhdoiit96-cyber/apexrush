import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1440,height:810}})
const errors=[],report={errors}
const snap=async name=>p.screenshot({path:'evidence/'+name+'.jpg',quality:95})
const wait=m=>p.waitForFunction(mode=>window.qa?.mode===mode,m)
p.on('pageerror',e=>errors.push(String(e)))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
try{
 await p.goto((process.env.APEX_URL||'http://127.0.0.1:5189/')+'?qa')
 await wait('home')
 await p.click('[data-tab="1"]')
 await p.evaluate(()=>{qa.settings.career.owned[0]=true})
 await p.click('#pickCar')
 await p.click('[data-car="0"]')
 await p.waitForFunction(()=>qa.model.root.name==='McLaren Senna')
 await p.click('#inspect')
 await p.waitForSelector('#home.in-cabin')
 assert.equal(await p.evaluate(()=>qa.model.root.name),'McLaren Senna')
 await p.click('#inspect')
 const choose=async i=>{
  await p.keyboard.press('g')
  await p.click('[data-car="'+i+'"]')
  await p.waitForFunction(i=>qa.settings.car===i&&!!qa.model.root.getObjectByName(i?'Inspection canopy':'Display'),i)
 }
 await choose(7)
 await p.click('#inspect');await p.waitForTimeout(550)
 assert.equal(await p.evaluate(()=>qa.canopy),false);await snap('engine')
 await p.click('#inspect');assert.equal(await p.evaluate(()=>qa.canopy),true)
 await choose(0)
  await p.click('#settings');await p.click('#tab-graphics');await p.selectOption('#crackedGlass','0');await p.click('#dialog .primary')
 await p.reload();await wait('home')
 assert.equal(await p.evaluate(()=>qa.settings.crackedGlass),0)
 await p.evaluate(()=>qa.settings.crackedGlass=1)
 await p.click('#go');await wait('race')
 await p.evaluate(()=>qa.settings.crackedGlass=0)
 await p.keyboard.press('c');await p.waitForTimeout(550)
 await p.keyboard.press('c');await p.waitForTimeout(620);await snap('close-camera')
 await p.keyboard.press('c');await p.waitForTimeout(600)
 // Let the live frame loop draw and accumulate the impact, then clear before the next event.
 await p.evaluate(()=>qa.race.impact(qa.race.cars[0],1,-1,17))
 await p.waitForTimeout(260)
 assert.equal(await p.evaluate(()=>qa.glass.some(g=>g.mesh.visible)),false)
 await p.waitForTimeout(500)
 await p.evaluate(()=>{qa.settings.crackedGlass=1;qa.race.impact(qa.race.cars[0],1,1,18)})
 await p.waitForFunction(()=>qa.glass.some(g=>g.mesh.visible));await snap('contact')
 await p.waitForFunction(()=>!qa.glass.some(g=>g.mesh.visible))
 report.tunnel=await p.evaluate(()=>{
  const r=qa.race,c=r.cars[0]
  let d=0
  while(d<r.track.length&&qa.tunnel(d)<1)d+=2
  c.distance=d+32
  return qa.tunnel(c.distance)?c.distance:null
 })
 assert.ok(report.tunnel)
 await p.waitForTimeout(400);await snap('tunnel')
 report.fork=await p.evaluate(()=>{
  const r=qa.race,c=r.cars[0],f=r.track.forks[1]
  c.distance=f.entry-4;c.offset=f.side*(r.track.width/2-1.28);c.speed=57;c.boost=.1
  return {entry:f.entry,exit:f.exit}
 })
 await p.keyboard.down('w')
 await p.waitForFunction(()=>qa.race.cars[0].chargeTime>.74)
 await snap('charge')
 await p.waitForFunction(()=>!qa.race.cars[0].branch)
 report.charge=await p.evaluate(()=>{const c=qa.race.cars[0];return {seconds:c.chargeTime,boost:c.boost,rpm:c.rpm,gear:c.gear}})
 assert.ok(report.charge.boost>.3)
 await p.evaluate(()=>{
  const r=qa.race,c=r.cars[0],ramp=r.track.ramps[1]
  c.offset=ramp.offset;c.lateral=0;c.speed=66;c.distance=ramp.start-1
 })
 await p.waitForFunction(()=>qa.race.cars[0].stunt&&qa.race.cars[0].airTime>.29)
 await snap('stunt')
 await p.waitForFunction(()=>!qa.race.cars[0].jump)
 report.landed=true
 assert.deepEqual(errors,[])
 console.log(report)
}finally{
 writeFileSync('evidence/features.json',JSON.stringify(report,null,2));await b.close()
}
