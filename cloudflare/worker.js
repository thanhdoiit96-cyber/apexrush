import {randomBytes,createHash} from 'node:crypto'
export {RaceRoom} from './room.js'
import {passwordHash,checkPassword} from './password.js'

const fail=error=>({error})
const digest=value=>createHash('sha256').update(value).digest('hex')
const codePattern=/^[A-F0-9]{8}$/
async function authenticate(db,action,{email,password}){
 if(typeof email!=='string'||typeof password!=='string'||email.length>254||
   !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8||password.length>128)return fail('fields')
 email=email.trim().toLowerCase()
 let id
 if(action==='signup'){
  id=crypto.randomUUID()
  const inserted=await db.prepare('INSERT INTO users(id,email,credential,created_at) VALUES(?,?,?,?) ON CONFLICT(email) DO NOTHING')
   .bind(id,email,passwordHash(password),Date.now()).run()
  if(!inserted.meta.changes)return fail('user_already_exists')
 }else{
  const user=await db.prepare('SELECT id,credential FROM users WHERE email=?').bind(email).first()
  if(!user||!checkPassword(password,user.credential))return fail('invalid_credentials')
  id=user.id
 }
 const token=randomBytes(32).toString('hex')
 await db.batch([
  db.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(Date.now()),
  db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(digest(token),id,Date.now()+86400000)
 ])
 return {user:{id,email},token}
}

async function handle(request,env){
 const path=new URL(request.url).pathname
 if(request.method==='GET'&&path.startsWith('/socket/')){
  const code=path.slice(8)
  if(!codePattern.test(code)||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return fail('fields')
  return env.ROOMS.getByName(code).fetch(request)
 }
 if(request.method!=='POST'||path!=='/api'||!request.headers.get('Content-Type')?.startsWith('application/json'))return fail('fields')
 const length=Number(request.headers.get('Content-Length'))
 if(!length||length>4096)return fail('fields')
 const body=await request.json().catch(()=>null)
 if(!body||typeof body.action!=='string')return fail('fields')
 const {action}=body
 if(action==='login'||action==='signup'){
  const key='auth:'+request.headers.get('CF-Connecting-IP')
  if(!(await env.LIMITER.limit({key})).success)return fail('limit')
  return authenticate(env.DB,action,body)
 }
 const token=request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
 if(!token)return fail('login')
 const hash=digest(token)
 const user=await env.DB.prepare('SELECT u.id,u.email FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>?')
  .bind(hash,Date.now()).first()
 if(!user)return fail('login')
 if(action==='session')return {user}
 if(action==='logout'){
  await env.DB.prepare('DELETE FROM sessions WHERE token_hash=?').bind(hash).run()
  return {}
 }
 const creating=action==='create'
 const code=creating?randomBytes(4).toString('hex').toUpperCase():body.room_code
 if(typeof code!=='string'||!codePattern.test(code))return fail('closed')
 if(creating||action==='join'){
  if(!(await env.LIMITER.limit({key:'room:'+user.id})).success)return fail('limit')
  const {alias_name:name,passphrase:pass,model,paint}=body
  if(typeof name!=='string'||!name.trim()||!/^[-\p{L}\p{N}\p{M} ._]{1,18}$/u.test(name)||
    typeof pass!=='string'||pass.length>24||!Number.isInteger(model)||model<0||model>7||
    typeof paint!=='string'||!/^#[a-f\d]{6}$/i.test(paint))return fail('fields')
 }
 // Only an authenticated identity can be passed to the room. Never forward the session or email.
 const result=await env.ROOMS.getByName(code).fetch('https://room/control',{
  method:'POST',body:JSON.stringify({...body,code,me:user.id})
 })
 return result.json()
}

export default {
 async fetch(request,env){
  const origin=request.headers.get('Origin')
  if(!origin||!env.ALLOWED_ORIGINS.split(',').map(s=>s.trim()).includes(origin))
   return new Response('Forbidden',{status:403})
  const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Cache-Control':'no-store'}
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,
   'Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Allow-Methods':'POST, GET, OPTIONS','Access-Control-Max-Age':'600'}})
  try{
   const data=await handle(request,env)
   if(data instanceof Response)return data
   return Response.json(data,{headers,status:data.error==='login'?401:data.error==='limit'?429:data.error?400:200})
  }catch(e){
   console.error('Apex API failed',e.name)
   return Response.json(fail('network'),{status:500,headers})
  }
 }
}
