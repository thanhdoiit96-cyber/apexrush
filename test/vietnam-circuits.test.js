import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {DatabaseSync} from 'node:sqlite'
import {courseCount,prices,settle} from '../src/career.js'
import {profile,recordKey} from '../src/profile.js'
import {achievements} from '../src/achievements.js'
import {createTrack} from '../src/tracks.js'
import {east,south,stationAt,campusFront} from '../src/quyHoa.js'
import {events,eventName} from '../src/lighting.js'
import {lanes} from '../src/paving.js'
import {riceTerraces} from '../src/terraces.js'

test('new Vietnam races append to old saves without withdrawing medals',()=>{
 const legacy=profile({career:{stamps:Array(8).fill(15)},best:{sprint7:177}})
 assert.equal(events.length,courseCount)
 assert.equal(lanes.length,courseCount)
 assert.deepEqual(events.slice(8,11).map(e=>e[0]),['Mù Cang Chải','Mã Pì Lèng','Quy Nhơn'])
 assert.deepEqual(legacy.career.stamps.slice(8,11),[0,0,0])
 for(const award of achievements(legacy.career).filter(a=>['cup','track','crown'].includes(a.id)))assert.ok(award.earned)
 for(const id of [8,9,10]){
  const track=createTrack(id)
  const p={finished:true,finishTime:193+id,rank:1,totalAir:3,totalDrift:6,kills:2}
  const receipt=settle(legacy.career,{track,finished:true,cars:[p],laps:2})
  assert.ok(receipt.goals.length===4&&receipt.goals.every(g=>g.ok))
  legacy.best[recordKey(id)]=p.finishTime
 }
 const saved=profile(legacy)
 assert.deepEqual(saved.career.stamps.slice(0,11),Array(11).fill(15))
 assert.deepEqual(saved.best,{sprint7:177,sprint8:201,sprint9:202,sprint10:203})
})

test('Quy Hòa follows the campus, bay, southern loop and QL1D in order',()=>{
 const track=createTrack(10)
 assert.equal(eventName(10),'Quy Nhơn – Silicon Valley')
 let previous=-1
 for(const [x,y,entrance] of [[495,380,true],[441,90,true],[590,256],[628,263,true],
    [925,165],[875,352],[605,435],[545,615],[485,533,true],[395,410],[128,178],[175,58],[229,147],[463,415]]){
  const d=stationAt(track,x,y)
  assert.ok(d>previous)
  previous=d
  const {pos}=track.sample(d)
  assert.ok(Math.hypot(pos.x-east(x),pos.z-south(y))<10)
  if(entrance)assert.ok(campusFront(d,1))
 }
})

test('opposing carriageways and shortcut edges through Quy Hòa stay separated',()=>{
 const t=createTrack(10),samples=[]
 for(let d=0;d<t.length;d+=5){
  samples.push({d,p:t.sample(d).pos,w:t.width*.5})
  const f=t.forks.find(f=>d>f.start&&d<f.end)
  if(f)samples.push({d,p:t.sample(d,f.offset(d)).pos,w:f.width*.5})
 }
 for(let i=0;i<samples.length;i++){
  const a=samples[i]
  for(let j=i+1;j<samples.length;j++){
   const b=samples[j],delta=b.d-a.d
   if(delta<76||delta>t.length-76)continue
   assert.ok((a.p.x-b.p.x)**2+(a.p.z-b.p.z)**2>(a.w+b.w+12)**2)
  }
 }
})

test('rice contours span the full original triangle without cracks at zero elevation',()=>{
 for(const id of [8,9]){
  const {surface,tile}=riceTerraces(id,[-4,8,4],Array(9).fill(.5),[1,1,1],0,0,2,1)
  const pos=[],rgb=[],indices=[],norm=[]
  tile(pos,rgb,indices,norm)(0,2,1,0,2,1)
  assert.ok(indices.length>9)
  let area=0
  for(let i=0;i<indices.length;i+=3){
   const [a,b,c]=indices.slice(i,i+3).map(k=>3*k)
   area+=Math.abs((pos[b]-pos[a])*(pos[c+2]-pos[a+2])-(pos[c]-pos[a])*(pos[b+2]-pos[a+2]))*.5
  }
  assert.ok(Math.abs(area-.5)<1e-7)
  for(let i=0;i<pos.length;i+=3){
   const y=-4+pos[i]*12+pos[i+2]*8
   assert.ok(Math.abs(surface(y,1)-pos[i+1])<1e-6)
   assert.equal(surface(y,0),y)
  }
  assert.equal(pos.length,rgb.length)
  assert.equal(pos.length,norm.length)
  assert.ok([...pos,...norm,...rgb].every(Number.isFinite))
 }
})

test('D1 migration keeps prior race results and supports the new tracks and current garage',t=>{
 const db=new DatabaseSync(':memory:')
 t.after(()=>db.close())
 const dir='cloudflare/migrations/'
 const files=readdirSync(dir).filter(n=>n.endsWith('.sql')).sort()
 for(const name of files){
  if(name.startsWith('0006_')){
   db.exec("INSERT INTO users VALUES ('u','old@example.invalid','x',1)")
   db.exec("INSERT INTO races VALUES ('old','A','u',7,2,1)")
   db.exec("INSERT INTO results VALUES ('old','u',15,210000)")
  }
  db.exec(readFileSync(dir+name,'utf8'))
 }
 assert.equal(db.prepare('SELECT finish_ms FROM results JOIN races ON race_id=id').get().finish_ms,210000)
 const insert=db.prepare("INSERT INTO races VALUES (?,'A','u',?,2,1)")
 for(const id of [8,9,10]){
  insert.run('new'+id,id)
  db.prepare("INSERT INTO results VALUES (?,'u',?,200000)").run('new'+id,prices.length-1)
 }
 assert.throws(()=>insert.run('invalid',courseCount),/CHECK constraint/)
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
})
