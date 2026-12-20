// Sample the actual game geometry, including route instances outside the
// starting grid. No simulation, camera movement or GPU readback is needed.
import {createServer} from 'vite'
import {chromium} from 'playwright-core'
import {courseCount} from '../src/career.js'
const args=process.argv.slice(2)
const quality=Number(args.find(x=>x.startsWith('q='))?.slice(2)??1)
const selected=args.filter(x=>/^\d+$/.test(x)).map(Number)
const server=await createServer({configFile:false,envDir:false,server:{host:'127.0.0.1',port:0,hmr:false},
 plugins:[{name:'inspect-geometry',enforce:'pre',transform(code,id){
  if(id.endsWith('/src/routeInstances.js'))return code.replace('group.add(mesh)','mesh.userData.bins=bins;group.add(mesh)')
  if(id.endsWith('/src/worldTerrain.js'))return code.replace('return {ground,contact','return {water,mountains,tiles,ground,contact')
  if(id.endsWith('/src/world.js'))return 'export {T}\n'+code.replace('return {inTunnel,group','return {groundMap,inTunnel,group')
 }}]})
await server.listen()
let browser
try{
 browser=await chromium.launch({channel:'msedge',headless:true})
 let failures=0
 for(const id of selected.length?selected:Array.from({length:courseCount},(_,i)=>i)){
  const page=await browser.newPage()
  await page.route('**/probe.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(server.resolvedUrls.local[0]+'probe.html')
  const report=await page.evaluate(async({id,q})=>{
   const {createWorld,T}=await import('/src/world.js')
   const {createTrack}=await import('/src/tracks.js')
   const {prepareVerge}=await import('/src/verge.js')
   const {createRoad,preparePaving}=await import('/src/road.js')
   await prepareVerge()
   const track=createTrack(id),scene=new T.Scene()
   const paving=preparePaving(id,q)
   const world=createWorld(scene,track,q)
   const road=await createRoad(scene,track,q,world.inTunnel,paving)
   world.update(0,0,0,new T.PerspectiveCamera())
   scene.updateMatrixWorld()
   const cells=new Map(),issues=new Map()
   const key=(x,z)=>x*10000+z
   const cell=x=>Math.floor(x/16)
   let probes=0
   function record(p,name,y){
    const k=name+' '+Math.floor(p.d/100)*100
    if(!issues.has(k))issues.set(k,{name,start:p.d,end:p.d,left:p.x,right:p.x,high:0})
    const row=issues.get(k)
    row.start=Math.min(p.d,row.start);row.end=Math.max(p.d,row.end)
    row.left=Math.min(row.left,p.x);row.right=Math.max(row.right,p.x)
    row.high=Math.max(row.high,y)
   }
   function sample(d,x){
    const pos=track.sample(d,x).pos,p={d,x,pos}
    const gap=world.groundMap.ground(pos.x,pos.z)-pos.y
    if(gap>-.01)record(p,'terrain',gap)
    const k=key(cell(pos.x),cell(pos.z))
    if(!cells.has(k))cells.set(k,[])
    cells.get(k).push(p)
    probes++
   }
   for(let d=0;d<track.length;d++){
    const w=track.width/2-.6
    for(let i=-5;i<=5;i++)sample(d,w*i/5)
    const f=track.forks.find(f=>d>=f.start&&d<=f.end)
    if(f)for(let i=-2;i<=2;i++){
     const x=f.offset(d)+i*(f.width/2-.6)/2
     if(Math.abs(x)>w)sample(d,x)
    }
   }
   const test=new T.Mesh(undefined,new T.MeshBasicMaterial({side:T.DoubleSide}))
   const inverse=new T.Matrix4(),inside=new T.Vector3()
   const m=new T.Matrix4(),local=new T.Matrix4(),box=new T.Box3()
   const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,3.43)
   function inspect(o,mat,name,station){
    const g=o.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    box.copy(g.boundingBox).applyMatrix4(mat)
    if(box.isEmpty())return
    test.geometry=g
    test.matrixWorld.copy(mat)
    if(g.type==='BoxGeometry')inverse.copy(mat).invert()
    const check=list=>{
     for(const p of list){
      const {x,y,z}=p.pos
      if(x<box.min.x||x>box.max.x||z<box.min.z||z>box.max.z||y+.07>box.max.y||y+3.5<box.min.y)continue
      if(station!=null){
       const delta=(station-p.d+track.length)%track.length
       if(delta>900&&delta<track.length-150)continue
      }
      // A tall solid can fully enclose the test ray without a surface hit.
      if(g.type==='BoxGeometry'&&g.boundingBox.containsPoint(inside.set(x,y+1,z).applyMatrix4(inverse)))record(p,name,1)
      ray.ray.origin.set(x,y+3.5,z)
      const hits=[]
      test.raycast(ray,hits)
      for(const h of hits)record(p,name,h.point.y-y)
     }
    }
    if((box.max.x-box.min.x)*(box.max.z-box.min.z)>200000){
     for(const list of cells.values())check(list)
    }else for(let i=cell(box.min.x);i<=cell(box.max.x);i++)for(let j=cell(box.min.z);j<=cell(box.max.z);j++){
     const list=cells.get(key(i,j))
     if(list)check(list)
    }
   }
   const {tiles,water,mountains}=world.groundMap
   const terrain=new Set([water,mountains,...tiles.flatMap(({tile,grain})=>[tile,grain])])
   scene.traverse(o=>{
    if(terrain.has(o))return
    if(!o.isMesh||!o.layers.isEnabled(0))return
    const g=o.geometry
    if(o.userData.bins){
     for(const bin of o.userData.bins)for(const item of bin){
      const name=(o.parent===road.group?'fixture ':'prop ')+g.type+' '+item.c.getHexString()
      inspect(o,m.multiplyMatrices(o.matrixWorld,item.m),name,item.d)
     }
    }else if(o.isInstancedMesh){
     for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,local)
      inspect(o,m.multiplyMatrices(o.matrixWorld,local),o.parent.name+' '+g.type)
     }
    }else if(o.parent!==road.group&&!o.material.contactMap&&o.parent.material?.contactMap===undefined){
     inspect(o,o.matrixWorld,o.name||o.parent.name+' '+g.type)
    }
   })
   return {probes,rows:[...issues.values()].map(r=>[r.name,r.start,r.end,...[r.left,r.right,r.high].map(x=>+x.toFixed(2))])}
  },{id,q:quality})
  console.log(id,report.probes,report.rows.length,JSON.stringify(report.rows))
  failures+=report.rows.length
  await page.close()
 }
 if(failures)process.exitCode=1
}finally{await browser?.close();await server.close()}
