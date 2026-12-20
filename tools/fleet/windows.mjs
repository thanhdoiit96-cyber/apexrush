// Exercise the shipped launcher without the dev server or the QA API.
import {chromium} from 'playwright-core'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import specs from '../../src/fleet.json' with {type:'json'}
import {garageKeys} from '../../src/career.js'

const root=new URL('../../',import.meta.url)
const app=spawn(process.execPath,['tools/play.mjs'],{
  cwd:root,env:{...process.env,APEX_PORT:'5192'},windowsHide:true
})
let browser
try{
  const [line]=await once(app.stdout,'data',{signal:AbortSignal.timeout(15000)})
  const url=line.toString().match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
  console.log(url)
  for(const spec of specs)for(const suffix of ['','-low']){
    const file='fleet/'+spec.key+suffix+'.glb'
    const response=await fetch(url+file)
    assert.equal(response.status,200,file)
    assert.equal(response.headers.get('content-type'),'model/gltf-binary')
    const expected=await readFile(new URL('public/'+file,root))
    assert.ok(expected.equals(Buffer.from(await response.arrayBuffer())),file)
  }
  assert.equal((await fetch(url+'src/fleet.json')).status,404)
  console.log('All 10 shipped GLBs match public/')
  browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[],report=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  await page.goto(new URL('evidence/fleet/Apex-Rush.html',root).href)
  for(const spec of specs){
    await page.getByRole('button',{name:spec.name,exact:true}).click()
    await page.locator('img').evaluate(img=>img.decode())
    assert.equal(await page.locator('h1').textContent(),spec.name)
    await page.getByRole('button',{name:'Bảng thiết kế'}).click()
    await page.locator('img').evaluate(img=>img.decode())
    await page.getByRole('button',{name:'Trước',exact:true}).click()
  }
  console.log('Offline gallery OK')
  // A fresh isolated context needs a funded guest profile for race checks.
  await page.addInitScript(count=>{
    if(location.protocol==='http:'&&!localStorage.getItem('apex-v2'))localStorage.setItem('apex-v2',JSON.stringify({
     car:0,track:0,laps:1,tune:{},best:{},career:{owned:Array(count).fill(true)}
    }))
  },garageKeys.length)
  await page.goto(url)
  await page.locator('#boot').waitFor({state:'hidden',timeout:60000})
  await page.click('[data-tab="1"]')
  for(const spec of specs){
    const loaded=page.waitForResponse(r=>r.url()===url+'fleet/'+spec.key+'.glb')
    await page.click('#pickCar')
    await page.click('[data-car="'+garageKeys.indexOf(spec.key)+'"]')
    assert.equal(await (await loaded).finished(),null)
    assert.equal(await page.locator('#model').textContent(),spec.name)
    await page.locator('[data-set="color"].on').waitFor()
    assert.equal(await page.locator('[data-set="color"].on').getAttribute('data-value'),spec.color)
    await page.click('#go')
    await page.waitForSelector('#hud',{timeout:90000})
    await page.keyboard.down('w')
    await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>40,null,{timeout:90000})
    await page.keyboard.up('w')
    const speed=Number(await page.locator('#speed').textContent())
    report.push({model:spec.name,kmh:speed})
    console.log(spec.name,speed,'km/h')
    await page.keyboard.press('Escape')
    await page.getByRole('button',{name:'Về garage',exact:true}).click()
    await page.click('[data-tab="1"]')
  }
  await page.reload()
  await page.locator('#boot').waitFor({state:'hidden',timeout:60000})
  assert.equal(await page.locator('#model').textContent(),specs.at(-1).name)
  await writeFile(new URL('evidence/fleet/windows.json',root),JSON.stringify({report,errors},null,2))
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  app.kill()
}
