import {validSnapshot} from '../src/liveRace.js'
import {courseCount} from '../src/career.js'
import {DurableObject} from 'cloudflare:workers'
import {passwordHash,checkPassword} from './password.js'

const fail=error=>({error})
const minute=60000

// A room has one serialized control path. Driving packets bypass D1 completely.
export class RaceRoom extends DurableObject {
 constructor(ctx,env){
  super(ctx,env)
  this.lastPacket=new Map()
  this.lastPing=new Map()
  ctx.blockConcurrencyWhile(async()=>{this.room=await ctx.storage.get('state')})
 }
 // Update on membership changes and periodically renew a short lease, not on every poll.
 async publish(room,now){
  if(!room.listed||room.credential)return
  const members=room.players.map(p=>p.id)
  const host=room.players.find(p=>p.id===room.host)
  if(room.phase!=='lobby'||!host||members.length>=4){
   if(room.listing){
    await this.env.DB.prepare('DELETE FROM open_rooms WHERE code=? AND match_id=?')
     .bind(room.code,room.match).run()
    room.listing=null
   }
   return
  }
  const ids=JSON.stringify(members)
  if(room.listing?.ids===ids&&now-room.listing.updated<15000)return
  await this.env.DB.prepare(`INSERT OR REPLACE INTO open_rooms
   (code,match_id,track,laps,host_name,members,valid_until) VALUES(?,?,?,?,?,?,?)`)
   .bind(room.code,room.match,room.track,room.laps,host.name,ids,Math.min(room.expires,host.seen+45000)).run()
  room.listing={ids,updated:now}
 }
 async clear(){
  if(this.room?.listing)await this.publish({...this.room,phase:'closed'},Date.now())
  this.room=null
  for(const socket of this.ctx.getWebSockets())socket.close(1000,'Closed')
  await this.ctx.storage.deleteAlarm()
  await this.ctx.storage.deleteAll()
 }
 async alarm(){await this.clear()}
 async fetch(request){
  if(request.method==='GET')return this.upgrade(request)
  const body=await request.json()
  return this.ctx.blockConcurrencyWhile(async()=>{
   const result=await this.control(body)
   return Response.json(result)
  })
 }
 async control(body){
  const {action,me,code,passphrase}=body, now=Date.now()
  let room=this.room
  if(room&&room.expires<=now){await this.clear();room=null}
  if(action==='create'){
   if(room)return fail('duplicate')
   const {circuit:track,lap_count:laps}=body
   if(!Number.isInteger(track)||track<0||track>=courseCount||![1,2,3].includes(laps))return fail('fields')
   room={code,track,laps,host:me,listed:body.listed===true&&!passphrase,match:crypto.randomUUID(),phase:'lobby',players:[],
    credential:passphrase?passwordHash(passphrase):null,expires:now+30*minute}
  }
  if(!room)return fail('closed')
  const oldExpiry=this.room?.expires
  if(room.phase==='lobby'){
   room.players=room.players.filter(p=>now-p.seen<45000)
   if(action!=='create'&&!room.players.some(p=>p.id===room.host)){
    await this.clear();return fail('closed')
   }
  }else{
   for(const p of room.players)if(p.ms===null&&now-p.seen>minute)p.retired=true
  }
  let player=room.players.find(p=>p.id===me)
  let ticket
  if(action==='create'||action==='join'){
   if(room.phase!=='lobby')return fail('locked')
   if(action==='join'&&room.credential&&!checkPassword(passphrase,room.credential))return fail('password')
   if(player)return fail('duplicate')
   if(room.players.length>=4)return fail('full')
   player={id:me,name:body.alias_name.trim(),car:body.model,color:body.paint,ms:null,retired:false,ready:false}
   room.players.push(player)
  }else if(!player||player.retired)return fail('closed')
  player.seen=now
  if(action==='leave'){
   if(room.phase==='lobby'&&room.host===me){await this.clear();return {}}
   if(room.phase==='lobby')room.players=room.players.filter(p=>p!==player)
   else if(player.ms===null)player.retired=true
   for(const ws of this.ctx.getWebSockets(me))ws.close(1000,'Left')
  }else if(action==='start'){
   if(room.host!==me||room.phase!=='lobby')return fail('host')
   if(room.players.length<2)return fail('alone')
   room.phase='loading';room.expires=now+2*minute
  }else if(action==='ticket'){
   if(room.phase==='lobby'||player.ms!==null)return fail('closed')
   ticket=crypto.randomUUID()
   player.ticket=ticket;player.validUntil=now+15000
  }else if(action==='ready'){
   if(room.phase==='loading')player.ready=true
  }else if(action==='finish'){
   if(room.phase!=='race'||now<=room.startAt)return fail('early')
   if(player.ms===null){
    const row=await this.env.DB.prepare(
     'INSERT INTO results(race_id,user_id,car,finish_ms) VALUES(?,?,?,?) ON CONFLICT(race_id,user_id) DO UPDATE SET finish_ms=results.finish_ms RETURNING finish_ms'
    ).bind(room.match,me,player.car,now-room.startAt).first()
    player.ms=row.finish_ms
   }
  }else if(!['create','join','poll'].includes(action))return fail('fields')

  if(room.phase==='loading'){
   const active=room.players.filter(p=>!p.retired)
   if(active.length<2){await this.clear();return fail('closed')}
   if(active.every(p=>p.ready)){
    const row=await this.env.DB.prepare(
     'INSERT INTO races(id,room_code,host_id,track,laps,start_at) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET start_at=races.start_at RETURNING start_at'
    ).bind(room.match,code,room.host,room.track,room.laps,Date.now()+4000).first()
    room.phase='race';room.startAt=row.start_at;room.expires=now+60*minute
   }
  }
  await this.publish(room,now)
  this.room=room
  if(room.expires!==oldExpiry)await this.ctx.storage.setAlarm(room.expires)
  await this.ctx.storage.put('state',room)
  if(action==='ticket')return {ticket}
  if(action==='leave')return {}
  return {code,me,heartbeat:true,match:room.match,track:room.track,laps:room.laps,phase:room.phase,
   host:room.host,locked:!!room.credential,untilStart:room.startAt?room.startAt-Date.now():null,
   players:room.players.map(({id,name,car,color,ms,retired,ready})=>({id,name,car,color,ms,retired,ready}))}
 }
 async upgrade(request){
  const [protocol,ticket]=request.headers.get('Sec-WebSocket-Protocol')?.split(/,\s*/)||[]
  const room=this.room,now=Date.now()
  const player=room?.players.find(p=>ticket&&p.ticket===ticket&&p.validUntil>now)
  if(protocol!=='apex-v1'||!player||player.retired||player.ms!==null||room.expires<=now)
   return new Response('Forbidden',{status:403})
  delete player.ticket
  await this.ctx.storage.put('state',room)
  for(const ws of this.ctx.getWebSockets(player.id))ws.close(1000,'Replaced')
  const [client,server]=Object.values(new WebSocketPair())
  this.ctx.acceptWebSocket(server,[player.id])
  server.serializeAttachment(player.id)
  return new Response(null,{status:101,webSocket:client,headers:{'Sec-WebSocket-Protocol':'apex-v1'}})
 }
 webSocketMessage(ws,raw){
  const room=this.room,now=Date.now()
  const id=ws.deserializeAttachment(),player=room?.players.find(p=>p.id===id)
  if(!player||player.retired||player.ms!==null||room.expires<=now||now-player.seen>minute){
   ws.close(1000,'Inactive');return
  }
  if(typeof raw!=='string'||raw.length>800){ws.close(1008,'Invalid packet');return}
  let packet
  try{packet=JSON.parse(raw)}catch{return}
  if(Number.isFinite(packet?.ping)){
   if(now-(this.lastPing.get(id)||0)<500)return
   this.lastPing.set(id,now)
   player.seen=now
   ws.send(JSON.stringify({pong:packet.ping}))
   return
  }
  if(room.phase!=='race'||now<room.startAt||now-(this.lastPacket.get(id)||0)<65)return
  if(!validSnapshot(packet))return
  this.lastPacket.set(id,now)
  const message=JSON.stringify({id,packet})
  for(const peer of this.ctx.getWebSockets()){
   if(peer!==ws&&peer.readyState===1)peer.send(message)
  }
 }
}
