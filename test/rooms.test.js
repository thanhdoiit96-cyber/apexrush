import test from 'node:test'
import assert from 'node:assert/strict'
import {localBackend} from '../tools/cloudflare-local.mjs'

test('D1 login, rooms, socket tickets and race results on workerd',async t=>{
 const origin='http://127.0.0.1:5188'
 const {db,url,close}=await localBackend(origin)
 t.after(close)
 const users=[],sessions=[]
 let code=''
 async function call(n,action,extra={}){
  const response=await fetch(url+'/api',{method:'POST',headers:{
   Origin:origin,'Content-Type':'application/json',Authorization:'Bearer '+sessions[n]
  },body:JSON.stringify({action,room_code:code,...extra})})
  const data=await response.json()
  assert.notEqual(response.status,500,action+' server error')
  return data
 }
 const options={passphrase:'test-pass',alias_name:'Hải Đăng',model:3,paint:'#ff9900',circuit:2,lap_count:3}
 assert.equal((await fetch(url+'/api',{headers:{Origin:'https://other.invalid'}})).status,403)
 assert.equal((await call(1,'create',options)).error,'login')
 for(let n=1;n<=5;n++){
  const credentials={email:'player'+n+'@example.invalid',password:'example-only'}
  const created=await call(n,'signup',credentials)
  assert.ok(created.token)
  users[n]=created.user.id
  sessions[n]=created.token
  if(n===1){
   await call(n,'logout')
   assert.equal((await call(n,'session')).error,'login')
   assert.equal((await call(n,'login',{...credentials,password:'wrongpass'})).error,'invalid_credentials')
   sessions[n]=(await call(n,'login',credentials)).token
  }
 }
 const lobby=await call(1,'create',options)
 assert.equal(lobby.host,users[1])
 assert.equal(lobby.track,2)
 assert.equal(lobby.laps,3)
 assert.ok(!JSON.stringify(lobby).includes('test-pass'))
 code=lobby.code
 assert.match(code,/^[0-9A-F]{8}$/)
 assert.equal((await call(1,'start')).error,'alone')
 assert.equal((await call(2,'join',{...options,passphrase:'wrong'})).error,'password')
 assert.equal((await call(2,'poll')).error,'closed')
 for(const n of [2,3,4])assert.equal((await call(n,'join',options)).players.length,n)
 assert.equal((await call(1,'join',options)).error,'duplicate')
 assert.equal((await call(5,'join',options)).error,'full')
 assert.equal((await call(2,'start')).error,'host')
 await call(4,'leave')
 assert.equal((await call(1,'start')).phase,'loading')
 assert.equal((await call(4,'join',options)).error,'locked')
 assert.equal((await call(4,'ticket')).error,'closed')
 assert.ok((await call(1,'ticket')).ticket)
 assert.equal((await call(1,'ready')).phase,'loading')
 await call(3,'leave')
 const race=await call(2,'ready')
 assert.equal(race.phase,'race')
 assert.equal((await call(1,'finish')).error,'early')
 await new Promise(r=>setTimeout(r,race.untilStart+100))
 const ms=(await call(1,'finish')).players[0].ms
 assert.ok(ms>0)
 assert.equal((await call(1,'finish')).players[0].ms,ms)
 await call(1,'leave')
 assert.equal((await call(2,'poll')).players[0].ms,ms)
 assert.equal((await db.prepare('SELECT finish_ms FROM results').first()).finish_ms,ms)
 code=(await call(5,'create',{...options,passphrase:''})).code
 assert.equal((await call(3,'join',{...options,passphrase:''})).players.length,2)
 await call(5,'leave')
 assert.equal((await call(3,'poll')).error,'closed')
})
