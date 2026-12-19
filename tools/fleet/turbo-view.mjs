import {build} from 'vite'
import {cars} from '../../src/cars.js'
import {readFile,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
const [bundle]=await build({configFile:false,logLevel:'silent',build:{write:false,lib:{entry:'tools/fleet/turbo-preview.js',name:'Turbo',formats:['iife']}}})
const [folder,filename,title]=process.argv.slice(2).filter(x=>x!=='--capture')
const dir='evidence/'+(folder??'highvale')+'/'
const basename=filename??'911-Turbo-S'
const car=title??'Porsche 911 Turbo S'
const slot=cars.findIndex(c=>c.name===car)+1
const local=file=>new URL('../../'+dir+file,import.meta.url)
const model=(await readFile(local(basename+'.glb'))).toString('base64')
const license=await readFile('THREE-LICENSE.txt','utf8')
const font=(await readFile('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2')).toString('base64')
const pageFile=local(basename+'.html')
await writeFile(pageFile,`<!doctype html><html lang="vi"><meta charset=utf-8><title>${car} · Apex Rush</title><meta name=viewport content="width=device-width,initial-scale=1">
<style>@font-face{font-family:Display;src:url(data:font/woff2;base64,${font})}
body{margin:0;background:radial-gradient(ellipse at 52% 70%,#5c6066 0,#2c3033 43%,#111316 85%);font:15px Arial;color:white;overflow:hidden}header,footer{position:absolute;left:5vw;width:90vw;pointer-events:none}header{top:6vh}small{color:#deff38;font-weight:bold;letter-spacing:.16em}h1{font:clamp(30px,5.2vw,70px) Display;margin:.07em 0}footer{bottom:5vh;display:flex;gap:12px;align-items:center;flex-wrap:wrap}button{background:#141619c9;color:white;border:1px solid #ffffff40;padding:.6em 1em;cursor:pointer;font:bold 13px Arial;pointer-events:auto}button:hover,button:focus,button[aria-pressed=true]{background:#deff38;color:black}span{margin-left:auto;color:#dae0e4;font-size:13px}@media(max-width:1160px){span{display:none}footer{gap:6px}}@media(max-height:560px){header{top:2vh}h1{font-size:25px}footer{bottom:2vh}}@media(max-width:650px){footer{gap:6px}button{padding:.55em}span{margin:8px 0}}canvas{display:block}.detail header{padding:12px 15px;background:#0b0f13db;border-left:3px solid #dcff38;top:4vh;width:auto}.detail h1{font-size:22px}.detail small{font-size:10px}.detail span{display:none}</style>
<header><small>APEX RUSH　 /　 ${slot}</small><h1>${car.toUpperCase()}</h1></header>
<footer><button>Toàn xe</button><button>Đầu xe</button><button>Hông</button><button>Chéo sau</button><button>Đuôi xe</button><button>Cản trước</button><button>Hốc bánh</button><button>Cản sau</button><span>Kéo để xoay · Cuộn hoặc chụm để thu phóng</span></footer>
<script type="text/plain" id="model">${model}</script><script>${bundle.output[0].code.replaceAll('</script','<\\/script')}</script><!--${license}\n${await readFile('public/BarlowCondensed-OFL.txt','utf8')}--></html>`)
if(!process.argv.includes('--capture'))process.exit(0)
const browser=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:1440,height:900}})
 p.on('pageerror',e=>console.error(e.message.slice(0,300)))
 await p.goto(pageFile.href)
 await p.waitForSelector('.loaded',{timeout:15000})
 await p.screenshot({path:dir+'preview.jpg',quality:95})
 await p.getByText('Chéo sau').click()
 await p.screenshot({path:dir+'rear.jpg',quality:95})
 for(const [name,id] of [['Cản trước','nose'],['Hốc bánh','arch'],['Cản sau','tail']]){
  await p.getByText(name).click()
  await p.screenshot({path:dir+id+'.jpg',quality:95})
 }
}finally{await browser.close()}
