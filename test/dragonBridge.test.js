import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {createTrack} from '../src/tracks.js'
import {dragonBridge} from '../src/dragonBridge.js'

const track=createTrack(6)
test('Dragon Bridge stays below both sloping approaches across the entire raceway',()=>{
 const bridge=dragonBridge(track,-4,1)
 bridge.updateMatrixWorld()
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
 const deck=bridge.getObjectByName('Dragon Bridge deck')
 for(let d=74.5;d<366;d+=1){
  for(const lane of [-1,-.95,-.5,0,.5,.95,1]){
   const {pos}=track.sample(d,lane*track.width/2)
   ray.ray.origin.copy(pos).y+=5
   const hit=ray.intersectObject(bridge,true)[0]
   assert.equal(hit?.object,deck,'road blocked or unsupported at '+d+' m, lane '+lane)
   const gap=pos.y-hit.point.y
   assert.ok(gap>.14&&gap<.22,'deck clearance '+gap+' at '+d+' m')
  }
 }
})

test('metalwork is batched and clears both road edges on all detail presets',()=>{
 for(const quality of [0,1,2]){
  const bridge=dragonBridge(track,-4,quality)
  bridge.updateMatrixWorld()
  let calls=0
  bridge.traverse(o=>{
   if(!o.isMesh)return
   calls++
   const g=o.geometry
   g.computeBoundingSphere()
   assert.ok(Number.isFinite(g.boundingSphere.radius))
   assert.equal(o.castShadow,quality>0&&o.material.metalness>0)
  })
  assert.ok(calls<=4)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  for(const d of [75,97,146,155,158,205,285,320,342,346,350,355,360,365]){
   for(const side of [-1,1]){
    const {pos}=track.sample(d,side*track.width/2)
    ray.ray.origin.copy(pos).y+=5
    const hit=ray.intersectObject(bridge,true)[0]
    assert.ok(hit&&hit.point.y<pos.y-.14)
   }
  }
 }
})
