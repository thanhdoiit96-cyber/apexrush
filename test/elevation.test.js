import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Box3,Vector3} from 'three'
import {vec3} from 'three/tsl'
import {createTrack} from '../src/tracks.js'
import {courseCount} from '../src/career.js'
import {drivetrain,instruments,integrate} from '../src/vehicleDynamics.js'
import {groundContact} from '../src/groundContact.js'

test('the road, driveline and suspension share gradual signed gradients on every course',()=>{
 const minimumRelief=[33,110,48,10,18,22,150,120,175,225,55]
 assert.equal(courseCount,minimumRelief.length)
 for(let id=0;id<courseCount;id++){
  const t=createTrack(id)
  let min=Infinity,max=-Infinity,up=0,down=0
  for(let d=0;d<t.length;d+=2){
   const g=t.grade(d),h=t.sample(d).pos.y
   min=Math.min(min,h);max=Math.max(max,h)
   if(g>.03)up+=2
   if(g<-.03)down+=2
   assert.ok(Math.abs(g-t.grade(d+t.length))<1e-9)
   assert.ok(Math.abs(g-t.grade(d-1))<.0031)
   const rise=t.sample(d+1).pos.y-t.sample(d-1).pos.y
   assert.ok(Math.abs(g-rise/2)<.001)
  }
  assert.ok(max-min>=minimumRelief[id], 'relief '+id)
  assert.ok(up>550&&down>550,'grade duration '+id)
  for(const ford of t.fords)for(let d=ford.start;d<=ford.end;d++)assert.ok(Math.abs(t.grade(d))<.007)
 }
})

test('downhill coasting retains speed, with no extra throttle or camera input',()=>{
 const track=createTrack(9)
 const roll=d=>{
  const car={...instruments(),id:0,offset:0,lateral:0,steer:0,speed:45,boost:0}
  const spec=drivetrain()
  for(let i=0;i<120;i++)integrate(car,spec,track,{},d+i*.35,0,1/120)
  return car.speed
 }
 assert.ok(roll(3070)>roll(220)+1.7)
})

test('ground occlusion stays local, bounded and disabled on low',()=>{
 const mat={colorNode:vec3(1)}
 groundContact(mat,0,0,0,10,10)({x:5,z:5},3,.5)
 assert.equal(mat.contactMap,undefined)
 const stamp=groundContact(mat,2,0,0,10,10)
 const pixels=mat.contactMap.image.data
 stamp({x:5.5,z:5.5},3,.5)
 assert.ok(pixels[57]>pixels[55]&&pixels[57]<255)
 for(let i=0;i<10;i++)stamp({x:5.5,z:5.5},3,.5)
 assert.equal(pixels[55],80)
 assert.equal(pixels[0],255)
 stamp({x:-1,z:0},5,.5)
 assert.ok(pixels[0]<255&&pixels[9]===255)
 mat.contactMap.dispose()
})

test('Blender road fixture stands upright with four materials and a ground pivot',async()=>{
 const bytes=await readFile('public/road-marker.glb')
 const {scene}=await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer,'')
 const bounds=new Box3().setFromObject(scene),size=bounds.getSize(new Vector3())
 assert.ok(Math.abs(bounds.min.y)<.01&&size.y>1.3&&size.y<1.4&&size.x<.3)
 const materials=new Set()
 scene.traverse(m=>{if(m.isMesh)materials.add(m.material.name)})
 assert.equal(materials.size,4)
 assert.ok(materials.has('Prismatic lens'))
})
