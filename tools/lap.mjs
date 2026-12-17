import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1366,height:768}})
const errors=[]
p.on('pageerror',e=>errors.push(String(e)))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
try{
 await p.goto((process.env.APEX_URL||'http://127.0.0.1:5189/')+'?qa')
 await p.waitForFunction(()=>window.qa?.mode==='home')
 await p.click('#go')
 await p.waitForFunction(()=>qa.mode==='count')
 await p.keyboard.down('ArrowUp')
 await p.waitForFunction(()=>qa.mode==='race')
 await p.evaluate(()=>{
  window.report={samples:[],last:performance.now(),maxSpeed:0,effects:new Set(),renderer:qa.stats.backend}
  function record(){
   const r=window.report,now=performance.now()
   r.samples.push(now-r.last);r.last=now
   const car=qa.race.cars[0]
   r.maxSpeed=Math.max(r.maxSpeed,car.speed)
   for(const f of ['nitro','drift','jump','branch','hit','draft'])if(car[f])r.effects.add(f)
   if(qa.mode==='race')requestAnimationFrame(record)
  }
  requestAnimationFrame(record)
 })
 for(const [ms,k,down] of [[1700,'ShiftLeft',1],[1800,'ShiftLeft',0],[500,'ArrowRight',1],[500,'Space',1],[450,'ArrowRight',0],[550,'Space',0],[200,'c',1],[50,'c',0],[3000,'ShiftLeft',1],[1900,'ShiftLeft',0]]){
  await p.waitForTimeout(ms);await p.keyboard[down?'down':'up'](k)
 }
 await p.screenshot({path:'evidence/live.jpg',quality:92})
 await p.waitForFunction(()=>qa.mode==='done',null,{timeout:160000})
 const result=await p.evaluate(()=>{
  const r=window.report,c=qa.race.cars[0],a=r.samples.sort((x,y)=>x-y)
  return {userAgent:navigator.userAgent,backend:r.renderer,width:innerWidth,height:innerHeight,frames:a.length,meanFps:a.length*1000/a.reduce((x,y)=>x+y,0),p95FrameMs:a[Math.floor(a.length*.95)],p99FrameMs:a[Math.floor(a.length*.99)],maxKmh:r.maxSpeed*3.6,effects:[...r.effects],time:c.finishTime,rank:c.rank,meters:c.finishDistance,coastMeters:c.distance-c.finishDistance,coastSeconds:qa.race.coastTime,wrecks:c.wreckCount,air:c.totalAir,drift:c.totalDrift,kills:c.kills,credits:qa.settings.career.balance,leaderboard:document.getElementById('dialog').innerText}
 })
 console.log(result,errors)
 writeFileSync('evidence/lap.json',JSON.stringify({...result,errors},null,2))
 await p.screenshot({path:'evidence/real-finish.jpg',quality:94})
 if(errors.length)process.exitCode=1
}finally{await b.close()}
