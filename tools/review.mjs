import {courseCount} from '../src/career.js'
import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
const gl=process.argv.includes('gl'),all=process.argv.includes('all')
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']})
const page=await b.newPage({viewport:{width:1366,height:768}})
const errors=[],metrics=[]
page.on('pageerror',e=>{console.log('PAGE',e);errors.push(String(e))})
page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){console.log(m.type(),m.text().slice(0,650));if(m.type()==='error')errors.push(m.text().slice(0,550))}})
const snap=async n=>page.screenshot({path:'evidence/'+(gl?'gl-':'')+n+'.jpg',quality:92})
const state=mode=>page.waitForFunction(m=>window.qa?.mode===m,mode,{timeout:45000})
try{
 await page.goto((process.env.APEX_URL||'http://127.0.0.1:5188/')+'?qa'+(gl?'&gl':''))
 await state('home')
 await page.waitForTimeout(800)
 await snap('garage')
 await page.click('[data-tab="1"]')
 await page.click('#carNext');await page.click('[data-value="#2877ff"]');await snap('tune')
 await page.click('#carPrev');await page.click('[data-value="#ff5609"]');await page.click('[data-tab="0"]')
 await page.click('#go');await state('count')
 await page.waitForTimeout(450);await snap('grid')
 await page.keyboard.down('w');await state('race')
 await page.waitForFunction(()=>qa.race.time>1)
 await page.keyboard.down('Shift');await page.keyboard.down('d');await page.waitForTimeout(300);await page.keyboard.up('d')
 await snap('nitro')
 await page.keyboard.up('Shift');await page.keyboard.up('w')
 await page.keyboard.press('Escape');await state('paused')
 console.log('Pause',await page.evaluate(()=>[qa.race.time,qa.race.cars[0].speed,qa.stats]))
 await page.getByText('Đua lại',{exact:true}).click();await state('count')
 await page.keyboard.press('Escape');await page.getByText('Về garage',{exact:true}).click();await state('home')
 for(let i=0;i<(all?courseCount:1);i++){
  await page.evaluate(async i=>{qa.settings.track=i;await qa.start()},i)
  await page.waitForTimeout(400)
  await snap('track-'+i)
  const result=await page.evaluate(async()=>{
   const t=qa.race.track,p=qa.race.cars[0],frames=[]
   let last=performance.now()
   for(let j=0;j<32;j++){await new Promise(requestAnimationFrame);const n=performance.now();if(j>4)frames.push(n-last);last=n}
   return {id:t.id,fps:1000*frames.length/frames.reduce((a,b)=>a+b,0),...qa.stats}
  })
  console.log(result);metrics.push(result)
  await page.evaluate(()=>{const t=qa.race.track,p=qa.race.cars[0];p.distance=t.ramps[0].start-38;p.offset=t.ramps[0].offset})
  await page.waitForTimeout(270);await snap('ramp-'+i)
  await page.evaluate(()=>{for(let j=0;j<20000&&!qa.race.finished;j++)qa.race.step(1/120,{gas:true,steer:0})})
  await state('done')
  if(i===0)await snap('finish')
  await page.getByText('Về garage',{exact:true}).click();await state('home')
 }
} catch(e){await snap('error');console.log(await page.locator('#boot').innerText());throw e}
finally{writeFileSync('evidence/'+(gl?'gl-':'')+'profile.json',JSON.stringify({metrics,errors},null,2));await b.close()}
if(errors.length)process.exitCode=1
