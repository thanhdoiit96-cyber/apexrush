// Exercise the actual chase camera and frame graph. Wait for GPU completion
// for timings (not FPS). Leave QA captures in the OS temp folder.
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdir} from 'node:fs/promises'
const args=process.argv.slice(2)
const arg=(name,def)=>args.find(v=>v.startsWith(name+'='))?.split('=')[1]??def
const quality=Number(arg('q',2)),width=Number(arg('w',960)),frames=Number(arg('frames',6))
const path=join(tmpdir(),'apex-'+arg('tag','frames'))
await mkdir(path,{recursive:true})
const server=await createServer({configFile:false,envDir:false,define:{'import.meta.env.VITE_APEX_API_URL':"''"},server:{host:'127.0.0.1',port:0,hmr:false}})
await server.listen()
let browser
const errors=new Set()
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width,height:Math.round(width*9/16)},reducedMotion:'reduce'})
 const error=msg=>{if(!errors.has(msg)){console.error(msg.slice(0,700));errors.add(msg)}}
 page.on('pageerror',e=>error(e.stack||e.message))
 page.on('console',m=>{if(m.type()==='error'||/Validation Error|THREE.*(Invalid|Error)/.test(m.text()))error(m.text())})
 await page.route('**/src/main.js*',async route=>{
  const response=await route.fetch()
  const body=(await response.text()).replace('get model()', 'get renderer(){return renderer},set timer(t){time=t},get model()')
  await route.fulfill({response,body:body.replace('drawRace(visualDt)','drawRace(visualDt);window.lastDraw=now')})
 })
 await page.addInitScript(()=>{let n=34087;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)})
 await page.goto(server.resolvedUrls.local[0]+'?qa'+(args.includes('--gl')?'&gl':''))
 await page.waitForFunction(()=>window.qa?.mode==='home',null,{timeout:90000})
 console.log(path,await page.evaluate(()=>{
  const b=qa.renderer.backend,a=b.device?.adapterInfo,gl=b.gl
  return [qa.stats.backend,a?[a.vendor,a.architecture,a.description]:gl?.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL)]
 }))
 const routes=args.filter(x=>/^\d+(:\d+)*$/.test(x))
 for(const item of routes.length?routes:['0:152:760','7:1300','6:195']){
  const [track,...stations]=item.split(':').map(Number)
  await page.evaluate(async cfg=>{Object.assign(qa.settings,cfg);await qa.start()},{quality,track,muted:true,fpsLimit:Number(arg('fps',-1))})
  if(args.includes('--drive')){
   // Measure actual presentation cadence separately from GPU-fenced samples.
   await page.waitForFunction(()=>qa.mode==='race',null,{timeout:90000})
   await page.keyboard.down('w')
   const run=await page.evaluate(async()=>{
    const car=qa.race.cars[0],start=car.distance
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    let last=window.lastDraw
    if(!Number.isFinite(last))throw Error('Race draw timing hook was not installed')
    const times=[]
    while(times.length<120){
     await frame()
     const now=window.lastDraw
     if(now===last)continue
     times.push(now-last)
     last=now
    }
    times.sort((a,b)=>a-b)
    return {metres:Math.round(car.distance-start),fps:Math.round(120000/times.reduce((a,b)=>a+b)),
     p95:Math.round(times[113]),scale:qa.stats.renderScale,cars:qa.race.cars.length}
   })
   await page.keyboard.up('w')
   if(run.metres<=0)throw Error('Vehicle did not move')
   console.log('drive',track,JSON.stringify(run))
   await page.screenshot({path:join(path,track+'-drive.jpg'),quality:93})
   await page.evaluate(()=>qa.home())
   continue
  }
  await page.keyboard.press('Escape')
  for(const d of stations.length?stations:[100]){
   const result=await page.evaluate(async({d,frames,grid,offset})=>{
    const {renderer,race}=qa,{backend,info}=renderer
    const flush=async()=>{if(backend.device)await backend.device.queue.onSubmittedWorkDone()
     else backend.gl.readPixels(0,0,1,1,backend.gl.RGBA,backend.gl.UNSIGNED_BYTE,new Uint8Array(4))}
    await new Promise(resolve=>requestAnimationFrame(resolve))
    document.getElementById('overlay').hidden=document.getElementById('hud').hidden=true
    const p=race.cars[0]
    if(!grid)race.traffic=[]
    if(offset!==null)p.offset=offset
    for(const c of race.cars){
     c.retired=!!c.id&&!grid
     Object.assign(c,{distance:d+9*c.id,speed:51,throttle:.7,clutch:1,rpm:5820})
    }
    qa.timer=10
    qa.drawRace(.85);qa.drawRace(.016)
    await flush()
    const samples=[]
    info.autoReset=false
    for(let i=0;i<frames;i++){
     // Yield one browser frame so Three updates the post-processing
     // frame ID even when WebGL readPixels completes synchronously.
     await new Promise(resolve=>requestAnimationFrame(resolve))
     qa.timer=10+i/60
     for(const c of race.cars)c.distance+=.85
     info.reset()
     const start=performance.now()
     qa.drawRace(1/60)
     const ms=performance.now()-start
     await flush()
     samples.push([performance.now()-start,ms,info.render.drawCalls,info.render.triangles])
    }
    info.autoReset=true
    const median=k=>Math.round(samples.map(row=>row[k]).sort((a,b)=>a-b)[Math.floor(frames/2)])
    return {distance:p.distance,ms:median(0),submit:median(1),draws:median(2),triangles:median(3),MB:Math.round(info.memory.total/1048576)}
   },{d,frames,grid:args.includes('--grid'),offset:arg('offset')==null?null:Number(arg('offset'))})
   await page.screenshot({path:join(path,track+'-'+d+'.jpg'),quality:93})
   console.log(track,d,JSON.stringify(result))
  }
  await page.evaluate(()=>qa.home())
 }
 if(errors.size)throw Error(errors.size+' browser errors')
}finally{await browser?.close();await server.close()}
