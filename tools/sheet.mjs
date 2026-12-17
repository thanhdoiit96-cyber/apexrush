import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
const b=await chromium.launch({channel:'msedge',headless:true})
try{
const p=await b.newPage({viewport:{width:1280,height:1440}})
for (const prefix of ['track','ramp']){
 await p.setContent('<style>body{margin:0;display:grid;grid-template-columns:1fr 1fr}img{width:640px;height:360px}</style>'+Array.from({length:8},(_,i)=>'<img src="data:image/jpeg;base64,'+readFileSync('evidence/'+prefix+'-'+i+'.jpg','base64')+'">').join(''))
 await p.screenshot({path:'evidence/'+prefix+'s.jpg',quality:92})
}
}finally{await b.close()}
