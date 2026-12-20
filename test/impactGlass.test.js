import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Group,DirectionalLight,PerspectiveCamera} from 'three/webgpu'
import {collisionLens} from '../src/impactGlass.js'

test('glass spreads from the same strike, follows the camera and clears independently',t=>{
 const ctx={save(){},restore(){},translate(){},fillRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){}}
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 globalThis.Path2D=class {moveTo(){} lineTo(){}}
 t.after(()=>{delete globalThis.document;delete globalThis.Path2D})
 const scene=new Scene(),glass=new Group(),camera=new PerspectiveCamera(70,16/9,.08,2000)
 scene.add(new DirectionalLight(),glass)
 const lens=collisionLens()
 let uploads=0
 lens.mount(glass,scene,camera,{initTexture(){uploads++}},0)
 const [left,right]=lens.panes()
 const car={hit:.42,impactSpeed:6,impactSide:-1}
 lens(.016,car,true)
 assert.equal(left.mesh.visible,false)
 car.collision={speed:14,side:-1}
 lens(.016,car,true)
 assert.ok(left.mesh.visible&&!right.mesh.visible)
 const start=left.radius,firstY=left.y
 lens(.1,car,true)
 assert.ok(left.radius>start&&left.remaining<left.duration-.1)
 const full=left.reach
 car.collision={speed:20,side:-1}
 lens(.04,car,true,true)
 assert.equal(left.mesh.parent,glass)
 assert.ok(left.reach>full)
 assert.equal(left.y,firstY)
 car.wreck={side:1}
 lens(.04,car,true)
 assert.equal(left.mesh.parent,scene)
 assert.ok(right.mesh.visible&&right.opacity===1)
 for(let i=0;i<44;i++)lens(.1,car,true)
 assert.ok(!left.mesh.visible&&right.mesh.visible&&right.opacity<.1)
 lens(0,null,false)
 assert.ok(!left.mesh.visible&&!right.mesh.visible)
 assert.equal(uploads,2)
 lens.unmount()
 assert.equal(lens.panes().length,0)
})
