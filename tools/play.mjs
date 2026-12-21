import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
import {spawn} from 'node:child_process'
const type={'.wav':'audio/wav','.webp':'image/webp','.mp3':'audio/mpeg','.ogg':'audio/ogg','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.glb':'model/gltf-binary','.jpg':'image/jpeg','.png':'image/png'}
const host='127.0.0.1'
const app=createServer(async (req,res)=>{
  const file=req.url.split('?')[0]||'/'
  if(file==='/apex-api'&&req.method==='POST'){
    try{
      const endpoint=process.env.VITE_APEX_API_URL||'https://apexrush-api.thanhdoi-it96.workers.dev'
      const headers={'content-type':req.headers['content-type']||'',origin:req.headers.origin||''}
      for(const key of ['authorization','cookie'])if(req.headers[key])headers[key]=req.headers[key]
      const chunks=[]
      let bytes=0
      for await(const chunk of req){
        bytes+=chunk.length
        if(bytes>8192){res.writeHead(413);res.end();return}
        chunks.push(chunk)
      }
      const upstream=await fetch(endpoint+'/browser',{method:'POST',headers,body:Buffer.concat(chunks),signal:AbortSignal.timeout(10000)})
      const cookie=upstream.headers.get('set-cookie')
      if(cookie)res.setHeader('Set-Cookie',cookie)
      res.writeHead(upstream.status,{'Content-Type':'application/json','Cache-Control':'no-store'})
      res.end(await upstream.text())
    }catch{res.writeHead(502);res.end()}
    return
  }
  const key=file==='/'?'/index.html':file
  if(!/^\/(index\.html|(collect|modern)-cars\.txt|(engine|music)-credits\.txt|THREE-LICENSE\.txt|FzMontserrat-OFL\.txt|(launch|share)\.jpg|circuits\/(?:[0-9]|10)\.jpg|garage\/[a-z0-9-]+\.webp|audio\/[\w.-]+\.(mp3|ogg|wav)|(light|streetlight|road-marker|gate|vesper|verge)\.glb|fleet\/[a-z0-9-]+\.(glb|png)|assets\/[\w.-]+\.(css|js|woff2))$/.test(key)){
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
