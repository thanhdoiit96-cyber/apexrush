import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {reflector} from 'three/tsl'
import {cars} from '../src/cars.js'
import {createTrack} from '../src/tracks.js'
import {roadProps} from '../src/roadProps.js'
import {drawStandby} from '../src/renderPrep.js'
import {cityCar,cityMirror,prepareCityPasses,primeCity} from '../src/saigonPasses.js'

test('city road, river and shadows share a layer separate from the paint probe',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),sun=new T.DirectionalLight()
 const tower=new T.Mesh(),rain=new T.Mesh(),probeOnly=new T.Mesh()
 tower.layers.enable(2)
 rain.material.transparent=true
 probeOnly.layers.set(2)
 scene.add(sun,tower,rain,probeOnly)
 const road=reflector(),river=reflector()
 for(const mirror of [road,river]){
  scene.add(mirror.target)
  cityMirror(mirror)
 }
 prepareCityPasses(scene,camera)
 assert.equal(camera.layers.mask,1)
 assert.equal(tower.layers.isEnabled(2),true)
 const capture=road.reflector.getVirtualCamera(camera)
 assert.equal(capture.layers.mask,sun.shadow.camera.layers.mask)
 for(const o of [tower,sun])assert.ok(capture.layers.test(o.layers))
 for(const o of [probeOnly,rain,camera])assert.ok(!capture.layers.test(o.layers))
 const riverCamera=river.reflector.getVirtualCamera(camera)
 assert.equal(riverCamera.layers.mask,capture.layers.mask)
 assert.ok(!riverCamera.layers.test(probeOnly.layers))
 road.dispose()
 river.dispose()
})

test('warming city materials restores empty and occupied batches even on failure',()=>{
 const world=new T.Group(),road=new T.Group()
 const empty=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4)
 empty.visible=false
 empty.count=0
 const full=new T.InstancedMesh(empty.geometry,new T.MeshBasicMaterial(),6)
 full.frustumCulled=false
 const chunk=new T.Mesh()
 chunk.visible=false
 world.add(empty,full)
 road.add(chunk)
 assert.throws(()=>primeCity(world,road,()=>{
  assert.ok(empty.visible&&chunk.visible&&!chunk.frustumCulled)
  assert.equal(empty.count,1)
  assert.equal(full.count,1)
  throw Error('interrupted')
 }),/interrupted/)
 assert.ok(!empty.visible&&!chunk.visible&&chunk.frustumCulled)
 assert.equal(empty.count,0)
 assert.equal(full.count,6)
 assert.equal(full.frustumCulled,false)
})

test('roadside sign shaders are requested before the first sign enters view',()=>{
 const scene=new T.Scene(),track=createTrack(0)
 const update=roadProps(scene,track)
 const sign=scene.getObjectByName('Roadside sign')
 const race={cars:[{distance:0}],time:0,coastTime:0,props:track.props,rails:track.rails}
 update(race)
 const count=sign.count
 drawStandby(scene,()=>assert.ok(sign.visible&&sign.count>0))
 assert.equal(sign.count,count)
 assert.equal(sign.visible,count>0)
 race.cars[0].distance=track.props.find(p=>p.kind==='sign').d
 update(race)
 assert.ok(sign.visible&&sign.count>0)
})

test('every city car keeps visible headlights and an independently culled shadow hull',()=>{
 for(const spec of cars){
  const root=new T.Group(),body=new T.Group()
  body.name='Sprung chassis'
  root.add(body)
  const lights=['Headlamps','Tail LEDs'].map(name=>new T.Mesh(undefined,new T.MeshBasicMaterial({name})))
  const paint=new T.Mesh()
  body.add(paint,...lights)
  cityCar(root,spec,spec.color)
  const hull=body.getObjectByName('Wet road silhouette')
  assert.ok(hull.castShadow)
  assert.ok(!hull.layers.test(paint.layers))
  assert.ok(!hull.layers.isEnabled(2))
  for(const lamp of lights){
   assert.ok(lamp.layers.test(hull.layers)&&lamp.layers.isEnabled(0))
   assert.ok(!lamp.castShadow)
  }
  const g=hull.geometry
  g.computeBoundingBox()
  const {min,max}=g.boundingBox
  assert.ok(g.index.count/3<320)
  assert.equal(min.y,0)
  assert.ok(Math.abs(max.y-spec.roof)<.001)
  assert.ok(min.z>=-spec.length/2&&max.z<=spec.length/2,spec.name)
 }
})
