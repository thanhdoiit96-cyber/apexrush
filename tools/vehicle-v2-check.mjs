import {prepareCar} from '../src/fleet.js'
import {Box3,Vector3} from 'three'
import assert from 'node:assert/strict'
import {cars,createCar,installEngine} from '../src/cars.js'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const file=await readFile(new URL('../public/vesper.glb',import.meta.url))
const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')
installEngine(scene)
for(const index of cars.keys())for(const low of [false,true]){
  const spec=cars[index]
  const source=await prepareCar(spec,low,async url=>new Uint8Array(await readFile(new URL('../public'+url,import.meta.url))).buffer)
  if(source&&!low){
    const size=new Box3().setFromObject(source,true).getSize(new Vector3())
    assert.ok(Math.abs(size.z-spec.length)<.001&&Math.abs(size.y-spec.roof)<.001,spec.name)
    const shell=source.children.find(m=>m.userData.part==='Body'&&m.userData.finish==='Paint')
    assert.ok(Math.abs(new Box3().setFromObject(shell,true).getSize(new Vector3()).x-spec.width)<.001)
  }
  const {root,update,outlets,openDoors}=createCar(index,{spoiler:true,livery:true,wheels:index%3},low)
  const chassis=root.getObjectByName('Sprung chassis')
  const skin=root.getObjectByName('Coachwork').geometry.attributes.position
  const neutral=skin.array.slice()
  const hubs=root.children.filter(o=>/knuckle|carrier/.test(o.name))
  assert.equal(hubs.length,4)
  assert.equal(!!root.getObjectByName('Inspection canopy'),(index===0||index===7)&&!low)
  if(spec.key){
    assert.equal(outlets.length,spec.ports.length)
    assert.ok(Math.abs(hubs[1].position.z-hubs[0].position.z-spec.base)<1e-6)
    hubs.forEach((h,j)=>{
      assert.ok(Math.abs(h.position.y-spec.tires[j%2][1])<1e-6)
      assert.ok(Math.abs(Math.abs(h.position.x)*2-spec.tracks[j%2])<1e-6)
    })
    if(spec.key==='vortex'){
      openDoors(1)
      assert.ok(root.getObjectByName('Butterfly R').rotation.x<-.9)
      openDoors(0)
    }
  }
  const y=hubs.map(h=>h.position.y)
  for(let i=0;i<120;i++){
    const load=Math.sin(i*.123)
    update(1/60,{damage:i<60?.081:.15,hit:i%60===0?.76:0,impactSide:i<60?1:0,impactSpeed:9,
      speed:67,steer:.51,drift:true,brake:true,tireAngle:load*.39,suspension:[.06*load,.018*load,.02*load,-.04*load]})
    assert(hubs.every((h,j)=>Math.abs(h.position.y-y[j])<1e-6))
    for(const h of hubs)assert(Number.isFinite(h.rotation.z))
  }
  assert(Math.abs(hubs[0].rotation.y)>.02)
  assert(Math.abs(chassis.rotation.z)>.003)
  if(!low){
    assert(hubs[0].children[0].getObjectByName('Spoke speed envelope').visible)
    assert(root.getObjectByName('Contact scrape'))
    assert(skin.array.some((x,i)=>Math.abs(x-neutral[i])>.006))
    assert(root.getObjectByName('Ventilated rotor').material.emissive.r>.1)
    const link=root.getObjectByName('Double wishbones and damper pistons')
    assert(link.instanceMatrix.array.every(Number.isFinite))
  }
  update(1/60,{speed:0,distance:0})
  assert(!root.getObjectByName('Contact scrape'))
  assert(skin.array.every((x,i)=>x===neutral[i]))
  root.traverse(o=>{
    if(o.isMesh)for(const attr of Object.values(o.geometry.attributes))assert(attr.array.every(Number.isFinite))
  })
  console.log(root.name,low?'opponent':'player','OK')
}
