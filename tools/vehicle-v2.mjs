import {chromium} from 'playwright-core'
import {createServer} from 'vite'
const server=await createServer({server:{host:'127.0.0.1',port:5268},configFile:false,plugins:[{
  name:'inspection-loader',
  resolveId(id){if(id==='/vehicle-inspect.js')return id},
  load(id){if(id==='/vehicle-inspect.js')return "export * from 'three/webgpu'; export {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'"}
}]})
await server.listen()
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('console',m=>{if(!['debug','log'].includes(m.type()))console.log(m.type(),m.text().slice(0,600))})
  page.on('pageerror',e=>console.log(String(e)))
  await page.route('**/inspection.html',route=>route.fulfill({status:200,contentType:'text/html',body:'<html><head><link rel="icon" href="data:,"></head><body style="margin:0"></body></html>'}))
  await page.goto(server.resolvedUrls.local[0]+'inspection.html')
  await page.evaluate(async gl=>{
    const {createCar,installEngine}=await import('/src/cars.js')
    const {studio}=await import('/src/lighting.js')
    const T=await import('/vehicle-inspect.js')
    const {GLTFLoader}=T
    const engine=await new GLTFLoader().loadAsync('/vesper.glb')
    installEngine(engine.scene)
    const r=new T.WebGPURenderer({antialias:true,forceWebGL:gl})
    await r.init()
    console.info('backend',r.backend.constructor.name)
    r.setSize(1280,720);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.15
    document.body.replaceChildren(r.domElement)
    const s=studio(),cam=new T.PerspectiveCamera(32,1280/720,.03,200)
    const current=createCar(7)
    s.add(current.root)
    const bayLight=new T.PointLight(0xffefdd,0,3)
    bayLight.position.set(.32,1.84,1.5);s.add(bayLight)
    let tris=0
    current.root.traverse(o=>{if(o.isMesh)tris+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3})
    console.info('mesh triangles',tris)
    window.review=async view=>{
      const p=[[4.65,1.67,4.37],[.01,1.76,5.82],[4.55,1.7,-4.87],[.115,2.61,2.279],[5.41,1.15,1.01],[4.65,1.67,4.37],[.01,1.76,5.82]][view]
      current.root.getObjectByName('Inspection canopy').visible=view!==3
      bayLight.intensity=view===3?2.25:0
      cam.position.fromArray(p)
      cam.lookAt(0,view===3?.8:.63,view===3?1.65:0)
      if(view>=5)for(let k=0;k<16;k++)current.update(1/60,{speed:35,steer:.7,brake:true,suspension:[.051,.015,.015,-.038],impactSide:view===5?1:0,hit:.78,damage:view===5?.07:.15})
      r.render(s,cam)
      await new Promise(resolve=>requestAnimationFrame(()=>{r.render(s,cam);resolve()}))
    }
  },process.argv.includes('--gl'))
  for(let view=0;view<7;view++){
    await page.evaluate(v=>window.review(v),view)
    await page.screenshot({path:'evidence/vehicle-v2-'+view+'.jpg',quality:95})
  }
}finally{await browser.close();await server.close()}
