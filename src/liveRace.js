const fields=['distance','offset','speed','yaw','pitch','roll','height','spin','steer','rpm','throttle']
const limits=[90000,60,200,4,4,7,40,12,1,12000,1]
const extras=['tireAngle','slip','frontSlip','rearSlip','brakePressure']
const extraLimits=[.75,1,4,4,1]
const flags=['nitro','drift','brake','jump']

export function snapshot(car,seq){
 const packet={seq}
 for(const key of fields)packet[key]=Math.round(car[key]*1000)/1000
 // Older room relays validate non-negative lap progress. Carry the
 // pre-line distance separately until the car crosses the stripe.
 if(packet.distance<0){
  packet.runUp=-packet.distance
  packet.distance=0
 }
 if(car.wreckRoll){
  const angle=car.roll+car.wreckRoll
  packet.roll=Math.round(Math.atan2(Math.sin(angle),Math.cos(angle))*1000)/1000
 }
 for(const key of extras)packet[key]=Math.round((car[key]||0)*1000)/1000
 for(const key of flags)packet[key]=!!car[key]
 return packet
}

// The server supplies identity. Only copy known, bounded driving inputs.
export function validSnapshot(packet){
 return Number.isSafeInteger(packet?.seq)&&packet.seq>0&&
  fields.every((k,i)=>Number.isFinite(packet[k])&&Math.abs(packet[k])<=limits[i])&&
  packet.distance>=0&&packet.speed>=0&&packet.height>=0&&
  (packet.runUp==null||packet.distance===0&&Number.isFinite(packet.runUp)&&packet.runUp>=0&&packet.runUp<=100)&&
  extras.every((k,i)=>packet[k]==null||Number.isFinite(packet[k])&&Math.abs(packet[k])<=extraLimits[i])
}

const wrapAngle=x=>Math.atan2(Math.sin(x),Math.cos(x))
const interpolate=(key,a,b,t)=>key==='roll'?wrapAngle(a+wrapAngle(b-a)*t):a+(b-a)*t
const motion=[...fields,...extras]
export function receive(car,packet,now){
 if(!validSnapshot(packet)||packet.seq<=(car.sample?.seq??0))return
 const old=car.sample
 const next={seq:packet.seq,at:now}
 for(const key of motion)next[key]=packet[key]??0
 next.distance-=packet.runUp??0
 for(const key of flags)next[key]=packet[key]===true
 // Sender timestamps preserve the spacing of updates delivered in a burst.
 // A clock offset cancels out. Reset on a long outage, respawn or clock jump.
 const sent=Number.isFinite(packet.sent)&&packet.sent>=0?packet.sent:now
 next.sent=sent
 const elapsed=old?sent-old.sent:0
 if(!old||elapsed<=0||elapsed>600||now-old.at>750||Math.abs(next.distance-old.distance)>Math.max(38,elapsed*.21)){
  car.history=[]
  car.clockOffset=now-sent
  car.jitter=0
 }else{
  car.clockOffset=Math.min(car.clockOffset+.4,now-sent)
  car.jitter+=.16*(Math.abs(now-old.at-elapsed)-car.jitter)
 }
 car.sample=next
 car.history.push(next)
 if(car.history.length>6)car.history.shift()
}

export function followRemote(car,dt,now){
 if(car.retired||car.finished||!car.sample)return
 const sample=car.sample,history=car.history
 const age=Math.max(0,(now-sample.at)/1000)
 const buffered=history.length>1
 const delay=buffered?Math.min(185,100+car.jitter*1.6):0
 const time=now-car.clockOffset-delay
 let i=0
 while(i+2<history.length&&history[i+1].sent<time)i++
 const a=history[i],b=history[i+1]||a
 const t=a===b?1:Math.max(0,Math.min(1,(time-a.sent)/(b.sent-a.sent)))
 const ahead=Math.max(0,Math.min(.24,(time-b.sent)/1000))
 const blend=1-Math.exp(-dt*(buffered?32:14))
 for(const key of motion){
  let target=interpolate(key,a[key],b[key],t)
  if(key==='distance')target+=b.speed*ahead
  if(key==='speed'&&age>1)target=0
  const snap=key==='distance'&&Math.abs(target-car[key])>45
  car[key]=interpolate(key,car[key]||0,target,snap?1:blend)
 }
 const pose=t<.5?a:b
 for(const key of flags)car[key]=age<1&&pose[key]
 car.clutch=car.speed>0?1:0
}

export function liveRace(socketFor,room){
 let socket,retry,heartbeat,race,last=-Infinity,sequence=0,closed=false,failures=0
 let latency=null,lastEcho=0
 function reconnect(){
  clearInterval(heartbeat)
  if(closed)return
  clearTimeout(retry)
  retry=setTimeout(()=>connect().catch(reconnect),Math.min(4000,450*2**failures++))
 }
 async function connect(){
  const ws=await socketFor(room.code)
  if(closed){ws.close();return}
  socket=ws
  ws.onmessage=({data})=>{
   if(closed||socket!==ws)return
   let message
   try{message=JSON.parse(data)}catch{return}
   const now=performance.now()
   if(Number.isFinite(message?.pong)){
    const rtt=now-message.pong
    if(rtt<0||rtt>10000)return
    lastEcho=now
    latency=latency===null?rtt:latency*.75+rtt*.25
    return
   }
   const car=race?.cars.find(c=>c.id&&c.player===message?.id)
   if(car)receive(car,message.packet,now)
  }
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>ws.close(),9000)
   ws.onopen=()=>{
    clearTimeout(timeout)
    if(closed){ws.close();resolve();return}
    failures=0;latency=null;lastEcho=performance.now()
    ws.onclose=e=>{
     if(socket!==ws)return
     clearInterval(heartbeat)
     if(!['Replaced','Left','Closed','Inactive'].includes(e.reason))reconnect()
    }
    function ping(){
     const now=performance.now()
     if(closed||socket!==ws)return
     // A stalled TCP shutdown can remain CLOSING for tens of seconds.
     if(ws.readyState!==WebSocket.OPEN||(room.heartbeat||latency!==null)&&now-lastEcho>8500){
      socket=null
      if(ws.readyState===WebSocket.OPEN)ws.close(4000,'Heartbeat timeout')
      reconnect()
     }else if(ws.bufferedAmount<2048)ws.send(JSON.stringify({ping:now}))
    }
    heartbeat=setInterval(ping,2000)
    ping()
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
    c.retired=!p||p.retired
    if(c.retired||p.ms!==null){
     c.speed=0;c.nitro=c.drift=false
     if(p?.ms!=null){c.finished=true;c.finishTime=p.ms/1000;c.distance=race.goal}
    }
   }
  },
  tick(dt){
   const now=performance.now()
   for(const car of race.cars.slice(1))followRemote(car,dt,now)
   if(now-last>=100&&socket?.readyState===WebSocket.OPEN&&socket.bufferedAmount<2048){
    last=now
    socket.send(JSON.stringify({...snapshot(race.cars[0],++sequence),sent:now}))
   }
  },
  get latency(){return latency===null?null:Math.round(latency)},
  get connected(){return socket?.readyState===WebSocket.OPEN},
  close(){
   closed=true
   clearTimeout(retry)
   clearInterval(heartbeat)
   socket?.close()
  }
 }
}
