import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const child=spawn(process.env.UVX||'uvx',['mcp-for-blender'],{env:{...process.env,DISABLE_TELEMETRY:'true'},stdio:['pipe','pipe','inherit'],windowsHide:true})
const pending=new Map()
let id=0
createInterface({input:child.stdout}).on('line',line=>{
  if(!line.startsWith('{'))return
  const m=JSON.parse(line)
  pending.get(m.id)?.(m)
})
function rpc(method,params,notify=false){
 const req={jsonrpc:'2.0',method,params}
 if(!notify)req.id=++id
 child.stdin.write(JSON.stringify(req)+'\n')
 if(!notify)return new Promise(resolve=>pending.set(id,resolve))
}
const watchdog=setTimeout(()=>{child.kill();process.exit(1)},150000)
try {
 const init=await rpc('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'ApexRush tools',version:'1.0'}})
 console.log(init.result.serverInfo)
 rpc('notifications/initialized',{},true)
 const list=(await rpc('tools/list',{})).result.tools
 const execute=list.find(x=>x.name==='execute_blender_code')
 console.log(execute?.inputSchema)
 const call=(name,args={})=>rpc('tools/call',{name,arguments:args})
 const status=await call('get_scene_info')
 console.log(JSON.stringify(status).slice(0,600))
 const code='APEX_OUT='+JSON.stringify(resolve('public/gate.glb'))+'\n'+readFileSync('tools/gantry.py','utf8')
 const result=await call(execute.name,{code})
 console.log(JSON.stringify(result).slice(-1400))
 if(!JSON.stringify(result).includes('APEX_GATE'))throw Error('Gate export failed')
 mkdirSync('evidence',{recursive:true})
 writeFileSync('evidence/blender.json',JSON.stringify({server:init.result.serverInfo,tool:execute.name,result:result.result.content},null,2))
}finally{clearTimeout(watchdog);child.stdin.end()}
