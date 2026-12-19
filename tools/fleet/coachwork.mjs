// Shared metric coachwork, wheels and two meshopt game LODs. +Z aft, +Y up.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {finishPanels} from '../../src/bodyFinish.js'

const {abs,sin,cos,PI,sqrt,exp,min,max,sign}=Math,TAU=PI*2
const mix=(a,b,t)=>a+(b-a)*t
const pair=[-1,1]
const V=p=>new T.Vector3(...p)
const wave=(x,w)=>exp(-((x/w)**2))
function profile(points){
 // Evaluate y(z) using monotonic Hermite tangents at the survey stations.
 const p=points.map(([x,y])=>({x,y}))
 const slope=p.map(({x,y},i)=>{
  if(!i||i===p.length-1)return 0
  const a=(y-p[i-1].y)/(x-p[i-1].x),b=(p[i+1].y-y)/(p[i+1].x-x)
  return a*b<=0?0:2*a*b/(a+b)
 })
 return z=>{
  const i=p.findIndex(({x})=>x>=z)
  if(i<=0)return p[i===0?0:p.length-1].y
  const a=p[i-1],b=p[i],span=b.x-a.x,t=(z-a.x)/span
  return mix(a.y,b.y,t*t*(3-2*t))+span*t*(1-t)*mix(slope[i-1],-slope[i],t)
 }
}
export {mix,pair,V,wave,profile,TAU}
function model(spec,low,draw,extraFinishes){
 const L=spec.length/2,axles=spec.axles.map(a=>a*L)
 const palette={
  Paint:[spec.color,.57,.244],Rim:[spec.rim,.82,.2],Chrome:['#dae2ea',.88,.16],
  Duct:['#111315',.08,.79],Graphite:['#34383c',.72,.32],Lining:['#06070a',.1,.68],Void:['#111317',.17,.65],
  Glass:['#121922',.22,.085,.68],Optic:['#18212c',.22,.114,.19],Carbon:['#191b20',.44,.36],
  Rubber:['#1b1c1c',.02,.73],Rotor:['#868785',.72,.4],Caliper:[spec.caliper,.41,.28],
  Seat:['#282733',.05,.58],Stripe:['#d5caa0',.44,.29],Red:['#fe1020',.25,.16],
  White:['#eaf6ff',.21,.16],Ruby:['#5a0610',.34,.23],Plate:['#171920',.24,.38],...extraFinishes
 }
 const materials={}
 for(const [name,[color,metalness,roughness,opacity=1]] of Object.entries(palette)){
  const mat=name==='Paint'
   ?new T.MeshPhysicalMaterial({name,color,metalness,roughness:.285,clearcoat:1,clearcoatRoughness:.085,side:T.DoubleSide})
   :new T.MeshStandardMaterial({color,metalness,roughness,opacity,transparent:opacity<1,side:T.DoubleSide,name})
  if(['Red','White'].includes(name))mat.emissive.set(color)
  materials[name]=mat
 }
 const root=new T.Scene(),batches=new Map()
 root.name=spec.name
 let part='Body'
 const quality=n=>low?max(2,Math.ceil(n*.38)):n
 function add(m,g,pos=[0,0,0],rot=[0,0,0]){
  g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot))).translate(...pos)
  if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
  const id=part+' '+m
  if(!batches.has(id))batches.set(id,[])
  batches.get(id).push(g)
 }
 function grid(m,cols,rows,fn,uv=[1,1]){
  const positions=[],tex=[],idx=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,v=j/rows
   positions.push(...fn(u,v));tex.push(u*uv[0],v*uv[1])
   if(i<cols&&j<rows){
    const a=j*(cols+1)+i,b=a+cols+1
    idx.push(a,a+1,b,b,a+1,b+1)
   }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  g.setIndex(idx);g.computeVertexNormals()
  add(m,g)
 }
 function line(m,r,n,fn){
  const steps=quality(n)
  const path=new T.CatmullRomCurve3(Array.from({length:steps+1},(_,i)=>V(fn(i/steps))))
  add(m,new T.TubeGeometry(path,steps,r,low?4:7))
 }
 function rod(m,a,b,r){
  const A=V(a),B=V(b),d=B.clone().sub(A)
  const g=new T.CylinderGeometry(r,r,d.length(),low?6:10)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.normalize()))
  add(m,g,A.lerp(B,.5).toArray())
 }
 function box(m,pos,dims,r=0,rot){
  add(m,r&&!low?new RoundedBoxGeometry(...dims,1,r):new T.BoxGeometry(...dims),pos,rot)
 }
 function oval(m,pos,dims,rot){
  add(m,new T.SphereGeometry(1,quality(24),quality(14)).scale(...dims),pos,rot)
 }
 function disc(m,pos,r,h,rot=[0,0,PI/2],n=48){
  add(m,new T.CylinderGeometry(r,r,h,quality(n)),pos,rot)
 }
 // Rounded corners in an arbitrary local plane.
 function inset(m,frame,width,height,r,depth=0,border=null){
  const n=low?5:10
  const edge=t=>{
   if(t===1)t=0
   const k=Math.floor(t*4),a=k*PI/2+min(1,(t*4-k)*n/(n-1))*PI/2
   return [(k===0||k===3?1:-1)*(width/2-r)+r*cos(a),(k<2?1:-1)*(height/2-r)+r*sin(a)]
  }
  grid(m,4*n,4,(u,v)=>{const [x,y]=edge(u);return frame(x*v,y*v,depth)})
  if(border)grid(border,4*n,2,(u,v)=>{
   const [x,y]=edge(u)
   return frame(x*(1+.026*v),y*(1+.063*v),depth+.009*v)
  })
 }
 // A patch with a real opening. Four strips join the rectangular
 // boundaries of the neighbouring panels to a rounded aperture. Successive
 // loops roll the paint inwards, then taper into a dark radiator plenum.
 function duct(surface,{insetX=.08,insetY=.11,round=.36,depth=.09,lip=.008,trim='Duct',skin='Paint',taper=.12}={}){
  const n=quality(18)
  const edge=t=>{
   const i=min(3,Math.floor(t*4)),p=t*4-i
   return [[2*p-1,-1],[1,2*p-1],[1-2*p,1],[-1,1-2*p]][i]
  }
  const ring=(u,k,d,square=false)=>{
   const [a,b]=edge(u)
   const f=square?1:1/(abs(a)**(2/round)+abs(b)**(2/round))**(round/2)
   return surface((1+a*f*k*(square?1:1-insetX))/2,(1+b*f*k*(square?1:1-insetY))/2,d)
  }
  const blend=(a,b,v)=>a.map((x,i)=>mix(x,b[i],v))
  grid(skin,n*4,low?2:5,(u,v)=>blend(ring(u,1,0,true),ring(u,1.045,0),v))
  const rings=[[1.045,0],[1.018,lip*.74],[.998,lip],[.975,lip*.62],[.953,-.005],[.943,-.012],[1-taper,-depth]]
  for(let j=1;j<rings.length;j++){
   const [k0,d0]=rings[j-1],[k1,d1]=rings[j]
   grid(j<5?skin:trim,n*4,j===6?3:1,(u,v)=>ring(u,mix(k0,k1,v),mix(d0,d1,v)))
  }
  grid('Duct',n*4,4,(u,v)=>ring(u,(1-taper)*v,-depth))
 }
 // A closed contoured trim strip with a rounded section.
 function strip(mat,steps,path,section){
  grid(mat,quality(steps),section.length-1,(u,v)=>path(u,...section[Math.round(v*(section.length-1))]))
 }
 const blade=[[0,0],[.002,.007],[.007,.01],[.011,.007],[.013,0],[.012,-.026],[.001,-.026],[0,0]]
 const deform=draw({spec,low,L,axles,quality,add,grid,line,rod,box,oval,disc,inset,duct,strip,blade,setPart:p=>{part=p}})
 for(const s of pair)for(const [i,z] of axles.entries()){
  const [tire,r,rim]=spec.tires[i],half=tire/2,x=s*spec.tracks[i]/2
  const id=i+(s<0?'L':'R')
  part='Wheel'+id
  const wheel=(d,a,h)=>[x+s*d,r+h*cos(a),z+h*sin(a)]
  const lathe=(m,section,n=64)=>{
   grid(m,quality(n),section.length-1,(u,v)=>{
    const [d,h]=section[Math.round(v*(section.length-1))]
    return wheel(d,TAU*u,h)
   })
  }
  lathe('Rubber',[[-half+.01,rim-.01],[-half,r-.04],[-half+.009,r-.014],[-half+.021,r-.003],[-half+.042,r],
    [half-.042,r],[half-.021,r-.003],[half-.009,r-.014],[half,r-.04],[half-.01,rim-.01]])
  if(!low){
   // Thin shoulder cuts delineate individual tread blocks at close range.
   for(const edge of pair)for(let j=0;j<68;j++){
    const a=TAU*j/68
    grid('Lining',3,1,(u,v)=>wheel(edge*(half-.064+.051*u),a+.054*u+.008*v,r+.001-.01*u**5))
   }
   for(const h of [rim+.008,r-.038,r-.025]){
    const d=half-.01+.01*min(1,(h-rim)/.04)
    lathe('Rubber',[[d-.003,h-.002],[d+.0018,h],[d-.003,h+.002]],76)
   }
   lathe('Chrome',[[half-.003,rim-.012],[half+.002,rim-.008],[half+.002,rim-.005],[half-.002,rim]],80)
  }
  lathe('Rim',[[half-.08,rim-.016],[half-.003,rim-.013],[half,rim-.004],[half-.004,rim+.002],[half-.066,rim]])
  lathe('Graphite',[[half-.01,rim-.014],[-half+.018,rim-.014],[-half+.018,rim]])
  disc('Rotor',wheel(half-.071,0,0),rim*.837,.024)
  disc('Graphite',wheel(half-.052,0,0),.102,.038)
  disc('Rim',wheel(half-.022,0,0),.071,.049)
  disc('Graphite',wheel(half+.004,0,0),.041,.01)
  disc('Chrome',wheel(half+.01,0,0),.023,.009)
  for(let k=0;k<spec.spokes;k++){
   const a=TAU*k/spec.spokes
   // Paired forged spokes with a concave hub and a machined front bevel.
   for(const b of pair){
    const spoke=(u,j,d)=>{
     const radius=mix(.058,rim-.005,u)
     const angle=a+b*(.056+.077*u*u)+s*.026*sin(u*PI)
     const width=.011+.005*(1-u)**3+.006*u**4
     return wheel(half-.024+.025*sin(u*PI*.62)+d,angle+j*width/radius,radius)
    }
    strip('Rim',low?6:12,spoke,[[-1,-.021],[-1,-.004],[-.68,0],[.68,0],[1,-.004],[1,-.021],[-1,-.021]])
   }
   if(!low){
    disc('Chrome',wheel(half+.006,a,.055),.006,.012,undefined,8)
    for(let ring=0;ring<3;ring++)for(let j=0;j<3;j++){
     disc('Lining',wheel(half-.058,a+j*.185+ring*.081,.141+.024*ring),.004,.002,undefined,6)
    }
   }
  }
  part='Brake'+id
  box('Caliper',[x+s*(half-.054),r+.023,z+(i?-1:1)*.162],[.049,.199,.072],.019)
  if(!low)for(let k=-1;k<=1;k++)box('Lining',[x+s*(half-.028),r+.023+k*.024,z+(i?-1:1)*.165],[.004,.009,.042])
 }
 for(const [name,list] of batches){
  const [part,finish]=name.split(' ')
  // Discard unused pole vertices before packing the index stream.
  const geometry=mergeGeometries(list)
  const remap=new Map()
  for(const [i,index] of geometry.index.array.entries()){
   if(!remap.has(index))remap.set(index,remap.size)
   geometry.index.array[i]=remap.get(index)
  }
  for(const [key,attr] of Object.entries(geometry.attributes)){
   const n=attr.itemSize,data=new Float32Array(n*remap.size)
   for(const [old,i] of remap)data.set(attr.array.subarray(n*old,n*old+n),n*i)
   geometry.setAttribute(key,new T.BufferAttribute(data,n))
  }
  const vertices=geometry.attributes.position
  if(part==='Body'&&deform){
   deform(vertices)
   geometry.computeVertexNormals()
  }
  const normal=geometry.attributes.normal
  if(part==='Body'&&finish==='Paint'){
   // Match normals across independently sampled panel boundaries. Do
   // not soften the machined edges of grilles, badges or shut lines.
   const joins=new Map(),p=new T.Vector3(),n=new T.Vector3()
   for(let j=0;j<vertices.count;j++){
    p.fromBufferAttribute(vertices,j).multiplyScalar(1e4).round()
    const key=p.x+','+p.y+','+p.z
    const first=joins.get(key)
    if(first===undefined){joins.set(key,j);continue}
    n.fromBufferAttribute(normal,first)
    const v=new T.Vector3().fromBufferAttribute(normal,j)
    const angle=n.dot(v)
    if(abs(angle)<.66)continue
    n.addScaledVector(v,sign(angle)).normalize()
    normal.setXYZ(first,n.x,n.y,n.z)
    n.multiplyScalar(sign(angle))
    normal.setXYZ(j,n.x,n.y,n.z)
   }
  }
  for(let j=0;j<normal.count;j++){
   if(!normal.getX(j)&&!normal.getY(j)&&!normal.getZ(j))normal.setXYZ(j,0,1,0)
  }
  const mesh=new T.Mesh(geometry,materials[finish])
  mesh.name=name
  mesh.userData={part,finish}
  root.add(mesh)
 }
 // Fit the splitter and outlets inside the specified overhangs. Never
 // stretch the wheels or change their centres when fitting the shell.
 const bounds=new T.Box3().setFromObject(root,true)
 const shell=new T.Box3().setFromObject(root.getObjectByName('Body Paint'),true)
 for(const mesh of root.children){
  if(/^(Wheel|Brake)/.test(mesh.userData.part))continue
  const pos=mesh.geometry.attributes.position
  for(let i=0;i<pos.count;i++){
   const z=pos.getZ(i),y=pos.getY(i)
   if(z>1.65)pos.setZ(i,1.65+(z-1.65)*(L-1.65)/(bounds.max.z-1.65))
   if(z< -1.76)pos.setZ(i,-1.76+(z+1.76)*(L-1.76)/(-bounds.min.z-1.76))
   if(y>1.05)pos.setY(i,1.05+(y-1.05)*(spec.roof-1.05)/(bounds.max.y-1.05))
   pos.setX(i,pos.getX(i)*spec.width/(shell.max.x-shell.min.x))
  }
  mesh.geometry.computeBoundingBox()
 }
 return {scene:root,materials}
}

globalThis.FileReader=class {
 readAsArrayBuffer(blob){
  blob.arrayBuffer().then(buffer=>{this.result=buffer;this.onloadend()})
 }
}
export function packAccessors(glb){
  // The fleet repacker expects tightly packed, unpadded accessor lengths.
  const end=20+glb.readUInt32LE(12)
  const json=JSON.parse(glb.toString('utf8',20,end))
  for(const a of json.accessors){
   const v=json.bufferViews[a.bufferView]
   const size=({VEC3:3,VEC2:2,SCALAR:1})[a.type]*(a.componentType===5123?2:4)
   if(v.byteStride&&v.byteStride!==size)throw Error('Interleaved vertices')
   delete v.byteStride
   v.byteLength=a.count*size
  }
  const data=Buffer.from(JSON.stringify(json))
  glb.fill(32,20,end)
  data.copy(glb,20)
  return glb

}

export async function exportCar(spec,draw,folder,filename,extraFinishes={}){
 const dir=new URL('../../evidence/'+folder+'/',import.meta.url)
 await mkdir(dir,{recursive:true})
 for(const low of [false,true]){
  const asset=spec.key+(low?'-low':'')+'.glb'
  const {scene,materials}=model(spec,low,draw,extraFinishes)
  const triangles=scene.children.reduce((n,m)=>n+m.geometry.index.count/3,0)
  const glb=Buffer.from(await new GLTFExporter().parseAsync(scene,{binary:true}))
  if(!low){
   // The editable file includes the curved bumpers as seen in the garage.
   // The game applies these at load time, along with the optional decals.
   const body=new T.Group(),preview=new T.Scene()
   preview.add(body)
   for(const m of [...scene.children]){
    const {finish,part}=m.userData
    if(!finish.startsWith('Stripe')||spec.livery)(part==='Body'?body:preview).add(m)
   }
   const {Paint,Red,White}=materials
   finishPanels(body,spec,Paint,Red,White,false)
   const standalone=await new GLTFExporter().parseAsync(preview,{binary:true})
   await writeFile(new URL(filename+'.glb',dir),Buffer.from(standalone))
  }
  packAccessors(glb)
  await writeFile(new URL('../../public/fleet/'+asset,import.meta.url),glb)
  console.log(asset,triangles,'triangles')
 }
 execFileSync(process.execPath,['tools/fleet/compress.mjs','public/fleet',spec.key],{stdio:'inherit'})
 execFileSync(process.execPath,['tools/fleet/turbo-view.mjs',folder,filename,spec.name],{stdio:'inherit'})
}
