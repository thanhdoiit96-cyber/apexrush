// Render the static social card with the game's own launch art and typeface.
import {chromium} from 'playwright-core'
import {readFile} from 'node:fs/promises'
const asset=async path=>(await readFile(path)).toString('base64')
const hero=await asset('public/launch.jpg')
const font=await asset('src/fonts/FzMontserrat-VF.woff2')
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await browser.newPage({viewport:{width:1200,height:630}})
 await p.setContent(`<!doctype html><html lang="vi"><style>
 @font-face{font-family:AR;src:url(data:font/woff2;base64,${font});font-weight:100 900}
 body{margin:0;color:white;font:800 24px AR;background:#050c17}
 main{height:630px;box-sizing:border-box;padding:74px 62px;
 background:linear-gradient(90deg,#060f1ef2,#06142444 52%,transparent 75%),url(data:image/jpeg;base64,${hero}) center/cover}
 header{display:flex;align-items:center;gap:20px;letter-spacing:.21em;font-size:20px}
 header:before{content:'';width:67px;height:12px;transform:skew(-24deg);background:#58f3cc}
 h1{font:900 136px/.84 AR;margin:59px 0 60px 2px;letter-spacing:-.07em;transform:skew(-12deg);text-shadow:0 6px 24px #0008}
 span{color:#58f3cc}
 footer{font-style:italic;font-size:33px;letter-spacing:-.04em}
 p{font-size:18px;color:#d5e4ea;letter-spacing:.08em;margin-top:14px}
 </style><main><header>WORLD SERIES</header><h1>APEX<br><span>RUSH</span></h1>
 <footer>Đua cùng tôi?</footer><p>24 XE　 /　 11 ĐƯỜNG ĐUA</p></main></html>`)
 await p.evaluate(()=>document.fonts.ready)
 await p.screenshot({path:'public/share.jpg',quality:93})
}finally{await browser.close()}
