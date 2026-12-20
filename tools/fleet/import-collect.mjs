// node tools/fleet/import-collect.mjs [vehicle key]
// Original CC BY 4.0 sources are cached outside the deployable game.
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import * as T from 'three'
import {prepare} from './compact.mjs'
import {execFileSync} from 'node:child_process'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {collectCars} from '../../src/collectCars.js'
import {packAccessors} from './coachwork.mjs'

const revision='9b8eb87431d86cc9c9b4a8c89c1d402d978e337c'
const base='https://raw.githubusercontent.com/drcollect/collect-cars/'+revision+'/models/full/'
const dir=new URL('../../evidence/imports/',import.meta.url)
await mkdir(dir,{recursive:true})
async function original(key){
 const file=new URL(key+'.glb',dir)
 const bytes=await readFile(file).catch(async err=>{
  if(err.code!=='ENOENT')throw err
  const response=await fetch(base+key+'.glb')
  if(!response.ok)throw Error(response.status+' '+key)
  const data=new Uint8Array(await response.arrayBuffer())
  await writeFile(file,data)
  return data
 })
 const {scene}=await new GLTFLoader().parseAsync(new Uint8Array(bytes).buffer,'')
 scene.updateMatrixWorld()
 return scene
}
function finishFor(name,mat,wheel){
 if(/Paint|Graphite/.test(mat))return 'Paint'
 if(/Glass/.test(mat))return 'Glass'
 if(mat==='Light_White')return /Wing|Ring/.test(name)?'Accent':'White'
 if(mat==='Light_Red')return 'Red'
 if(mat==='Tyre_Rubber')return 'Rubber'
 if(/Brake/.test(name))return 'Rotor'
 if(/Ring|Lip|Nuts|Nut$/.test(name))return 'Chrome'
 if(wheel&&/Spokes|Disc|Cover|Rim|Hub/.test(name))return 'Rim'
 if(/Shaft|SillRail|SkidPlate/.test(name))return 'Graphite'
 if(/Spring/.test(name))return 'Caliper'
 if(/IntakeBlack/.test(mat))return 'Void'
 if(/Carbon/.test(mat))return 'Carbon'
 return 'Lining'
}

// Attach trim to the source fascia without cutting or reshaping the shell.
function tailDetails(add,spec,low){
 const L=spec.length/2
 const box=(m,x,y,z,w,h,d)=>add('Body',m,new T.BoxGeometry(w,h,d).translate(x,y,z))
 const bar=(m,y,z,w,h,d)=>box(m,0,y,z,w,h,d)
 const ring=(x,y,r,z,m)=>add('Body',m,new T.TorusGeometry(r,.005,6,low?24:48).translate(x,y,z))
 for(const [x,y] of spec.ports){
  const z=L-(spec.tipInset??.012)
  const tube=(m,r,depth,offset)=>add('Body',m,new T.CylinderGeometry(r,r,depth,low?20:44,1,true)
   .rotateX(Math.PI/2).translate(x,y,z+offset-depth/2))
  tube('Graphite',.065,.385,-.006)
  tube('Lining',.057,.148,0)
  ring(x,y,.061,z,'Chrome')
  ring(x,y,.065,z-.035,'Graphite')
  add('Body','Lining',new T.CircleGeometry(.06,32).translate(x,y,z-.132))
 }
 if(spec.key==='streamliner')return
 if(spec.key==='wedge'){
  bar('Void',.317,-2.146,1.213,.124,.045)
  for(let j=-2;j<=2;j++)bar('Graphite',.317+j*.023,-2.172,1.21,.005,.014)
  for(const s of [-1,1]){
   box('Lining',s*.511,.309,-2.175,.157,.059,.026)
   box('White',s*.511,.31,-2.19,.124,.032,.006)
  }
 }
 const [y,z,w,h]={
  endurance:[.657,2.413,.316,.079],hypercar:[.833,2.354,.437,.113],
  wedge:[.695,2.204,.36,.091],rally:[1.127,2.307,.469,.126]
 }[spec.key]
 bar('Lining',y,z-.018,w+.027,h+.021,.043)
 bar('Badge',y,z+.005,w,h,.005)
 for(const side of [-1,1]){
  if(spec.key==='wedge'||spec.key==='hypercar'){
   const ledY=spec.key==='wedge'?.782:.7
   const back=spec.key==='wedge'?2.201:2.351
   box('Lining',side*.417,ledY,back,.832,.066,.009)
   const ventY=spec.key==='wedge'?.696:.835
   box('Lining',side*.522,ventY,back,.451,.078,.009)
   for(let j=-1;j<=1;j++)box('Graphite',side*.522,ventY+j*.021,back+.006,.437,.007,.007)
   if(!low)for(let j=0;j<23;j++)box('Graphite',side*(.305+.0195*j),ventY,back+.006,.004,.073,.006)
  }
  if(spec.key==='rally'){
   box('Carbon',side*.418,1.123,2.301,.263,.197,.012)
   for(let i=0;i<6;i++)box('Graphite',side*.418,1.054+.027*i,2.309,.227,.011,.008)
   for(let j=0;j<3;j++)box('Red',side*(.345+.063*j),1.232,2.313,.052,.014,.009)
  }
  if(spec.key==='endurance'){
   box('Void',side*.42,.64,2.37,.72,.115,.04)
   for(let j=0;j<5;j++)box('Red',side*(.306+j*.048),.646,2.4,.032,.021,.015)
  }
 }
}
function convert(source,spec,low){
 const batches=new Map(),scene=new T.Scene()
 const add=(part,finish,geometry)=>{
  const key=part+' '+finish
  if(!batches.has(key))batches.set(key,[])
  batches.get(key).push(prepare(geometry,low,finish))
 }
 source.traverse(o=>{
  if(!o.isMesh)return
  const g=o.geometry.clone().applyMatrix4(o.matrixWorld).rotateY(Math.PI)
  if(spec.key==='rally')g.translate(0,.0011543,0)
  g.computeBoundingBox()
  const c=g.boundingBox.getCenter(new T.Vector3())
  const wheel=o.name.includes('_Wheel_')
  let part=wheel?'Wheel'+(c.z<0?0:1)+(c.x<0?'L':'R'):'Body'
  if(o.name.startsWith('Hypercar_Wing'))part='Wing'
  if(o.name==='Hypercar_Pylon')part='Support'
  const finish=finishFor(o.name,o.material.name,wheel)
  if(o.name==='Streamliner_LightLine'){
   // The original is one continuous light pipe. Route its rear segment
   // to the brake circuit without changing the mesh.
   const sides={White:[],Red:[]},p=g.attributes.position,idx=g.index.array
   for(let i=0;i<idx.length;i+=3){
    const z=(p.getZ(idx[i])+p.getZ(idx[i+1])+p.getZ(idx[i+2]))/3
    sides[z>1.97?'Red':'White'].push(idx[i],idx[i+1],idx[i+2])
   }
   for(const [lens,ids] of Object.entries(sides))add(part,lens,g.clone().setIndex(ids))
  }else add(part,finish,g)
 })
 tailDetails(add,spec,low)
 // Supply working brakes behind the original aero covers and modelled
 // rally rims. Keep calipers attached to the knuckle, independent of spin.
 for(const [i,[width,r,rim]] of spec.tires.entries())for(const side of [-1,1]){
  const id=i+(side<0?'L':'R'),z=spec.axles[i]*spec.length/2
  const x=side*spec.tracks[i]/2
  if(spec.key!=='rally'){
   const disc=new T.CylinderGeometry(rim*.78,rim*.78,.019,low?16:56).rotateZ(Math.PI/2).translate(x,r,z)
   add('Wheel'+id,'Rotor',disc)
  }
  const clamp=new T.BoxGeometry(.036,rim*.68,.046).translate(x+side*width*.112,r,z+rim*.656)
  add('Brake'+id,'Caliper',clamp)
 }
 for(const [name,group] of batches){
  const [part,finish]=name.split(' ')
  const m=new T.MeshStandardMaterial({name:finish,side:T.DoubleSide})
  if(finish==='Accent'){m.emissive.set('#86dcff');m.emissiveIntensity=1.18}
  if(finish==='Chrome'){m.color.set('#c3d1d8');m.metalness=.92;m.roughness=.18}
  const piece=new T.Mesh(mergeGeometries(group),m)
  piece.name=name
  piece.userData={part,finish}
  scene.add(piece)
 }
 scene.userData={credit:'Collect Cars by drcollect, CC BY 4.0',source:base+spec.key+'.glb',
  license:'https://creativecommons.org/licenses/by/4.0/',changes:'Apex Rush vehicle adaptation. See collect-cars.txt'}
 return scene
}

if(process.argv[2]&&!collectCars.some(c=>c.key===process.argv[2]))
 throw Error('Unknown model. Choose '+collectCars.map(c=>c.key).join(', '))
for(const spec of collectCars){
 if(process.argv[2]&&process.argv[2]!==spec.key)continue
 const source=await original(spec.key)
 for(const low of [false,true]){
  const car=convert(source,spec,low)
  const file=spec.key+(low?'-low':'')+'.glb'
  const bytes=Buffer.from(await new GLTFExporter().parseAsync(car,{binary:true}))
  await writeFile(new URL('../../public/fleet/'+file,import.meta.url),packAccessors(bytes))
  console.log(file,car.children.reduce((n,o)=>n+o.geometry.index.count/3,0),'triangles')
 }
 execFileSync(process.execPath,['tools/fleet/compress.mjs','public/fleet',spec.key],{stdio:'inherit'})
}
