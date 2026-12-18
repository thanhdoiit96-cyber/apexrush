// Render identical camera angles with the production garage lights and post processing.
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const args=process.argv.slice(2),gl=args.includes('gl')
const out='evidence/finishes/'+(args.includes('before')?'before':gl?'gl':'after')
await mkdir(out,{recursive:true})
const server=await createServer({configFile:false,server:{host:'127.0.0.1',port:5272,hmr:false},
 plugins:[{
  name:'inspection-imports',
  resolveId(id){if(id==='/inspection.js')return id},
  load(id){if(id==='/inspection.js')return "export * from 'three/webgpu';export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'"}
 }]})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-webgpu','--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1060,height:560}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,500))}})
 await page.route('**/preview.html',r=>r.fulfill({contentType:'text/html',body:'<link rel="icon" href="data:,"><body style="margin:0">'}))
 await page.goto(server.resolvedUrls.local[0]+'preview.html')
 const names=await page.evaluate(async gl=>{
  const T=await import('/inspection.js')
  const {cars,createCar,installEngine}=await import('/src/cars.js')
  const {prepareCar}=await import('/src/fleet.js')
  const {studio,shadow}=await import('/src/lighting.js')
  const {cinema}=await import('/src/cinema.js')
  installEngine((await new T.GLTFLoader().loadAsync('/vesper.glb')).scene)
  const r=new T.WebGPURenderer({antialias:true,forceWebGL:gl})
  await r.init()
  r.setSize(innerWidth,innerHeight)
  r.shadowMap.enabled=true
  r.shadowMap.type=T.PCFShadowMap
  r.toneMapping=T.ACESFilmicToneMapping
  r.toneMappingExposure=1.15
  document.body.appendChild(r.domElement)
  const scene=studio(1),cam=new T.PerspectiveCamera(32,innerWidth/innerHeight,.08,400)
  const display=cinema(r,scene,cam,-1,1)
  let model,contact
  window.shot=async(i,end)=>{
   const spec=cars[i]
   if(model?.root.name!==spec.name){
    if(model)for(const group of [model.root,contact]){
     scene.remove(group)
     group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    }
    await prepareCar(spec)
    model=createCar(i,spec.key?{}:{color:['#ff5708','#2877ff','#971925','#ffbe28','#81b631','#c5cfdf','#0d848a','#ff5708'][i]})
    scene.add(model.root)
    contact=shadow(scene,model.root)
    contact.position.y=.012
   }
   cam.position.set(3.72,spec.suv?1.96:1.55,end*4.87).multiplyScalar(spec.length/4.62)
   cam.lookAt(0,spec.roof*.49,0)
   model.update(0,{distance:0})
   display.draw()
   await new Promise(resolve=>requestAnimationFrame(()=>{display.draw();resolve()}))
   return r.backend.constructor.name
  }
  return cars.map(c=>c.name)
 },gl)
 const ids=args.filter(a=>/^\d+$/.test(a)).map(Number)
 for(const i of ids.length?ids:names.keys()){
  for(const end of [-1,1]){
   const backend=await page.evaluate(([i,e])=>shot(i,e),[i,end])
   await page.screenshot({path:out+'/'+i+'-'+end+'.jpg',quality:96})
   if(end===1)console.log(i,names[i],backend)
  }
 }
 assert.deepEqual(errors,[])
 await writeFile(out+'/names.json',JSON.stringify(names))
 if(!ids.length&&out.endsWith('/after')){
  const before=await readFile('evidence/finishes/before/names.json','utf8').catch(()=>null)
  if(before){
   assert.deepEqual(JSON.parse(before),names)
   const template=await readFile(new URL('compare.html',import.meta.url),'utf8')
   const html=template.replace('CAR_NAMES',JSON.stringify(names))
    .replace('13 xe',names.length+' xe')
    .replace('aspect-ratio:2','aspect-ratio:1060/560')
    .replace("+'-'+side+'.jpg'","+'-'+(side==='front'?-1:1)+'.jpg'")
    .replace('cùng góc máy và ánh sáng','cùng góc máy trong garage')
    .replace(/<nav>\s*<a href="launch.jpg">.*?<\/nav>/,'')
   await writeFile('evidence/finishes/compare.html',html)
   await page.goto(server.resolvedUrls.local[0]+'evidence/finishes/compare.html')
   await page.selectOption('select',String(names.length-1))
   await page.click('[data-side="rear"]')
   await page.locator('img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())))
   assert.deepEqual(errors,[])
  }
 }
}finally{
 await browser?.close()
 await server.close()
}
