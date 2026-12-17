import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {spawn} from 'node:child_process'
const type={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.glb':'model/gltf-binary'}
const host='127.0.0.1'
const app=createServer(async (req,res)=>{
  const file=req.url.split('?')[0]||'/'
  const key=file==='/'?'/index.html':file
  if(!/^\/(index\.html|light\.glb|gate\.glb|vesper\.glb|assets\/[\w.-]+\.(css|js))$/.test(key)){
    res.writeHead(404);res.end();return
  }
  try{
    const data=await readFile(new URL('../dist'+key,import.meta.url))
    res.writeHead(200,{'Content-Type':type[extname(key)],'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff'})
    res.end(data)
  }catch{res.writeHead(404);res.end()}
})
app.on('error',e=>{
 if(e.code==='EADDRINUSE')app.listen(0,host)
 else throw e
})
app.on('listening',()=>{
 const url='http://'+host+':'+app.address().port+'/'
 console.log('APEX RUSH   '+url+'   |   Ctrl+C to close')
 if(process.argv.includes('--open')&&process.platform==='win32')spawn('explorer.exe',[url],{windowsHide:true,stdio:'ignore'}).unref()
})
app.listen(Number(process.env.APEX_PORT)||5189,host)
