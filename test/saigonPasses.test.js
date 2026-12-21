import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {reflector} from 'three/tsl'
import {cars} from '../src/cars.js'
import {createTrack} from '../src/tracks.js'
import {roadProps} from '../src/roadProps.js'
import {streetPools} from '../src/streetLights.js'
import {drawStandby} from '../src/renderPrep.js'
import {cityCar,cityMirror,prepareCityPasses,primeCity} from '../src/saigonPasses.js'

test('two street lights follow their physical mounts and fade across the lap seam',()=>{
 const a={d:2,pos:new T.Vector3(0,3,0),right:new T.Vector3(1,0,0)}
 const illuminate=streetPools([-1,1].map(s=>({a,s,x:s*9.58})),151)
 const lamps=[new T.PointLight(),new T.PointLight()]
 function sample(d){
  for(const l of lamps)l.intensity=0
  illuminate(lamps,d)
  assert.equal(lamps[0].intensity,lamps[1].intensity)
  return lamps[0].intensity
 }
 const peak=sample(2)
 assert.ok(peak>0)
 assert.deepEqual(lamps.map(l=>l.position.toArray()),[[-7,10.25,0],[7,10.25,0]])
 assert.equal(sample(153),peak)
 assert.ok(sample(147)>0&&sample(147)<peak)
 assert.equal(sample(147),sample(8))
 assert.equal(sample(111),0)
})

test('city captures share lighting while the river omits fine road hardware',()=>{
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),sun=new T.DirectionalLight()
 const tower=new T.Mesh(),rain=new T.Mesh(),probeOnly=new T.Mesh()
 tower.layers.enable(2)
 rain.material.transparent=true
 probeOnly.layers.set(2)
 const marker=new T.Mesh(),beam=new T.SpotLight()
 scene.add(sun,tower,rain,probeOnly,marker,beam)
 const road=reflector(),river=reflector()
 for(const mirror of [road,river]){
  scene.add(mirror.target)
  cityMirror(mirror,mirror===river)
 }
 prepareCityPasses(scene,camera)
 assert.equal(camera.layers.mask,1)
 assert.equal(tower.layers.isEnabled(2),true)
 const capture=road.reflector.getVirtualCamera(camera)
 assert.equal(capture.layers.mask,sun.shadow.camera.layers.mask)
 for(const o of [tower,sun])assert.ok(capture.layers.test(o.layers))
 for(const o of [probeOnly,rain,camera])assert.ok(!capture.layers.test(o.layers))
 const riverCamera=river.reflector.getVirtualCamera(camera)
 for(const o of [sun,beam,tower])assert.ok(riverCamera.layers.test(o.layers)&&capture.layers.test(o.layers))
 assert.ok(capture.layers.test(marker.layers))
 for(const o of [probeOnly,rain,marker])assert.ok(!riverCamera.layers.test(o.layers))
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
