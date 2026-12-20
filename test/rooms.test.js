import test from 'node:test'
import assert from 'node:assert/strict'
import {profile} from '../src/profile.js'
import {purchase,prices} from '../src/career.js'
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
 const options={listed:true,passphrase:'test-pass',alias_name:'Hải Đăng',model:15,paint:'#ff9900',circuit:10,lap_count:3}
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
 assert.equal((await call(1,'create',options)).error,'car_locked')
 const data=profile({nickname:'Hải Đăng',car:15,career:{balance:prices[15],races:32}})
 for(let n=1;n<=5;n++){
  const owner=users[n]
  const save=(revision,profile)=>call(n,'saveProfile',{owner,revision,profile})
  assert.equal((await save(0,data)).revision,1)
  if(n===1){
   // Simulate a stored profile from before the garage grew to 17 slots.
   const old=structuredClone(data)
   old.career.upgrades.length=old.career.owned.length=16
   await db.prepare('UPDATE player_profiles SET data=? WHERE user_id=?')
    .bind(JSON.stringify(old),owner).run()
  }
  const copy=structuredClone(data)
  copy.career.owned[15]=true
  assert.equal((await save(1,copy)).error,'fields')
  copy.career.owned[15]=false
  assert.ok(purchase(copy.career,15,'unlock'))
  assert.equal((await save(1,copy)).revision,2)
  assert.equal((await save(1,data)).error,'conflict')
  assert.deepEqual((await call(n,'session')).profile,copy)
 }
 assert.equal((await call(2,'saveProfile',{owner:users[1],revision:2,profile:data})).error,'fields')
 assert.equal((await call(1,'create',{...options,circuit:11})).error,'fields')
 const lobby=await call(1,'create',options)
 assert.equal(lobby.host,users[1])
 assert.equal(lobby.track,10)
 assert.equal(lobby.laps,3)
 assert.ok(!JSON.stringify(lobby).includes('test-pass'))
 code=lobby.code
 assert.match(code,/^[0-9A-F]{8}$/)
 assert.equal((await call(1,'start')).error,'alone')
 assert.equal((await call(6,'list')).error,'login')
 assert.deepEqual((await call(2,'list')).rooms,[])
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
 // Workerd's clock can lag the test runner under load. Only retry the
 // countdown response, and keep the original early-finish assertion above.
 let finish=await call(1,'finish')
 for(let attempt=0;finish.error==='early'&&attempt<10;attempt++){
  await new Promise(r=>setTimeout(r,200))
  finish=await call(1,'finish')
 }
 assert.equal(finish.error,undefined)
 const ms=finish.players[0].ms
 assert.ok(ms>0)
 assert.equal((await call(1,'finish')).players[0].ms,ms)
 await call(1,'leave')
 assert.equal((await call(2,'poll')).players[0].ms,ms)
 assert.equal((await db.prepare('SELECT finish_ms FROM results').first()).finish_ms,ms)
 assert.equal((await db.prepare('SELECT car FROM results').first()).car,15)
 assert.equal((await db.prepare('SELECT track FROM races').first()).track,10)
 const open={...options,circuit:2,passphrase:''}
 const list=async n=>(await call(n,'list')).rooms
 code=(await call(5,'create',open)).code
 assert.deepEqual(await list(5),[])
 assert.deepEqual(await list(1),[{code,host:'Hải Đăng',track:2,laps:3,count:1}])
 for(const n of [1,2,3])await call(n,'join',open)
 assert.deepEqual(await list(4),[])
 assert.equal((await call(4,'join',open)).error,'full')
 await call(1,'leave')
 assert.equal((await list(4))[0].count,3)
 assert.deepEqual(await list(2),[])
 await call(5,'start')
 assert.deepEqual(await list(4),[])
 assert.equal((await call(4,'join',open)).error,'locked')
 code=(await call(5,'create',open)).code
 assert.equal((await call(3,'join',open)).players.length,2)
 await call(5,'leave')
 assert.deepEqual(await list(4),[])
 assert.equal((await call(3,'poll')).error,'closed')
 for(const n of [1,2,3,4])await call(n,'create',open)
 assert.equal((await list(5)).length,3)
 await db.prepare('UPDATE open_rooms SET valid_until=0').run()
 assert.deepEqual(await list(5),[])
})
