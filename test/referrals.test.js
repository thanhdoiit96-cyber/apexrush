import test from 'node:test'
import assert from 'node:assert/strict'
import {localBackend} from '../tools/cloudflare-local.mjs'
import {profile} from '../src/profile.js'

test('invites qualify after sync, only pay the correct profile once and preserve revisions',async t=>{
 const origin='http://127.0.0.1:5188'
 const {url,close}=await localBackend(origin)
 t.after(close)
 async function api(token,action,body={}){
  const response=await fetch(url+'/api',{method:'POST',headers:{
   Origin:origin,'Content-Type':'application/json',Authorization:'Bearer '+token
  },body:JSON.stringify({action,...body})})
  assert.notEqual(response.status,500,action)
  return response.json()
 }
 const signup=(name,invite)=>api(null,'signup',{email:name+'@example.invalid',password:'test-invite',invite})
 const save=(u,revision,races,balance=races*500)=>api(u.token,'saveProfile',{
  owner:u.user.id,revision,profile:profile({career:{...profile().career,races,balance}})
 })
 const a=await signup('pilot')
 const {code,bonus}=await api(a.token,'invites')
 assert.equal(bonus,1200)
 assert.match(code,/^[0-9a-f]{20}$/)
 assert.equal((await api(a.token,'invites')).code,code)
 assert.equal((await signup('pilot',code)).error,'user_already_exists')
 const b=await signup('friend',code)
 assert.equal((await save(a,0,1)).revision,1)
 assert.equal((await save(b,0,8)).revision,1)
 const request={owner:a.user.id,revision:1}
 const claim=()=>api(a.token,'claimInvite',request)
 assert.equal((await claim()).error,'conflict')
 assert.equal((await save(b,1,9,90000)).error,'fields')
 assert.equal((await api(a.token,'invites')).ready,0)
 assert.equal((await save(b,1,9)).revision,2)
 assert.equal((await api(a.token,'invites')).ready,1)
 assert.equal((await api(b.token,'claimInvite',request)).error,'fields')
 assert.equal((await api(a.token,'claimInvite',{...request,revision:2})).error,'conflict')
 const attempts=await Promise.all([claim(),claim()])
 assert.equal(attempts.filter(r=>r.bonus===bonus).length,1)
 const state=await api(a.token,'session')
 assert.equal(state.profile.career.balance,500+bonus)
 assert.equal(state.revision,2)
 assert.equal((await save(a,2,2,1000+bonus)).revision,3)
 assert.equal((await save(b,2,10)).revision,3)
 assert.deepEqual(await api(a.token,'invites'),{code,bonus,limit:10,ready:0,paid:1})
})
