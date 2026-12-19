import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Raycaster,Vector3} from 'three'
import {cars,createCar} from '../src/cars.js'
import {prepareCar} from '../src/fleet.js'
import {carReflections} from '../src/carReflections.js'

async function asset(path){
 const bytes=await readFile(new URL('../public'+path,import.meta.url))
 return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
}

test('992 ducts and twin outlets remain recessed on both detail levels',async()=>{
 const index=cars.findIndex(c=>c.key==='turbo992'),spec=cars[index]
 for(const low of [false,true]){
  await prepareCar(spec,low,asset)
  const {root,outlets}=createCar(index,{},low)
  root.updateMatrixWorld(true)
  function probe(origin,direction,extent,minimum){
   const ray=new Raycaster(new Vector3(...origin),new Vector3(...direction))
   const [hit]=ray.intersectObject(root)
   assert.ok(hit&&hit.object.name!=='Coachwork','Paint covers aperture at '+origin)
   const depth=hit.distance-(Math.abs(ray.ray.origin.dot(ray.ray.direction))-extent)
   assert.ok(depth>minimum&&depth<.24,'Unexpected depth at '+origin)
  }
  for(const side of [-1,1]){
   probe([side*.47,.322,-3],[0,0,1],spec.length/2,.12)
   probe([side*2,.525,.59],[-side,0,0],spec.width/2,.09)
   probe([side*.58,.232,3],[0,0,-1],spec.length/2,.06)
  }
  assert.equal(outlets.length,2)
  for(const {position:p} of outlets)probe([p.x,p.y,3],[0,0,-1],p.z,.07)
 }
})

test('all body styles support independent detailed and rival finishes',async()=>{
 for(const [i,spec] of cars.entries()){
  await Promise.all([prepareCar(spec,false,asset),prepareCar(spec,true,asset)])
  const options={finish:['pearl','matte','metallic'][i%3],livery:true,spoiler:true}
  const car=createCar(i,options,false,1),rival=createCar(i,options,true,1)
  const panel=car.root.getObjectByName('Coachwork'),paint=panel.material
  const glass=car.root.getObjectByName(spec.key?'Tinted canopy':'Smoked glass')
  assert.ok(glass.material.transparent&&!glass.castShadow,spec.name)
  assert.ok(paint.vertexColors&&panel.geometry.attributes.color.normalized,spec.name)
  assert.notEqual(paint,rival.root.getObjectByName('Coachwork').material)
  assert.equal(carReflections(null,null,car.root,0,1),null)
  let tires=0
  car.root.traverse(o=>{
   if(o.material?.name==='Tread'&&o.material.bumpMap)tires++
   if(!o.isMesh)return
   const {position,normal}=o.geometry.attributes
   assert.ok(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite),spec.name)
  })
  assert.equal(tires,4,spec.name)
  const tail=car.root.getObjectByName('Tail LEDs').material
  const base=[paint.roughness,paint.clearcoat,paint.clearcoatRoughness,tail.emissiveIntensity]
  car.update(.1,{damage:.5,brake:true,speed:65,hit:1})
  assert.ok(paint.roughness>base[0]&&tail.emissiveIntensity>base[3])
  car.update(0,{distance:0})
  assert.deepEqual([paint.roughness,paint.clearcoat,paint.clearcoatRoughness,tail.emissiveIntensity],base)
 }
})
