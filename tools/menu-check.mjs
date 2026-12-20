import {courseCount,prices,credits,parts} from '../src/career.js'
import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'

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
 await page.evaluate(()=>document.fonts.ready)
 assert.equal(await page.locator('header #sound').count(),0)
 assert.equal(await page.evaluate(()=>qa.settings.laps),2)
 const panel=await page.locator('#quick').boundingBox()
 await page.click('#dots [data-index="4"]')
 assert.equal(await page.textContent('#city'),'Cape Canaveral')
 assert.equal(await page.locator('#city').evaluate(c=>c.scrollWidth<=c.clientWidth),true)
 assert.equal((await page.locator('#quick').boundingBox()).height,panel.height)
 await page.click('#openTracks')
 assert.equal(await page.locator('#tracks [data-map]').count(),courseCount)
 await page.evaluate(()=>Promise.all([...document.querySelectorAll('#tracks img')].map(img=>img.decode())))
 for(const [i,city] of [[8,'Mù Cang Chải'],[9,'Mã Pì Lèng'],[10,'Quy Nhơn']]){
  await page.click('[data-map="'+i+'"]')
  assert.equal(await page.textContent('#city'),city)
  assert.equal(await page.getAttribute('#poster','src'),'/circuits/'+i+'.jpg')
  assert.ok(await page.locator('#city').evaluate(c=>c.scrollWidth<=c.clientWidth),city+' overflows')
  await page.click('#openTracks')
 }
 await page.click('[data-map="10"]')
 await page.click('#next')
 assert.equal(await page.textContent('#city'),'TP.HCM')
 await page.click('#prev')
 assert.equal(await page.textContent('#city'),'Quy Nhơn')
 await page.click('#openTracks')
 await page.click('[data-map="5"]')
 assert.equal(await page.textContent('#city'),'Doha')
 assert.equal(await page.getAttribute('#poster','src'),'/circuits/5.jpg')
 await page.click('#dots [data-index="0"]')
 assert.equal(await page.textContent('#city'),'TP.HCM')
 await page.click('#focusCar')
 assert.ok(await page.locator('#go').isHidden())
 await page.keyboard.press('Escape')
 assert.ok(await page.locator('#go').isVisible())
 for(const [width,height] of [[320,568],[390,844],[844,390],[1024,768],[1280,720]]){
  await page.setViewportSize({width,height})
  const names=await page.evaluate(()=>{
   const city=document.getElementById('city'),quick=document.getElementById('quick')
   const layout=new Set(),clipped=[]
   // Each selection replaces the dots, so resolve each button again.
   const count=document.querySelectorAll('#dots [data-index]').length
   for(let i=count-1;i>=0;i--){
    document.querySelector('#dots [data-index="'+i+'"]').click()
    const label=city.firstElementChild||city
    layout.add([getComputedStyle(label).fontSize,city.offsetTop,quick.offsetHeight].join('/'))
    if(city.scrollWidth>city.clientWidth)clipped.push(city.textContent)
   }
   return {count,variants:layout.size,clipped}
  })
  assert.deepEqual(names,{count:courseCount,variants:1,clipped:[]},'Map titles at '+width+'×'+height)
  const cardsFit=await page.evaluate(()=>{
   document.getElementById('openTracks').click()
   const cards=[...document.querySelectorAll('.circuit')]
   const fits=cards.every(card=>{
    const name=card.querySelector('strong')
    return name.scrollWidth<=name.clientWidth+1&&
     name.getBoundingClientRect().top>=card.querySelector('em').getBoundingClientRect().bottom
   })
   cards[0].click()
   return fits
  })
  assert.ok(cardsFit,'Track cards overlap at '+width+'×'+height)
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
 await page.click('[data-tab="3"]')
 assert.equal(await page.locator('#contracts .contract').count(),4)
 await page.click('#honors')
 assert.equal(await page.locator('#awards .medal').count(),12)
 assert.equal(await page.locator('#awards .earned').count(),0)
 await page.click('[data-prize="11"]')
 assert.match(await page.innerText('#prizeInfo'),/Huyền thoại Apex/i)
 await page.click('[data-prize="0"]')
 assert.match(await page.innerText('#prizeInfo'),/0 \/ 10/)
 assert.match(await page.innerText('.awardCount'),/0 \/ 120/)
 await page.click('[data-shelf="1"]')
 assert.equal(await page.locator('#awards .medal').count(),12)
 await page.click('[data-prize="4"]')
 await page.click('[data-tier="4"]')
 assert.match(await page.innerText('#prizeInfo'),/Kim cương/i)
 assert.match(await page.innerText('#prizeInfo'),/Thắng 60 trận bằng cấu hình gốc/i)
 for(const [width,height] of [[320,568],[390,844],[844,390],[1280,720]]){
  await page.setViewportSize({width,height})
  await page.waitForTimeout(320)
  if(process.env.APEX_AWARDS_DIR)await page.screenshot({path:process.env.APEX_AWARDS_DIR+'/awards-'+width+'.jpg',quality:93})
  const fits=await page.evaluate(()=>[...document.querySelectorAll('#awards button,#prizeInfo')].every(el=>{
   const r=el.getBoundingClientRect()
   return r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1
  }))
  assert.ok(fits,'Trophy cabinet overflow '+width)
 }
 await page.keyboard.press('Escape')
 assert.ok(await page.locator('#awards').isHidden())
 await page.click('[data-tab="1"]')
 const bounds=()=>page.evaluate(()=>['#tuning','#carPrev','#carNext','#pickCar'].map(selector=>{
  const {x,y,width,height}=document.querySelector(selector).getBoundingClientRect()
  return [x,y,width,height].map(Math.round)
 }))
 await page.waitForTimeout(300)
 const anchor=await bounds()
 for(const [slot,file] of [[16,'/modern-cars.txt'],[18,'/collect-cars.txt'],[14,'/modern-cars.txt']]){
  await page.click('#pickCar')
  await page.click('[data-car="'+slot+'"]')
  assert.deepEqual(await bounds(),anchor)
  if(!file){
   assert.equal(await page.locator('.car-credit').count(),0)
   continue
  }
  await page.click('.car-credit')
  assert.equal(await page.locator('#dialog a').last().getAttribute('href'),file)
  await page.click('#dialog button')
 }
 await page.keyboard.press('g')
 await page.evaluate(()=>Promise.all([...document.querySelectorAll('#carGrid img')].map(i=>i.decode())))
 assert.equal(await page.locator('#carGrid button').count(),prices.length)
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
 assert.equal(await page.locator('#model').textContent(),'Lamborghini Huracán STO')
 assert.equal(await page.locator('#go svg').count(),1)
 assert.equal(await page.textContent('#go b'),credits(prices[7]))
 assert.match(await page.textContent('#go'),/Mở khóa xe/)
 await page.waitForFunction(()=>qa.model.root.name===document.querySelector('#model').textContent)
 for(const [width,height] of [[320,568],[390,844],[844,390],[1024,768],[1280,720]]){
  await page.setViewportSize({width,height})
  const fits=await page.locator('#go').evaluate(go=>{
   const rect=go.getBoundingClientRect(),label=go.querySelector('span').getBoundingClientRect()
   return rect.right<=innerWidth&&rect.bottom<=innerHeight&&label.right<=rect.right&&label.bottom<=rect.bottom&&label.top>=rect.top
  })
  assert.ok(fits,'Unlock price clipped at '+width+'×'+height)
  if(width===320)await capture('locked-320')
 }
 await capture('locked')
 await page.click('#settings')
 await page.selectOption('#language','en')
 await page.click('#dialog .primary')
 assert.equal(await page.textContent('#go b'),'148,000 CR')
 await page.click('#go')
 assert.match(await page.textContent('#dialog'),/You need another/)
 await page.click('#dialog .secondary')
 await page.click('#settings')
 await page.selectOption('#language','vi')
 await page.click('#dialog .primary')
 await page.click('[data-panel="power"]')
 assert.equal(await page.locator('[data-buy="unlock"]').count(),0)
 assert.equal(await page.locator('.buy:disabled').count(),3)
 await page.click('[data-panel="paint"]')
 await page.click('#go')
 assert.match(await page.textContent('#dialog'),/Cần thêm/)
 assert.equal(await page.textContent('.quote p:last-child b'),credits(prices[7]))
 await capture('short')
 await page.click('#dialog .secondary')
 assert.equal(await page.getAttribute('[data-panel="paint"]','aria-pressed'),'true')
 assert.equal(await page.evaluate(()=>qa.mode),'home')
 for(let i=0;i<5;i++)await page.click('#carPrev')
 assert.match(await page.locator('#go').textContent(),/Bắt đầu đua/)
 await page.evaluate(n=>qa.settings.career.balance=n,prices[7]+parts.engine.prices[0])
 for(let i=0;i<5;i++)await page.click('#carNext')
 await page.focus('#go')
 await page.keyboard.press('Enter')
 await page.click('#dialog .secondary')
 assert.equal(await page.evaluate(()=>qa.settings.career.owned[7]),false)
 await page.click('#go')
 await capture('confirm')
 await page.click('#dialog .primary')
 assert.deepEqual(await page.evaluate(()=>[qa.settings.career.owned[7],qa.settings.career.balance]),[true,parts.engine.prices[0]])
 await page.click('[data-panel="power"]')
 const ratings=()=>page.locator('.ratings b').allTextContents()
 const before=await ratings()
 await page.click('[data-buy="engine"]')
 await page.click('#dialog .primary')
 const after=await ratings()
 assert.ok(+after[0]>+before[0]&&+after[1]>+before[1]&&after[2]===before[2])
 assert.equal(after.length,4)
 assert.ok(await page.locator('.ratings i').evaluateAll(bars=>bars.every(b=>b.getBoundingClientRect().width>50)))
 await page.click('#stockSetup')
 assert.deepEqual(await ratings(),before)
 await page.click('#stockSetup')
 assert.deepEqual(await ratings(),after)
 await page.click('#honors')
 assert.equal(await page.locator('#awards .earned').count(),0)
 await page.click('[data-prize="1"]')
 assert.match(await page.innerText('#prizeInfo'),/1 \/ 5/)
 await page.click('#awards button')
 assert.equal(await page.evaluate(()=>qa.settings.career.balance),0)
 assert.match(await page.locator('#go').textContent(),/Bắt đầu đua/)
 // Cross the old eight-track boundary through the actual results button.
 await page.click('[data-tab="0"]')
 await page.click('#dots [data-index="7"]')
 await page.evaluate(()=>{qa.settings.career.races=5;qa.settings.career.records.laps=9})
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
 assert.match(await page.innerText('#dialog .awardNotice'),/Chào đường đua/)
 const medal=page.locator('#dialog .raceAwards .prizeSeal').first()
 await medal.waitFor()
 assert.equal(await medal.evaluate(el=>getComputedStyle(el).animationName),'prize-turn')
 await page.waitForTimeout(1500)
 if(process.env.APEX_UNLOCK_SCREEN)await page.screenshot({path:process.env.APEX_UNLOCK_SCREEN,quality:93})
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
 assert.equal(await page.evaluate(()=>qa.race.track.id),8)
 assert.deepEqual(errors,[])
 await mkdir('evidence',{recursive:true})
 await writeFile('evidence/career.json',JSON.stringify({errors,tests:['locked preview','purchase','pause','focus','next stage']},null,2))
 console.log('Settings, locked preview, purchase, pause, keyboard focus and next stage OK')
}finally{
 await browser?.close()
 await server.close()
}
