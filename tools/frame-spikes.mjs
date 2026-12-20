// Measure animation frames including first-use costs, without pausing the race.
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
const args=process.argv.slice(2)
const server=await createServer({configFile:false,envDir:false,server:{host:'127.0.0.1',port:0,hmr:false}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']})
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error'||/Validation Error|THREE.*(Invalid|Error)/.test(m.text()))errors.push(m.text().slice(0,320))})
 await p.addInitScript(()=>{
  let n=34087
  Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
  window.jobs={}
  window.Worker=class extends Worker{
   constructor(url,opts){
    super(url,opts)
    const id=String(url).match(/(dents|paving)-worker/)?.[1]
    if(id)this.addEventListener('message',()=>jobs[id]=(jobs[id]||0)+1)
   }
  }
 })
 await p.route('**/src/main.js*',async route=>{
  const response=await route.fetch()
  const body=(await response.text()).replace('get model()', 'get player(){return vehicles[0].root},get model()').replace('function frame(now){',`
   window.samples=[]
   function frame(now){
    const start=performance.now()
    const stage=window.stage||mode+(mode==='count'?(remaining>1.55?'Close':'Chase'):'')
    try{tick(now)}finally{samples.push([stage,start,performance.now()-start,renderScale])}
   }
   function tick(now){`)
  await route.fulfill({response,body})
 })
 const start=Date.now()
 await p.goto(server.resolvedUrls.local[0]+'?qa'+(args.includes('--gl')?'&gl':''))
 await p.waitForFunction(()=>window.qa?.mode==='home',null,{timeout:120000})
 console.log('garage',Date.now()-start,'ms',await p.evaluate(()=>qa.stats.backend))
 await p.waitForTimeout(750)
 const t=Date.now()
 await p.evaluate(async quality=>{Object.assign(qa.settings,{track:0,quality,crackedGlass:true,fpsLimit:0});await qa.start()},args.includes('--high')?2:1)
 console.log('load',Date.now()-t,'ms')
 await p.waitForFunction(()=>qa.mode==='race',null,{timeout:60000})
 await p.keyboard.down('w')
 await p.waitForFunction(()=>qa.race.time>1.25)
 const rows=await p.evaluate(async()=>{
  const r=qa.race,c=r.cars[0]
  const wait=async n=>{while(n-->0)await new Promise(resolve=>requestAnimationFrame(resolve))}
  window.stage='impact'
  r.impact(c,.97,1,23,false,'rail')
  await wait(15)
  if(!qa.player.getObjectByName('Contact scrape'))throw Error('Missing damage decal')
  while(c.hit>=.28)await wait(1)
  window.stage='repeat'
  r.impact(c,.94,-1,20,false,'body')
  await wait(15)
  if(!qa.glass.every(pane=>pane.mesh.visible))throw Error('Repeat impact did not fracture both sides')
  window.stage='wreck'
  r.wreckCar(c,1,1)
  await wait(22)
  if(!c.wreck)throw Error('No wreck')
  window.stage='recovery'
  while(c.wreck)await wait(1)
  await wait(10)
  if(qa.player.getObjectByName('Contact scrape'))throw Error('Stale damage after recovery')
  return samples
 })
 console.log('worker responses',await p.evaluate(()=>jobs))
 for(const name of new Set(rows.map(r=>r[0]))){
  if(name==='loading'||name==='grid')continue
  const data=rows.flatMap(([stage,ms,cpu,scale],i)=>stage!==name||!rows[i+1]?[]:[[Math.round(rows[i+1][1]-ms),Math.round(cpu),scale]])
  if(!data.length)continue
  const sorted=data.map(x=>x[0]).sort((a,b)=>a-b)
  const max=sorted.at(-1),peak=data.findIndex(d=>d[0]===max)
  console.log(name,data.length,'median',sorted[sorted.length>>1],'max',max,'at',peak,'CPU',data[peak][1],'scale',data.at(-1)[2],'first',data.slice(0,4).map(a=>a[0]).join('/'))
 }
 if(errors.length)throw Error(errors.slice(0,3).join('\n'))
}finally{await browser?.close();await server.close()}
