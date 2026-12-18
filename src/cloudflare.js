// The browser only knows the Worker URL. D1 is reachable via Worker bindings.
const endpoint=import.meta.env.VITE_APEX_API_URL?.replace(/\/+$/,'')
const key='apex-session:'+endpoint
let token
try{token=sessionStorage.getItem(key)}catch{}
function setToken(value){
 token=value
 try{if(value)sessionStorage.setItem(key,value);else sessionStorage.removeItem(key)}catch{}
}
export const configured=!!endpoint
export async function api(action,params={}){
 if(action==='session'&&!token)return {}
 const headers={'Content-Type':'application/json'}
 if(token)headers.Authorization='Bearer '+token
 const response=await fetch(endpoint+'/api',{
  method:'POST',headers,body:JSON.stringify({action,...params}),signal:AbortSignal.timeout(10000)
 })
 if(response.status===401){
  setToken(null)
  if(action==='session')return {}
  throw new Error('login')
 }
 const data=await response.json()
 if(!response.ok||data.error)throw new Error(data.error||'network')
 if(data.token)setToken(data.token)
 if(action==='logout')setToken(null)
 return data
}
export async function socketFor(code){
 const {ticket}=await api('ticket',{room_code:code})
 const address=endpoint.replace(/^http/,'ws')+'/socket/'+code
 return new WebSocket(address,['apex-v1',ticket])
}
