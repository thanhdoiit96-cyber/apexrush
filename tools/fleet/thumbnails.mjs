// Render local webp previews without fetching the full fleet from the game menu.
// node tools/fleet/thumbnails.mjs [vehicle key or zero-based slot ...]
import {mkdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {cars} from '../../src/cars.js'

const slots=process.argv.slice(2).map(arg=>{
 const index=/^\d+$/.test(arg)?Number(arg):cars.findIndex(c=>c.key===arg)
 if(!cars[index])throw Error('Unknown garage slot or model '+arg)
 return index
})
const target=new URL('../../public/garage/',import.meta.url)
await mkdir(target,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',hmr:false},configFile:false,logLevel:'silent'})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
 const page=await browser.newPage({viewport:{width:360,height:160}})
 page.on('pageerror',console.error)
 await page.goto(server.resolvedUrls.local[0]+'tools/car-review.html?thumbnail')
 await page.waitForFunction(()=>!!window.review)
 for(const i of slots.length?slots:cars.keys()){
  const data=await page.evaluate(async index=>{
   await window.review(index,1)
   return document.querySelector('canvas').toDataURL('image/webp',.91).split(',')[1]
  },i)
  await writeFile(new URL((cars[i].key??'car'+i)+'.webp',target),Buffer.from(data,'base64'))
  console.log(i,cars[i].name)
 }
}finally{await browser?.close();await server.close()}
