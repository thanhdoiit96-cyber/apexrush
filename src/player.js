import {tr} from './i18n.js'
import {api,configured} from './cloudflare.js'
import {profile} from './profile.js'
import {preferences} from './preferences.js'

// Separate device preferences for the guest and each account. A pending
// revision can survive closing the tab, including during a network outage.
let active,guest,timer
const key=id=>'apex-player:'+id
function read(name){
 try{return JSON.parse(localStorage.getItem(name))}catch{return null}
}
function put(name,value){
 try{localStorage.setItem(name,JSON.stringify(value));return true}catch{return false}
}
function status(text){
 const el=document.getElementById('sync')
 if(el)el.textContent=text
}
function cache(state){
 return put(key(state.owner),{revision:state.revision,profile:state.current,pending:state.current!==state.synced})
}
export function currentUser(){return active?.user}
export function syncedRevision(){
 if(active&&active.current===active.synced)return {owner:active.owner,revision:active.revision}
 throw new Error('conflict')
}
export function playerStatus(){
 if(!active)return tr('Khách · Lưu trên máy này')
 return active.current===active.synced?tr('Tài khoản · Đã đồng bộ'):tr('Tài khoản · Chờ đồng bộ')
}
export function savePlayer(settings){
 const current=profile(settings)
 if(!active)return put('apex-v2',settings)
 const options=put('apex-settings:'+active.owner,preferences(settings))
 const local=put('apex-v2',{...settings,...guest})
 if(JSON.stringify(current)!==JSON.stringify(active.current)){
  active.current=current
  clearTimeout(timer)
  timer=setTimeout(retry,450)
 }
 return cache(active)&&local&&options
}
async function send(state){
 while(state===active&&state.synced!==state.current){
  const {current,owner,revision}=state
  const result=await api('saveProfile',{owner,revision,profile:current})
  state.revision=result.revision
  state.synced=current
  if(state===active){cache(state);status('')}
 }
}
export function flushPlayer(){
 const state=active
 if(!state||state.current===state.synced)return Promise.resolve()
 if(!state.sending)state.sending=send(state).catch(error=>{
  status(error.message==='conflict'?tr('Có bản lưu mới hơn trên máy khác · Tải lại trang'):tr('Chưa đồng bộ · Mở tài khoản để thử lại'))
  throw error
 }).finally(()=>{state.sending=null})
 return state.sending
}
function retry(){flushPlayer().catch(()=>{})}
window.addEventListener('online',retry)
window.addEventListener('pagehide',retry)

export function switchPlayer(settings,session){
 const owner=session?.user?.id
 if(!owner&&!active){status('');return false}
 if(owner&&owner===active?.owner&&active.revision===session.revision)return false
 clearTimeout(timer)
 status('')
 guest??={...profile(settings),...preferences(settings)}
 let selected=guest
 if(owner){
  const cached=read(key(owner)),revision=session.revision??0
  const claimed=read('apex-imported')
  const remote=session.profile?profile(session.profile):null
  selected=remote??(!claimed||claimed===owner?profile(guest):profile())
  if(cached?.pending&&cached.revision===revision)selected=profile(cached.profile)
  if(!claimed)put('apex-imported',owner)
  active={user:session.user,owner,revision,current:selected,synced:remote}
 }else active=null
 // The menu keeps a reference to the career object between tab changes.
 const bank=settings.career,copy=profile(selected)
 Object.assign(bank,copy.career)
 const options=owner?read('apex-settings:'+owner):guest
 Object.assign(settings,copy,preferences(options??guest),{career:bank})
 if(!owner)guest=null
 savePlayer(settings)
 if(owner)retry()
 return true
}
export async function restorePlayer(settings){
 if(!configured)return
 try{
  const session=await api('session')
  switchPlayer(settings,session)
 }catch{
  status(tr('Đang chơi với bản lưu khách · Mở tài khoản để kết nối lại'))
 }
}
