import {randomBytes,createHash} from 'node:crypto'
export {RaceRoom} from './room.js'
import {passwordHash,checkPassword} from './password.js'

import {profile,validProgress} from '../src/profile.js'
import {prices,carLocked} from '../src/career.js'

async function saved(db,id){
 const row=await db.prepare('SELECT data,revision FROM player_profiles WHERE user_id=?').bind(id).first()
 return row?{profile:JSON.parse(row.data),revision:row.revision}:{revision:0}
}

const referralBonus=1200
const maxRewards=10
async function invitations(db,id){
 await db.prepare('INSERT INTO invite_codes(owner,code) VALUES(?,?) ON CONFLICT(owner) DO NOTHING')
  .bind(id,randomBytes(10).toString('hex')).run()
 const {code}=await db.prepare('SELECT code FROM invite_codes WHERE owner=?').bind(id).first()
 const {paid,ready}=await db.prepare(`SELECT count(receipt) AS paid,
  count(CASE WHEN qualified=1 AND receipt IS NULL THEN 1 END) AS ready FROM referrals WHERE owner=?`).bind(id).first()
 return {code,paid,ready:Math.min(maxRewards-paid,ready),bonus:referralBonus,limit:maxRewards}
}

async function claim(db,user,body){
 const {revision,owner}=body
 if(!Number.isSafeInteger(revision)||!revision||owner!==user.id)return fail('fields')
 const receipt=randomBytes(16).toString('hex')
 // D1 runs the batch as one transaction. Only the profile version the
 // client flushed can consume a referral, including with two tabs open.
 const [,write]=await db.batch([
  db.prepare(`UPDATE referrals SET receipt=? WHERE friend=(
    SELECT friend FROM referrals WHERE owner=? AND qualified=1 AND receipt IS NULL ORDER BY rowid LIMIT 1)
    AND (SELECT count(receipt) FROM referrals WHERE owner=?)<?
    AND EXISTS(SELECT 1 FROM player_profiles WHERE user_id=? AND revision=?)`)
   .bind(receipt,owner,owner,maxRewards,owner,revision),
  db.prepare(`UPDATE player_profiles SET data=json_set(data,'$.career.balance',json_extract(data,'$.career.balance')+?),
    revision=revision+1,updated_at=? WHERE user_id=? AND EXISTS(SELECT 1 FROM referrals WHERE receipt=?)`)
   .bind(referralBonus,Date.now(),owner,receipt)
 ])
 if(!write.meta.changes)return fail('conflict')
 return {user,...await saved(db,owner),bonus:referralBonus}
}

const fail=error=>({error})
const digest=value=>createHash('sha256').update(value).digest('hex')
const sessionSeconds=30*24*60*60
function sessionCookie(token,seconds,origin){
 return 'apex_session='+token+'; Path=/apex-api; Max-Age='+seconds+'; HttpOnly; SameSite=Strict'+(origin.startsWith('https:')?'; Secure':'')
}
const codePattern=/^[A-F0-9]{8}$/
async function authenticate(db,action,{email,password,invite}){
 if(typeof email!=='string'||typeof password!=='string'||email.length>254||
   !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||password.length<8||password.length>128)return fail('fields')
 email=email.trim().toLowerCase()
 let id
 if(action==='signup'){
  id=crypto.randomUUID()
  const signup=db.prepare('INSERT INTO users(id,email,credential,created_at) VALUES(?,?,?,?) ON CONFLICT(email) DO NOTHING')
   .bind(id,email,passwordHash(password),Date.now())
  const [inserted]=typeof invite==='string'&&/^[a-f0-9]{20}$/.test(invite)
   ?await db.batch([signup,db.prepare(`INSERT INTO referrals(friend,owner)
      SELECT ?,owner FROM invite_codes WHERE code=? AND EXISTS(SELECT 1 FROM users WHERE id=?)`).bind(id,invite,id)])
   :[await signup.run()]
  if(!inserted.meta.changes)return fail('user_already_exists')
 }else{
  const user=await db.prepare('SELECT id,credential FROM users WHERE email=?').bind(email).first()
  if(!user||!checkPassword(password,user.credential))return fail('invalid_credentials')
  id=user.id
 }
 const token=randomBytes(32).toString('hex')
 await db.batch([
  db.prepare('DELETE FROM sessions WHERE expires_at<=?').bind(Date.now()),
  db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').bind(digest(token),id,Date.now()+sessionSeconds*1000)
 ])
 return {user:{id,email},token}
}

async function handle(request,env,headers,origin){
 const path=new URL(request.url).pathname
 if(request.method==='GET'&&path.startsWith('/socket/')){
  const code=path.slice(8)
  if(!codePattern.test(code)||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return fail('fields')
  return env.ROOMS.getByName(code).fetch(request)
 }
 const browser=path==='/browser'
 if(request.method!=='POST'||(!browser&&path!=='/api')||!request.headers.get('Content-Type')?.startsWith('application/json'))return fail('fields')
 const length=Number(request.headers.get('Content-Length'))
 if(length>8192)return fail('fields')
 const raw=await request.text()
 if(raw.length>8192)return fail('fields')
 let body
 try{body=JSON.parse(raw)}catch{return fail('fields')}
 if(!body||typeof body.action!=='string')return fail('fields')
 const {action}=body
 if(action==='login'||action==='signup'){
  const key='auth:'+request.headers.get('CF-Connecting-IP')
  if(!(await env.LIMITER.limit({key})).success)return fail('limit')
  const result=await authenticate(env.DB,action,body)
  if(result.error)return result
  const progress=await saved(env.DB,result.user.id)
  if(!browser)return {...result,...progress}
  headers['Set-Cookie']=sessionCookie(result.token,sessionSeconds,origin)
  return {user:result.user,...progress}
 }
 const cookie=browser&&request.headers.get('Cookie')?.match(/(?:^|;\s*)apex_session=([a-f0-9]{64})(?:;|$)/)?.[1]
 // An existing tab can upgrade its previous session without re-entering credentials.
 const token=cookie||request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
 if(browser&&action==='logout')headers['Set-Cookie']=sessionCookie('',0,origin)
 if(!token)return browser&&action==='session'?{}:fail('login')
 const hash=digest(token)
 const user=await env.DB.prepare('SELECT u.id,u.email FROM sessions s JOIN users u ON s.user_id=u.id WHERE s.token_hash=? AND s.expires_at>?')
  .bind(hash,Date.now()).first()
 if(!user)return browser&&action==='session'?{}:fail('login')
 if(action==='session'){
  if(browser&&!cookie){
   await env.DB.prepare('UPDATE sessions SET expires_at=? WHERE token_hash=?').bind(Date.now()+sessionSeconds*1000,hash).run()
   headers['Set-Cookie']=sessionCookie(token,sessionSeconds,origin)
  }
  return {user,...await saved(env.DB,user.id)}
 }
 if(action==='invites')return body.owner&&body.owner!==user.id?fail('login'):invitations(env.DB,user.id)
 if(action==='claimInvite')return claim(env.DB,user,body)
 if(action==='saveProfile'){
  if(body.owner!==user.id||!body.profile?.career)return fail('fields')
  const old=await saved(env.DB,user.id)
  if(body.revision!==old.revision)return fail('conflict')
  const next=profile(body.profile)
  // Expand older saves to the current garage before comparing upgrades.
  const previous=profile(old.profile).career
  // The first import may include pre-lock upgrades bought on a guest save.
  if(!validProgress(previous,next.career,!old.revision,!old.profile?.career?.legacyRewards))return fail('fields')
  const data=JSON.stringify(next),now=Date.now()
  const write=old.revision
   ?env.DB.prepare('UPDATE player_profiles SET data=?,updated_at=?,revision=revision+1 WHERE user_id=? AND revision=?').bind(data,now,user.id,old.revision)
   :env.DB.prepare('INSERT INTO player_profiles(user_id,revision,data,updated_at) VALUES(?,1,?,?) ON CONFLICT DO NOTHING').bind(user.id,data,now)
  // Imported guest races never qualify as a race played on the new account.
  const [result]=old.revision&&next.career.races>previous.races
   ?await env.DB.batch([write,env.DB.prepare(`UPDATE referrals SET qualified=1 WHERE friend=? AND qualified=0
      AND EXISTS(SELECT 1 FROM player_profiles WHERE user_id=? AND revision=? AND data=?)`)
     .bind(user.id,user.id,old.revision+1,data)])
   :[await write.run()]
  return result.meta.changes?{revision:old.revision+1}:fail('conflict')
 }
 if(action==='list'){
  const {results}=await env.DB.prepare(`SELECT code,track,laps,host_name AS host,json_array_length(members) AS count
   FROM open_rooms WHERE valid_until>? AND json_array_length(members) BETWEEN 1 AND 3
    AND NOT EXISTS (SELECT 1 FROM json_each(members) WHERE value=?)
   ORDER BY valid_until DESC LIMIT 3`).bind(Date.now(),user.id).all()
  return {rooms:results}
 }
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
    typeof pass!=='string'||pass.length>24||!Number.isInteger(model)||model<0||model>=prices.length||
    typeof paint!=='string'||!/^#[a-f\d]{6}$/i.test(paint))return fail('fields')
  if(prices[model]&&carLocked((await saved(env.DB,user.id)).profile?.career??profile().career,model))return fail('car_locked')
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
   const data=await handle(request,env,headers,origin)
   if(data instanceof Response)return data
   return Response.json(data,{headers,status:data.error==='login'?401:data.error==='limit'?429:data.error?400:200})
  }catch(e){
   console.error('Apex API failed',e.name)
   return Response.json(fail('network'),{status:500,headers})
  }
 }
}
