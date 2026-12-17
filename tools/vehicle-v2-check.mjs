import assert from 'node:assert/strict'
import {cars,createCar,installEngine} from '../src/cars.js'
import {readFile} from 'node:fs/promises'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
const file=await readFile(new URL('../public/vesper.glb',import.meta.url))
const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')
installEngine(scene)
for(const index of cars.keys())for(const low of [false,true]){
  const {root,update}=createCar(index,{spoiler:true,livery:true,wheels:index%3},low)
  const chassis=root.getObjectByName('Sprung chassis')
  const skin=root.getObjectByName('Coachwork').geometry.attributes.position
  const neutral=skin.array.slice()
  const hubs=root.children.filter(o=>/knuckle|carrier/.test(o.name))
  assert.equal(hubs.length,4)
  assert.equal(!!root.getObjectByName('Inspection canopy'),(index===0||index===7)&&!low)
  const y=hubs[0].position.y
  for(let i=0;i<120;i++){
    const load=Math.sin(i*.123)
    update(1/60,{damage:i<60?.081:.15,hit:i%60===0?.76:0,impactSide:i<60?1:0,impactSpeed:9,
      speed:67,steer:.51,drift:true,brake:true,tireAngle:load*.39,suspension:[.06*load,.018*load,.02*load,-.04*load]})
    assert(hubs.every(h=>Math.abs(h.position.y-y)<1e-6))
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
