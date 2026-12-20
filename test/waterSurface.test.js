import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {uniform} from 'three/tsl'
import {waterGrid,waterSurface,waveTrain} from '../src/waterSurface.js'

test('ocean wave dispersion, displacements and mesh density stay within the coast and berth limits',()=>{
 for(const id of [6,10]){
  const waves=waveTrain(id)
  let peak=0
  for(const {amplitude,kx,kz,frequency} of waves){
   assert.ok(Math.abs(frequency**2-9.81*Math.hypot(kx,kz))<1e-9)
   assert.ok(kx>0&&frequency>0)
   peak+=amplitude*1.085
  }
  assert.ok(peak<.49)
  let count=0
  for(let q=0;q<=2;q++){
   const w=id===6?3324:1630,h=id===6?4813:3581
   const grid=waterGrid(id,q,w,h)
   const p=grid.attributes.position,stride=grid.parameters.widthSegments+1
   assert.ok(p.count>count&&p.count<40000)
   count=p.count
   assert.equal(p.getX(0),-w/2)
   assert.equal(p.getY(0),h/2)
   assert.equal(p.getX(p.count-1),w/2)
   assert.equal(p.getY(p.count-1),-h/2)
   for(let i=0;i<p.count;i++){
    if(i%stride)assert.ok(p.getX(i)>p.getX(i-1))
    if(i>=stride)assert.ok(p.getY(i)<p.getY(i-stride))
   }
   grid.dispose()
  }
 }
})

test('all six water materials keep their signed depths and select planar capture by quality',()=>{
 const atlas=new T.DataTexture(),clock=uniform(0)
 const land={heights:[-9,-1,0,1],nx:2,nz:2,cell:8,waterLine:0,x0:0,z0:0}
 for(const id of [0,2,3,6,9,10])for(const q of [0,1,2]){
  const water=new T.Mesh(waterGrid(id,q,400,720),new T.MeshStandardMaterial({normalMap:atlas}))
  waterSurface(water,id,q,clock,atlas,id===0?null:land)
  const mat=water.material
  assert.equal(mat.ior,1.333)
  assert.equal(mat.metalness,0)
  assert.ok(mat.normalNode&&mat.colorNode&&mat.roughnessNode)
  assert.equal(!!mat.positionNode,id===6||id===10)
  assert.equal(water.children.length,Number(q>0&&([3,6].includes(id)||q===2&&id!==2)))
  if(id!==0)assert.deepEqual([...mat.map.image.data],[199,79,64,49])
  mat.map?.dispose()
  mat.dispose()
  water.geometry.dispose()
 }
 atlas.dispose()
})
