// The browser only knows the Worker URL. D1 is reachable via Worker bindings.
const endpoint=import.meta.env.VITE_APEX_API_URL?.replace(/\/+$/,'')
const legacyKey='apex-session:'+endpoint
export const configured=!!endpoint

export async function api(action,params={}){
 const headers={'Content-Type':'application/json'}
 if(action==='session'){
  try{
   const old=sessionStorage.getItem(legacyKey)
   if(old)headers.Authorization='Bearer '+old
  }catch{}
 }
 const response=await fetch('/apex-api',{
  method:'POST',credentials:'same-origin',headers,body:JSON.stringify({action,...params}),keepalive:action==='saveProfile',signal:AbortSignal.timeout(action==='session'?5000:10000)
 })
 if(response.status===401)throw new Error('login')
 const data=await response.json()
 if(!response.ok||data.error)throw new Error(data.error||'network')
 if(['session','login','signup','logout'].includes(action)){
  try{sessionStorage.removeItem(legacyKey)}catch{}
 }
 return data
}
export async function socketFor(code){
 const {ticket}=await api('ticket',{room_code:code})
 const address=endpoint.replace(/^http/,'ws')+'/socket/'+code
 return new WebSocket(address,['apex-v1',ticket])
}
