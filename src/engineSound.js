// Sound design parameters, not manufacturer specifications. Source credits
// for the two six-cylinder layers are in /engine-credits.txt.
const engines={
 i4:     {body:.86,bark:1.2, intake:1.07,turbo:.77, sample:'i6',   pitch:.84,  cutoff:1900},
 i6:     {body:1,  bark:.82, intake:1.21,turbo:1,   sample:'i6',   pitch:1,    cutoff:2500},
 flat6:  {body:1.04,bark:1.24,intake:1.28,turbo:0, sample:'flat6',pitch:1.08, cutoff:3180},
 v6:     {body:1.1,bark:1.08,intake:1.14,turbo:1.1, sample:'flat6',pitch:.94,  cutoff:2130},
 muscle: {body:1.4,bark:.84, intake:.78, turbo:0,   sample:'i6',   pitch:.79,  cutoff:1510},
 v8:     {body:1.2,bark:1.13,intake:1.04,turbo:.86, sample:'flat6',pitch:1.08, cutoff:2830},
 v10:    {body:.85,bark:1.27,intake:1.43,turbo:0,   sample:'flat6',pitch:1.23, cutoff:3600},
 v12:    {body:1,  bark:1.09,intake:1.29,turbo:0,   sample:'i6',   pitch:1.31, cutoff:3260},
 ev:     {body:.65,bark:.42, intake:1,   turbo:0,   pitch:1,cutoff:1700}
}
const types=['v10','i4','muscle','v8','v6','v12','ev']
const variants={
 supra:'i6',m4g82:'i6',gt3:'flat6',p1gtr:'v8',c8:'muscle'
}
export function engineSound(car){
 const family=variants[car.key]??types[car.sound]
 const design=engines[family]
 const electric=family==='ev'
 // Set the partial spacing from the original engine family, and tune
 // induction separately from the exhaust (including the belt-driven V8).
 const pitch=electric?({vf3:1.18,modelx:.92,vf9:.8,roadster:1.1,streamliner:1.25}[car.key]??1):design.pitch
 return {...design,family,electric,pitch,blower:car.key==='challenger',
  wave:family==='muscle'?2:family==='v8'?3:car.sound}
}

const decoded=new WeakMap()
export function recording(ctx,sample){
 let bank=decoded.get(ctx)
 if(!bank){bank=new Map();decoded.set(ctx,bank)}
 if(!bank.has(sample)){
  const request=fetch('/audio/'+sample+'.wav').then(response=>{
   if(!response.ok)throw Error('Missing engine layer')
   return response.arrayBuffer()
  }).then(data=>ctx.decodeAudioData(data)).catch(()=>{
   // Keep the procedural motor running, retry on the next race.
   bank.delete(sample)
   return null
  })
  bank.set(sample,request)
 }
 return bank.get(sample)
}
