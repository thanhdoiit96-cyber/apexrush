import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'

const server=await createServer({define:{'import.meta.env.VITE_APEX_API_URL':"''"},server:{host:'127.0.0.1',port:5292,strictPort:true,hmr:false}})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const wait=mode=>page.waitForFunction(value=>window.qa?.mode===value,mode,{timeout:60000})
 const capture=async name=>{
  if(process.argv.includes('--capture'))await page.screenshot({path:'evidence/menu-'+name+'.jpg',quality:92})
 }
 const slider=async (key,n)=>page.locator('#'+key).evaluate((input,value)=>{
  input.value=value
  input.dispatchEvent(new Event('input',{bubbles:true}))
  if(input.nextElementSibling.textContent!==value+'%')throw Error('Incorrect volume display')
 },n)
 await page.goto(server.resolvedUrls.local[0]+'?qa&gl')
 await wait('home')
 assert.equal(await page.locator('header #sound').count(),0)
 await page.click('#openTracks')
 assert.equal(await page.locator('#tracks [data-map]').count(),8)
 await page.evaluate(()=>Promise.all([...document.querySelectorAll('#tracks img')].map(img=>img.decode())))
 await page.click('[data-map="5"]')
 assert.equal(await page.textContent('#city'),'Dubai')
 assert.equal(await page.getAttribute('#poster','src'),'/circuits/5.jpg')
 await page.click('#dots [data-index="0"]')
 assert.equal(await page.textContent('#city'),'Tokyo')
 await page.click('#focusCar')
 assert.ok(await page.locator('#go').isHidden())
 await page.keyboard.press('Escape')
 assert.ok(await page.locator('#go').isVisible())
 for(const [width,height] of [[320,568],[390,844],[844,390],[1024,768],[1280,720]]){
  await page.setViewportSize({width,height})
  const fits=await page.evaluate(()=>{
   const rect=s=>document.querySelector(s).getBoundingClientRect()
   const nav=rect('#multiple'),wallet=rect('#wallet'),go=rect('#go')
   return nav.right<=innerWidth&&(nav.right<=wallet.left||nav.top>=wallet.bottom)
    &&go.right<=innerWidth&&rect('#quick').bottom<=rect('footer').top
  })
  assert.ok(fits,'Main menu overflow at '+width+'×'+height)
 }
 await page.click('#settings')
 assert.equal(await page.locator('#dialog input[type=range]').count(),3)
 await page.selectOption('#quality','0')
 await slider('masterVolume',72)
 await slider('musicVolume',35)
 await slider('effectsVolume',86)
 await page.check('#sound')
 await capture('audio')
 await page.click('#dialog .primary')
 await page.reload()
 await wait('home')
 const volumes=()=>page.evaluate(()=>{
  const {masterVolume,musicVolume,effectsVolume,muted}=qa.settings
  return [masterVolume,musicVolume,effectsVolume,muted]
 })
 assert.deepEqual(await volumes(),[72,35,86,true])
 await page.click('[data-tab="1"]')
 const bounds=()=>page.evaluate(()=>['#tuning','#carPrev','#carNext','#pickCar'].map(selector=>{
  const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect()
  return [x,y,width,height].map(Math.round)
 }))
 await page.waitForTimeout(300)
 const anchor=await bounds()
 await page.keyboard.press('g')
 await page.evaluate(()=>Promise.all([...document.querySelectorAll('#carGrid img')].map(i=>i.decode())))
 assert.equal(await page.locator('#carGrid button').count(),24)
 await page.click('[data-owned="1"]')
 assert.equal(await page.locator('[data-car="4"]').isVisible(),false)
 await page.click('[data-owned="0"]')
 await page.fill('#findCar','05')
 await page.press('#findCar','Enter')
 assert.equal(await page.textContent('#model'),'Aston Martin Valkyrie')
 assert.equal(await page.getAttribute('[data-panel="paint"]','aria-pressed'),'true')
 assert.equal(await page.evaluate(()=>qa.mode),'home')
 assert.deepEqual(await bounds(),anchor)
 await page.click('#pickCar')
 await page.keyboard.press('Escape')
 assert.ok(await page.locator('#collection').isHidden())
 await page.click('#carselect')
 await page.click('[data-car="0"]')
 for(let i=0;i<7;i++){
  await page.click('#carNext')
  assert.deepEqual(await bounds(),anchor)
 }
 assert.equal(await page.locator('#model').textContent(),'Vesper LM')
 assert.equal(await page.locator('#go svg').count(),1)
 assert.equal(await page.locator('#go').textContent(),'')
 await capture('locked')
 await page.click('#go')
 assert.equal(await page.locator('[data-buy="unlock"]').isDisabled(),true)
 await page.locator('#go').focus()
 await page.keyboard.press('Enter')
 assert.equal(await page.evaluate(()=>qa.mode),'home')
 for(let i=0;i<5;i++)await page.click('#carPrev')
 assert.match(await page.locator('#go').textContent(),/Bắt đầu đua/)
 await page.evaluate(()=>qa.settings.career.balance=3000)
 for(let i=0;i<5;i++)await page.click('#carNext')
 await page.click('#go')
 await page.click('[data-buy="unlock"]')
 await page.click('#dialog .primary')
 assert.deepEqual(await page.evaluate(()=>[qa.settings.career.owned[7],qa.settings.career.balance]),[true,0])
 assert.match(await page.locator('#go').textContent(),/Bắt đầu đua/)
 await page.click('#go')
 await wait('race')
 await page.keyboard.press('m')
 assert.deepEqual(await volumes(),[72,35,86,false])
 await page.keyboard.press('Escape')
 await wait('paused')
 await slider('musicVolume',0)
 await page.click('#dialog .primary')
 await wait('race')
 assert.deepEqual(await volumes(),[72,0,86,false])
 // Advance to the finish camera without driving a full lap.
 await page.evaluate(()=>Object.assign(qa.race.cars[0],{distance:qa.race.goal-.01,speed:40}))
 await wait('done')
 await page.mouse.move(0,0)
 const next=page.locator('#dialog .primary')
 assert.equal(await next.textContent(),'Chặng tiếp theo')
 await page.keyboard.press('Tab')
 await page.keyboard.press('Shift+Tab')
 await page.waitForTimeout(300)
 for(const [width,height] of [[1280,720],[390,844],[320,568]]){
  await page.setViewportSize({width,height})
  await next.scrollIntoViewIfNeeded()
  const info=await next.evaluate(b=>{
   const style=getComputedStyle(b)
   const range=document.createRange()
   range.selectNodeContents(b)
   const rect=b.getBoundingClientRect()
   return {focus:b.matches(':focus-visible'),hover:b.matches(':hover'),fg:style.color,bg:style.backgroundColor,
    fits:[...range.getClientRects()].every(r=>r.left>rect.left+.06*rect.width&&r.right<rect.right-.06*rect.width)}
  })
  console.log(width,info)
  assert.ok(info.focus&&!info.hover&&info.fg!==info.bg&&info.fits)
  await capture('result-'+width)
 }
 await next.click()
 await wait('count')
 assert.equal(await page.evaluate(()=>qa.race.track.id),1)
 assert.deepEqual(errors,[])
 await writeFile('evidence/career.json',JSON.stringify({errors,tests:['locked preview','purchase','pause','focus','next stage']},null,2))
 console.log('Settings, locked preview, purchase, pause, keyboard focus and next stage OK')
}finally{
 await browser?.close()
 await server.close()
}
