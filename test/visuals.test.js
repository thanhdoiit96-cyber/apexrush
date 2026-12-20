import {courseCount} from '../src/career.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Color,Matrix4,Group,BoxGeometry,MeshStandardMaterial,Mesh,InstancedMesh} from 'three'
import {cloudField} from '../src/cloudField.js'
import {aggregateSlopes} from '../src/roadSurface.js'
import {routeInstances} from '../src/routeInstances.js'
import {drawStandby} from '../src/renderPrep.js'

test('hidden effects restore draw ranges and counts even if compilation fails',()=>{
 const group=new Group(),box=new BoxGeometry()
 box.setDrawRange(0,0)
 const burst=new Mesh(box),shards=new InstancedMesh(new BoxGeometry(),new MeshStandardMaterial(),12)
 shards.count=0
 for(const m of [burst,shards]){
  m.userData.standby=true;m.visible=false;group.add(m)
 }
 assert.throws(()=>drawStandby(group,()=>{
  assert.ok(burst.visible&&shards.visible)
  assert.equal(box.drawRange.count,6)
  assert.equal(shards.count,1)
  throw Error('test failure')
 }),/test failure/)
 assert.ok(!burst.visible&&!shards.visible)
 assert.equal(box.drawRange.count,0)
 assert.equal(shards.count,0)
})

test('the original Blender kit has normals, UVs and vertex colours for every mesh',async()=>{
 const bytes=await readFile(new URL('../public/verge.glb',import.meta.url))
 const {scene}=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
 for(const name of ['RainTree','Crown','Rosette','Scree']){
  const geom=scene.getObjectByName(name).geometry
  const {position,normal,uv,color}=geom.attributes
  for(const attr of [normal,uv,color])assert.equal(attr.count,position.count,name)
  geom.computeBoundingSphere()
  assert.ok(Number.isFinite(geom.boundingSphere.radius)&&geom.boundingSphere.radius>0)
 }
})

test('all weather presets sample a finite, periodic cloud field across camera moves',()=>{
 for(let id=0;id<courseCount;id++){
  const clouds=cloudField(id,127)
  const sample=x=>clouds.coverage(.45,.56,-.85,x,53,-210)
  for(const time of [0,76,1497]){
   clouds.advance(time)
   for(const x of [-150,0,75,812]){
    assert.ok(sample(x)>=0&&sample(x)<=1)
    assert.ok(Math.abs(sample(x)-sample(x+clouds.period))<1e-9)
   }
  }
  clouds.atlas.dispose()
 }
})

test('road aggregate gradients wrap over the texture seam without changing mineral colours',()=>{
 const n=8,bytes=new Uint8Array(n*n*4)
 for(let i=0;i<n*n;i++){bytes[i*4]=i*4;bytes[i*4+1]=97}
 aggregateSlopes(bytes,n)
 assert.equal(bytes[0],0);assert.equal(bytes[1],97)
 assert.ok(bytes[2]>128&&bytes[3]>128)
 assert.ok(bytes[4*9+2]<128&&bytes[4*9+3]<128)
})

test('near shadow draw across start/finish restores the full visible instance count',()=>{
 const items=[5,41,184,298,750,935].map(d=>({m:new Matrix4().makeTranslation(d,0,0),d,c:new Color(0xffff00)}))
 const {update,mesh}=routeInstances(new Group(),new BoxGeometry(),new MeshStandardMaterial(),items,1000,340,105,340,true)
 for(const d of [990,0,5]){
  update(d)
  assert.equal(mesh.count,5)
  mesh.onBeforeShadow()
  assert.equal(mesh.count,3)
  mesh.onAfterShadow()
  assert.equal(mesh.count,5)
 }
})
