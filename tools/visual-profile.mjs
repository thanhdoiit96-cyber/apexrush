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
  let body=(await response.text()).replace('get model()', 'get vehicles(){return vehicles},get camera(){return camera},get renderer(){return renderer},set timer(t){time=t},get model()')
  // A repeatable camera path for streaming and shader stalls. This mode
  // measures rendering cadence only. Use --drive to include real physics.
  if(args.includes('--lap')){
   if(!body.includes('race.step(1/120,cmd)'))throw Error('Missing fixed step hook')
   body=body.replace('race.step(1/120,cmd)',`
    race.time+=1/120
    for(const car of race.cars){
     car.distance+=.72
     car.speed=86.4
     car.throttle=.84
     car.rpm=5800
    }`).replace('get model()', 'get cap(){return suggestedFPS},get model()')
  }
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
  await page.evaluate(async cfg=>{
   Object.assign(qa.settings,cfg)
   // Direct QA assignments bypass the settings dialog's resolution change.
   window.dispatchEvent(new Event('resize'))
   await qa.start()
  },{quality,track,muted:true,fpsLimit:Number(arg('fps',-1))})
  console.log('canvas',track,await page.evaluate(()=>[qa.renderer.domElement.width,qa.renderer.domElement.height]))
  if(args.includes('--lap')){
   await page.waitForFunction(()=>qa.mode==='race',null,{timeout:90000})
   const length=await page.evaluate(()=>qa.race.track.length)
   for(let start=0;start<length;start+=1000){
    const end=Math.min(start+1000,length)
    console.log('lap',track,start,await page.evaluate(async end=>{
     const times=[],car=qa.race.cars[0],start=performance.now()
     let last=window.lastDraw
     if(!Number.isFinite(last))throw Error('Missing render hook')
     while(car.distance<end){
      await new Promise(requestAnimationFrame)
      if(performance.now()-start>60000)throw Error('Lap stalled')
      if(last!==window.lastDraw){
       times.push(window.lastDraw-last)
       last=window.lastDraw
      }
     }
     times.sort((a,b)=>a-b)
     return {fps:Math.round(1000*times.length/times.reduce((a,b)=>a+b)),
      p95:Math.round(times[Math.floor(times.length*.95)]),max:Math.round(times.at(-1)),
      stalls:times.filter(t=>t>50).length,auto:qa.cap,scale:qa.stats.renderScale}
    },end))
   }
   await page.evaluate(()=>qa.home())
   continue
  }
  if(args.includes('--drive')){
   // Measure actual presentation cadence separately from GPU-fenced samples.
   await page.waitForFunction(()=>qa.mode==='race',null,{timeout:90000})
   await page.keyboard.down('w')
   const run=await page.evaluate(async driveFrames=>{
    if(!Number.isInteger(driveFrames)||driveFrames<1)throw Error('Invalid driveFrames')
    const car=qa.race.cars[0],start=car.distance
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
    let last=window.lastDraw
    if(!Number.isFinite(last))throw Error('Race draw timing hook was not installed')
    const times=[]
    while(times.length<driveFrames){
     await frame()
     const now=window.lastDraw
     if(now===last)continue
     times.push(now-last)
     last=now
    }
    times.sort((a,b)=>a-b)
    return {metres:Math.round(car.distance-start),fps:Math.round(1000*times.length/times.reduce((a,b)=>a+b)),
     p95:Math.round(times[Math.ceil(times.length*.95)-1]),scale:qa.stats.renderScale,cars:qa.race.cars.length}
   },Number(arg('driveFrames',120)))
   await page.keyboard.up('w')
   if(run.metres<=0)throw Error('Vehicle did not move')
   console.log('drive',track,JSON.stringify(run))
   await page.screenshot({path:join(path,track+'-drive.jpg'),quality:93})
   await page.evaluate(()=>qa.home())
   continue
  }
  if(args.includes('--cockpit'))await page.keyboard.press('c')
  await page.keyboard.press('Escape')
  for(const d of stations.length?stations:[100]){
   const result=await page.evaluate(async({d,frames,grid,offset,breakdown,boost,yaw})=>{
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
    if(boost)Object.assign(p,{nitro:true,throttle:1})
    if(yaw){
     Object.assign(p,{yaw,drift:true,steer:Math.sign(yaw)})
     race.contain(p,d)
    }
    qa.timer=10
    qa.drawRace(.85);qa.drawRace(.016)
    await flush()
    const samples=[]
    const totals={}
    if(breakdown){
     await new Promise(resolve=>requestAnimationFrame(resolve))
     const draw=backend.draw
     backend.draw=function(obj,...args){
      const c=obj.camera,o=obj.object
      let root=o,vehicle
      while(root.parent&&!root.parent.isScene){
       if(!vehicle&&qa.vehicles.some(v=>v.root===root))vehicle=true
       root=root.parent
      }
      const pass=c===qa.camera?'main':c.isOrthographicCamera?(root.parent?.isScene?'shadow':'post'):
       c.parent?.type==='CubeCamera'?'probe':'mirror'
      const key=pass+' '+(vehicle?'car':root.name||root.type)
      const row=totals[key]??=[0,0]
      const before=info.render.triangles
      const result=draw.call(this,obj,...args)
      row[0]++;row[1]+=info.render.triangles-before
      return result
     }
     try{qa.drawRace(1/60)}finally{backend.draw=draw}
    }
    info.autoReset=false
    for(let i=0;i<frames;i++){
     // Yield one browser frame so Three updates the post-processing
     // frame ID even when WebGL readPixels completes synchronously.
     await new Promise(resolve=>requestAnimationFrame(resolve))
     qa.timer=10+i/60
     for(const c of race.cars)c.distance+=.85
     if(yaw)race.contain(p,p.distance)
     info.reset()
     const start=performance.now()
     qa.drawRace(1/60)
     const ms=performance.now()-start
     await flush()
     samples.push([performance.now()-start,ms,info.render.drawCalls,info.render.triangles])
    }
    info.autoReset=true
    const median=k=>Math.round(samples.map(row=>row[k]).sort((a,b)=>a-b)[Math.floor(frames/2)])
    return {totals:breakdown?totals:undefined,distance:p.distance,ms:median(0),submit:median(1),draws:median(2),triangles:median(3),MB:Math.round(info.memory.total/1048576)}
   },{d,frames,boost:args.includes('--boost'),yaw:Number(arg('yaw',0)),breakdown:args.includes('--breakdown'),grid:args.includes('--grid'),offset:arg('offset')==null?null:Number(arg('offset'))})
   await page.screenshot({path:join(path,track+'-'+d+'.jpg'),quality:93})
   console.log(track,d,JSON.stringify(result))
  }
  await page.evaluate(()=>qa.home())
 }
 if(errors.size)throw Error(errors.size+' browser errors')
}finally{await browser?.close();await server.close()}
