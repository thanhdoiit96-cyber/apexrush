const fields=['distance','offset','speed','yaw','pitch','roll','height','spin','steer','rpm','throttle']
const limits=[90000,60,200,4,4,7,40,12,1,12000,1]
const flags=['nitro','drift','brake','jump']

export function snapshot(car,seq){
 const packet={seq}
 for(const key of fields)packet[key]=Math.round(car[key]*1000)/1000
 if(car.wreckRoll){
  const angle=car.roll+car.wreckRoll
  packet.roll=Math.round(Math.atan2(Math.sin(angle),Math.cos(angle))*1000)/1000
 }
 for(const key of flags)packet[key]=!!car[key]
 return packet
}

// Never merge arbitrary broadcast data into a vehicle or trust a payload's player ID.
export function receive(car,packet,now){
 if(!packet||!Number.isSafeInteger(packet.seq)||packet.seq<=(car.sample?.seq??0))return
 if(fields.some((k,i)=>!Number.isFinite(packet[k])||Math.abs(packet[k])>limits[i]))return
 if(packet.distance<0||packet.speed<0||packet.height<0)return
 car.sample={...packet,at:now}
}

export function followRemote(car,dt,now){
 if(car.retired||car.finished)return
 const sample=car.sample
 if(!sample)return
 const age=(now-sample.at)/1000
 const blend=1-Math.exp(-dt*14)
 for(const key of fields){
  let target=sample[key]
  if(key==='distance')target+=sample.speed*Math.min(.27,age)
  if(key==='speed'&&age>1)target=0
  const delta=target-car[key]
  if(key==='roll'){
   const angle=car.roll+Math.atan2(Math.sin(delta),Math.cos(delta))*blend
   car.roll=Math.atan2(Math.sin(angle),Math.cos(angle))
   continue
  }
  car[key]+=delta*(key==='distance'&&Math.abs(target-car[key])>45?1:blend)
 }
 for(const key of flags)car[key]=age<1&&sample[key]===true
 // Remote snapshots omit the local clutch animation. A moving car is
 // coupled so its exhaust can reach full length under boost.
 car.clutch=car.speed>0?1:0
}

export function liveRace(socketFor,room){
 let socket,retry,race,last=-Infinity,sequence=0,closed=false
 function reconnect(){
  if(!closed)retry=setTimeout(()=>connect().catch(reconnect),2000)
 }
 async function connect(){
  const ws=await socketFor(room.code)
  if(closed){ws.close();return}
  socket=ws
  ws.onmessage=({data})=>{
   if(!race||closed||socket!==ws)return
   const {id,packet}=JSON.parse(data)
   const car=race.cars.find(c=>c.id&&c.player===id)
   if(car)receive(car,packet,performance.now())
  }
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>ws.close(),9000)
   ws.onopen=()=>{
    clearTimeout(timeout)
    ws.onclose=e=>{if(e.code!==1000)reconnect()}
    resolve()
   }
   ws.onclose=()=>{clearTimeout(timeout);reject(new Error('realtime'))}
  })
 }
 return {
  connect,
  attach(value){race=value},
  sync(players){
   if(!race)return
   for(const c of race.cars.slice(1)){
    const p=players.find(p=>p.id===c.player)
    c.retired=p.retired
    if(p.ms!==null||c.retired){
     c.speed=0;c.nitro=c.drift=false
     if(p.ms!==null){c.finished=true;c.finishTime=p.ms/1000;c.distance=race.goal}
    }
   }
  },
  tick(dt){
   const now=performance.now()
   for(const car of race.cars.slice(1))followRemote(car,dt,now)
   if(now-last>=200&&socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<8192){
    last=now
    socket.send(JSON.stringify(snapshot(race.cars[0],++sequence)))
   }
  },
  get connected(){return socket?.readyState===WebSocket.OPEN},
  close(){
   closed=true
   clearTimeout(retry)
   socket?.close()
  }
 }
}
