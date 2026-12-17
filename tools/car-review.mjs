import { chromium } from 'playwright-core'
import { createServer } from 'vite'
const server = await createServer({server:{host:'127.0.0.1',port:5251},configFile:false})
await server.listen()
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try {
 const page=await browser.newPage({viewport:{width:1050,height:610}})
 const mode=process.argv[2]||''
 page.on('pageerror',e=>console.error(e));page.on('console',m=>{if(!['debug','log'].includes(m.type()))console.error(m.text())})
 await page.goto(server.resolvedUrls.local[0]+'tools/car-review.html?'+mode)
 await page.waitForFunction(()=>!!window.review)
 for(const [i,v] of [[0,0],[0,1],[0,2],[2,0],[6,0],[5,1],[4,2]]){
   await page.evaluate(([i,v])=>window.review(i,v),[i,v])
   await page.screenshot({path:'evidence/car-'+mode+i+'-'+v+'.jpg',quality:94})
 }
} finally { await browser.close();await server.close() }
