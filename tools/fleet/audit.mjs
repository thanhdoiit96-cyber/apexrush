// Read-only garage inventory and performance comparison. Works offline.
import {readFile,readdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {cars} from '../../src/cars.js'
import {prices,upgradeFactors} from '../../src/career.js'
import {drivetrain,instruments,integrate,rev} from '../../src/vehicleDynamics.js'
import {engineSound} from '../../src/engineSound.js'

const packaged=process.argv.includes('--dist')
const expected=new Set()
const root=new URL('../../',import.meta.url)
let total=0
async function asset(path){
 const data=await readFile(new URL('public/'+path,root))
 assert.ok(data.length,path)
 if(packaged){
  const copy=await readFile(new URL('dist/'+path,root))
  assert.ok(copy.equals(data),'Build differs from public/'+path)
 }
 if(!expected.has(path))total+=data.length
 expected.add(path)
 return data
}

const corners=['0L','0R','1L','1R']
const textures=new Set()
async function inspect(key){
 const path='fleet/'+key+'.glb'
 const bytes=await asset(path)
 assert.equal(bytes.toString('ascii',0,4),'glTF',path)
 assert.equal(bytes.readUInt32LE(8),bytes.length,path)
 const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
 assert.ok(doc.extensionsRequired?.includes('EXT_meshopt_compression'),path)
 const parts=new Set(),finishes=new Set()
 for(const {extras,mesh} of doc.nodes){
  if(mesh==null)continue
  const {part,finish,texture}=extras??{}
  parts.add(part);finishes.add(finish)
  if(texture){
   assert.match(texture,/^[\w.-]+\.png$/)
   textures.add(texture)
  }
 }
 for(const part of ['Body',...corners.flatMap(c=>['Wheel'+c,'Brake'+c])])
  assert.ok(parts.has(part),path+' missing '+part)
 for(const id of ['Paint','Glass','White','Red','Rim','Caliper','Rubber'])
  assert.ok(finishes.has(id),path+' missing '+id)
 return doc.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+doc.accessors[p.indices??p.attributes.POSITION].count/3,0)
}

// Same throttle preparation for every slot. Dry straight, no nitro,
// no draft, physics running at 120 Hz including automatic gear changes.
const road={grip:1,grade:()=>0},dt=1/120
const max={engine:3,grip:3,boost:3}
function run(car,levels){
 const spec=drivetrain(car,0,1,levels)
 const c={...instruments(),id:0,offset:0,lateral:0,steer:0,speed:0,boost:1,distance:0,driftTime:0,hit:0}
 for(let i=0;i<20;i++)rev(c,spec,dt,true)
 let sprint
 for(let i=1;i<=2400;i++){
  c.distance+=integrate(c,spec,road,{gas:true},c.distance,0,dt)*dt
  if(!sprint&&c.speed>=100/3.6)sprint=i*dt
  if(c.distance>=400)return {sprint,elapsed:i*dt,top:spec.top*3.6}
 }
 throw Error('400 m failed for '+car.key)
}

const rows=[]
for(const [slot,car] of cars.entries()){
 const {key}=car
 assert.match(key,/^[a-z0-9]{1,16}$/)
 assert.ok(Number.isSafeInteger(prices[slot])&&prices[slot]>=0,key)
 assert.equal(engineSound(car).electric,car.type==='Electric',key)
 for(const stat of ['speed','accel','handling'])
  assert.ok(car[stat]>0&&car[stat]*upgradeFactors(max)[stat]<=100,key+' '+stat)
 const high=await inspect(key),low=await inspect(key+'-low')
 assert.ok(low>0&&low<high,key+' rival mesh')
 const thumb=await asset('garage/'+key+'.webp')
 assert.equal(thumb.toString('ascii',8,12),'WEBP',key)
 const base=run(car,{}),tuned=run(car,max)
 assert.ok(tuned.elapsed<base.elapsed&&tuned.top>base.top,key+' upgrades')
 rows.push([slot+1,key,prices[slot],car.speed,car.accel,car.handling,Math.round(base.top),
  base.sprint.toFixed(2),base.elapsed.toFixed(2),tuned.elapsed.toFixed(2),high,low])
}
for(const tex of textures)await asset('fleet/'+tex)
for(const dir of ['fleet','garage']){
 for(const base of packaged?['public','dist']:['public']){
  const files=await readdir(new URL(base+'/'+dir+'/',root))
  const orphan=files.filter(name=>!expected.has(dir+'/'+name))
  assert.deepEqual(orphan,[],base+'/'+dir+' unreferenced files: '+orphan.join(', '))
 }
}
console.log('Slot Model CR Speed Accel Grip km/h 0-100s 400m_s 400m_max_s Triangles Rival')
for(const row of rows.sort((a,b)=>a[2]-b[2]))console.log(row.join(' '))
console.log(cars.length+' cars, '+textures.size+' textures, '+expected.size+' files, '+(total/1048576).toFixed(2)+' MiB'+(packaged?', dist verified':''))
