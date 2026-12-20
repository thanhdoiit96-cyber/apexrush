// node tools/fleet/import-supercars.mjs [vehicle key]
import * as T from 'three'
import {mergeGeometries,mergeVertices,toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {execFileSync} from 'node:child_process'
import {writeFile} from 'node:fs/promises'
import {modelXMaterial,splitModelX,vf9Material,suvBrakes,addCabin} from './suv-trim.mjs'
import {luxMaterial,splitLux,vfMaterial,splitVF,vfTrim} from './vinfast-trim.mjs'
import {p1Material,splitP1,isolateNissan,gtrMaterial,p1Trim,gtrTrim} from './gtr-trim.mjs'
import {stoMaterial,splitSto,sianMaterial,splitSian,stoAtlas} from './lamborghini-trim.mjs'
import {challengerMaterial,challengerTrim,splitChallenger,gemeraMaterial,splitGemera,roadsterMaterial} from './trio-trim.mjs'
import {isolateSenna,sennaCores,sennaMaterial,splitSenna} from './senna-trim.mjs'
import {supraMaterial,supraTrim} from './supra-trim.mjs'
import {valkyrieTrim,splitValkyrie} from './valkyrie-trim.mjs'
import {zTrim,splitZMaterial} from './z-trim.mjs'
import {readModel} from './read-model.mjs'
import {gt3Material,splitGT3} from './gt3-trim.mjs'
import {prepare} from './compact.mjs'
import {packAccessors} from './coachwork.mjs'

const folder=new URL('../../public/fleet/',import.meta.url)
const sources={
 gt3:{
  file:'gt3',local:new URL('./sources/gt3.glb',import.meta.url),
  sha256:'1c09ccfcd886ccd67c9009867ce1949e75bdf251e8a2745f0c22f64faea719d2',
  angle:Math.PI,length:4.573,materials:gt3Material,split:splitGT3,lowRatio:.09,lowError:.008,
  maps:{Badge:6,GTTrim:10,GTOptics:20,GTPlate:22,GTCabin:23,Rubber:25}
 },
 modelx:{
  file:'modelx',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-104/6a5469a1b776431cb1e1e17a72a2c4f5.glb',
  sha256:'5dca87310b938e9cb3959d862875950b8ec7f961f94c487cb8ed40a3579fc5f1',
  angle:Math.PI/2,length:5.036,materials:modelXMaterial,maps:{},split:splitModelX,cabin:'vf8',lowRatio:.07,lowError:.012
 },
 vf9:{
  file:'vforigin',url:'https://raw.githubusercontent.com/hmthanh/vinfastcar/cf4d09f8b68968726c74d1630a173d60d67e2b13/public/vinfast_origin.glb',
  sha256:'ecead38edaa5fbe26a2792f5e1912e26cfda1eed570c6d8dc14984bd7ff910b1',
  angle:Math.PI,length:5.118,materials:vf9Material,maps:{},cabin:'vf9',lowRatio:.055,lowError:.012
 },
 luxa:{
  file:'luxa',url:'https://raw.githubusercontent.com/TonyLikeDev/3d_car/ab3321a55e6edfdf807963fd3227d46405fe6977/public/models/luxa/vinfast_lux_a.glb',
  sha256:'08d1ba7941001499af7725d4ff963d70d23ce16cbcf745932bad51901d8a6e5d',
  angle:Math.PI,length:4.973,materials:luxMaterial,maps:{DashLogo:32,Dial:34,Buttons:40},split:splitLux,lowRatio:.04
 },
 vf3:{
  file:'vf3b',url:'https://raw.githubusercontent.com/thanhhaikia/danang-mega-drive-3d/4afb81535e7db291b130e5f19664f129a5d822b8/public/models/lineup/vf3.glb',
  sha256:'c4c2f00c37fd1d609f67f1c8c639da1aee50533a1e9940fb57636dc326f19e6b',
  angle:Math.PI,length:3.19,materials:vfMaterial,maps:{},split:splitVF,lowRatio:.12,lowError:.012
 },
 p1gtr:{
  file:'p1gtr',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-044/d805bec04cf5407fa7c036c20c726d39.glb',
  sha256:'c8309e98175d388badbd3b39d2f6267e16f9a104556c85e1440667b20d547f57',
  angle:Math.PI,length:4.588,materials:p1Material,maps:{TyreLettering:28},split:splitP1
 },
 gtr20:{
  file:'gtr20',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-116/c8381102444843d49b0e8fb1c1434389.glb',
  sha256:'ff91437ae404dc8b7e3dbdaa63777c76bbd0e9fa17f74095edd7401c74d5c59f',
  angle:Math.PI,length:4.71,materials:gtrMaterial,maps:{}
 },
 sto:{
  file:'sto',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-155/1d10481ff96246d4b67242bddd394d43.glb',
  sha256:'9d01d04851401c4279ee722f8cb9588a45e3d1143a0a273c10f59c105c13a289',
  angle:Math.PI,length:4.549,materials:stoMaterial,maps:{White:17,Red:17,StripeSTO:7},split:splitSto
 },
 sian:{
  file:'sian',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-060/df1917d8890d454d9cb72347729efd2d.glb',
  sha256:'f46b86cb3e3c1e3de04d936ea6764d9f6c2a166a98c561ff2af567a0ac396d3c',
  angle:Math.PI,length:4.98,materials:sianMaterial,maps:{Badge:0,Wordmark:27},split:splitSian
 },
 challenger:{
  file:'challenger',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-070/c91bea8c7d114555a0d5ca400dc17db6.glb',
  sha256:'e6ed47d2ac3e3148f10d297629ddbcff8cf404501242e03ce2910e28316d6ec3',
  angle:0,length:5.06,materials:challengerMaterial,maps:{},split:splitChallenger
 },
 gemera:{
  file:'gemera',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-148/8bae74bd359940508717afb5c1f212a3.glb',
  sha256:'0f5265c7ce5c54e01533582da2d2a6802a89023810a67c3c0c1a0f07cd3bf6e8',
  angle:0,length:4.975,materials:gemeraMaterial,maps:{Wordmark:23,Shield:41,Ghost:42},split:splitGemera
 },
 roadster:{
  file:'tesla',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-057/1fbf29e297bd4a17ac39a00a378441d8.glb',
  sha256:'6aa25ded1c3af2ee6fe751d557e6dfc6f939f298c58d1f08d8e68b8077a02ef8',
  angle:Math.PI,centreX:0,length:4.627,materials:roadsterMaterial,maps:{}
 },
 senna:{
  local:new URL('./sources/mclaren-senna.glb',import.meta.url),file:'mclaren-senna',
  sha256:'649af900fb6bcc22b20fee1d65afa5edaba722ed62f2ef027ae64071c6903177',
  angle:Math.PI,length:4.744,materials:sennaMaterial,maps:{}
 },
 supra:{
  file:'supra2',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-060/86f609515557438e93bd3c6145ef99ca.glb',
  sha256:'66d783670fd31ff8ac98d650327a503637ec2e6ee58bc7ec81203eade5e7e6ac',
  angle:Math.PI,length:4.382,materials:supraMaterial,maps:{}
 },
 valkyrie:{
  file:'valkyrie',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-036/62925942d1b94097bd778c320cb0439a.glb',
  sha256:'caee099dfb543c87a6fcf02e6b5849b9452f0c2d6a0d60fbc035f7d3f874a31c',
  angle:0,length:4.5,maps:{},
  materials(id,name){
   if(/^Mesh[1-4]_/.test(name))return [id===1?'Rubber':'Rim','Wheel']
   return [['Paint','Rubber','Black','White','Satin','Glass','Black','Lens','Titanium','Aluminium','Aluminium','Carbon','Black'][id],'Body']
  }
 },
 zproto:{
  file:'zproto',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-020/db9a5f7ae9d84a0fb01cac96afe3e69c.glb',
  sha256:'439610723085219038e6ef5a3544ee80d3e145ae4412aecefb30028c6f43033f',
  angle:Math.PI,length:4.382,materials:nissan,maps:{}
 },
 revuelto:{
  file:'lamborghini-revuelto',url:'https://raw.githubusercontent.com/k41ts/hypercar-garage/5d1580f270225c491f9b20fceda573d0513b9c07/public/models/lamborghini-revuelto.glb',
  sha256:'946e0fc5315e6b61e86981e31d61f4d311bea3242f645fd99f8c65088cebb0b2',
  angle:-Math.PI/2,centreZ:.0175,length:4.947,
  materials:revuelto,maps:{TyreLettering:1}
 },
 c8:{
  file:'c8stingray',url:'https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-125/1f805cf2bf1544248c2cdebe16e6a913.glb',
  sha256:'df662487c3f8f74fa0e48d43e877b9237748a861b953af2561ffbaca8edec2cc',
  angle:Math.PI,length:4.63,materials:corvette,maps:{C8Trim:0,C8Body:2,C8Floor:9}
 }
}
const styles={
 GTTrim:[0xffffff,.46,.31],GTOptics:[0xffffff,.33,.19],GTPlate:[0xffffff,.14,.32],GTCabin:[0xffffff,.08,.60],
 Needle:[0xf0320a,.08,.34],Dial:[0xffffff,.04,.46],DashLogo:[0xffffff,.08,.35],Buttons:[0xffffff,.06,.48],
 StripeSilver:[0xc7d4da,.66,.27],StripeBlack:[0x131519,.42,.26],
 Arancio:[0xff6410,.37,.25],Badge:[0xffffff,.42,.28],StripeSTO:[0xffffff,.22,.33],
 Ivory:[0xd5cdbf,.04,.53],Amber:[0xf16c0b,.17,.23],
 StripeSupra:[0x11151e,.28,.35],Oxblood:[0x9b1821,.04,.54],Suede:[0x19191e,.04,.75],
 TailLens:[0x480011,.1,.15],Satin:[0x22252a,.38,.38],Black:[0x10121a,.41,.21],Aluminium:[0xadb2b6,.83,.24],
 Titanium:[0x686a75,.8,.32],Lens:[0x6b7e8b,.1,.1],Reflector:[0x980311,.3,.16],
 TyreLettering:[0xcccccc,0,.75],C8Trim:[0xffffff,.36,.43],C8Body:[0xffffff,.43,.26],C8Floor:[0xbac2c8,.42,.47]
}
function nissan(id){
 const finish=['Black','Paint','Rubber','Rotor','Rim','Glass','Lining','Black','Aluminium','Lens','White','TailLens','Red'][id]
 return [finish,id>=2&&id<=4?'Wheel':'Body']
}
function revuelto(id){
 const finish=[
  'Lining','White','Satin','Red','Satin','Black','Paint','Black','Titanium','Lining',
  'Void','Aluminium','Graphite','Satin','Aluminium','Aluminium','Aluminium','Red','Lens','Glass',
  'Satin','Carbon','Black','Graphite','Aluminium','Carbon','Graphite','Rubber','Titanium','Rotor',
  'Caliper','Aluminium','TyreLettering','Rim','Aluminium','Black'
 ][id]
 return [finish,id===30||id===31?'Brake':id>=24?'Wheel':'Body']
}
function corvette(id,name){
 const wheels={Rim:'Rim',Tire:'Rubber',Bolt:'Aluminium',Brake:'Caliper',Brake_disk:'Rotor'}
 if(wheels[name])return [wheels[name],name==='Brake'?'Brake':'Wheel']
 if(name==='Body_mirror')return ['Black','Body']
 if(!id)return [name.startsWith('Plane')?'Void':'C8Trim','Body']
 if(id===2)return [name==='Front_headlight'?'Lens':name==='Mirror_back'?'Aluminium':name==='Vipers_garage'?'Black':'Glass','Body']
 if(id===3)return ['C8Floor','Body']
 if(name==='Circle')return ['Titanium','Body']
 if(name==='Rear_headlight001')return ['Black','Body']
 if(name.startsWith('Rear_headlight'))return ['Red','Body']
 if(name==='Front_headlight001')return ['White','Body']
 if(name.includes('lattice'))return ['Void','Body']
 if(/headlight|vipes|Cube|Front_bump_wings|Side_windows|^Front_bumper$/.test(name))return ['C8Body','Body']
 return ['Paint','Body']
}
function splitCar(scene,spec,atlas){
 if(spec===sources.gtr20)isolateNissan(scene)
 if(spec===sources.senna)isolateSenna(scene)
 const all=new T.Box3().setFromObject(scene,true),centre=all.getCenter(new T.Vector3())
 const {angle,length,maps}=spec
 const scale=length/(angle%Math.PI===0?all.max.z-all.min.z:all.max.x-all.min.x)
 const groups=new Map(),shell=[]
 function add(part,finish,g){
  if(spec===sources.modelx&&part==='Body'&&['Paint','Black','Glass','Aluminium','Lens','TailLens'].includes(finish)){
   // The source uses flat shading. Smooth neighbouring faces across UV
   // islands while retaining the hard edges around lights and shut lines.
   for(const key of Object.keys(g.attributes))if(key!=='position'&&key!=='normal')g.deleteAttribute(key)
   g=toCreasedNormals(g.scale(100,100,100),.65).scale(.01,.01,.01)
  }
  if(spec===sources.valkyrie){
   // Remove the ten unused UV channels and smooth across panel seams.
   for(const key of Object.keys(g.attributes))if(key!=='position'&&key!=='normal')g.deleteAttribute(key)
   // Compute normals in centimetres so neighbouring vents stay separate.
   g=toCreasedNormals(g.scale(100,100,100),.63).scale(.01,.01,.01)
  }
  if(!g.index)g=mergeVertices(g,1e-5)
  const key=part+' '+finish
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(prepare(g,false,finish,finish in maps))
 }
 scene.traverse(o=>{
  if(!o.isMesh)return
  const id=Number(o.material.name.slice(1))
  const [finish,part]=spec.materials(id,o.name.split('_low')[0])
  const g=o.geometry.clone().applyMatrix4(o.matrixWorld)
   .translate(-(spec.centreX??centre.x),-all.min.y,-(spec.centreZ??centre.z)).rotateY(angle).scale(scale,scale,scale)
  if(!g.attributes.normal)g.computeVertexNormals()
  if(spec===sources.valkyrie){
   if(o.name.startsWith('Mesh7'))return
   if(part==='Body'&&id===0){shell.push(g);return}
  }
  if(spec.split?.(o.name,g,add,id,atlas))return
  if(spec===sources.senna&&splitSenna(id,g,add))return
  if(spec===sources.zproto&&splitZMaterial(id,g,add))return
  if(spec===sources.c8&&finish==='Lens'){
   // Follow the upper edge of the original light cover. The stock LED
   // strip is extremely thin and partially occluded by the lamp housing.
   const lens=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
   const ray=new T.Raycaster(),dir=new T.Vector3(0,0,1)
   for(const side of [-1,1]){
    const points=[]
    for(let i=0;i<=24;i++){
     const x=side*(.47+.321*i/24)
     let first,last
     for(let j=0;j<100;j++){
      const y=.59+j*.0023
      ray.set(new T.Vector3(x,y,-2.2),dir)
      if(ray.intersectObject(lens).length){first??=y;last=y}
     }
     if(first===undefined)continue
     ray.set(new T.Vector3(x,first+.79*(last-first),-2.2),dir)
     const hit=ray.intersectObject(lens)[0]
     if(hit)points.push(hit.point)
    }
    if(points.length<20)throw Error('Incomplete C8 running light')
    add('Body','White',new T.TubeGeometry(new T.CatmullRomCurve3(points),32,.006,6))
   }
  }
  if(spec===sources.revuelto&&id===21){
   // The carbon material covers both the bonnet and the undertray.
   const {position:p}=g.attributes,idx=g.index.array
   const split={Paint:[],Carbon:[]}
   for(let i=0;i<idx.length;i+=3){
    const a=idx[i],b=idx[i+1],c=idx[i+2]
    const bonnet=[a,b,c].every(j=>p.getY(j)>.29&&p.getZ(j)<-1.1)
    split[bonnet?'Paint':'Carbon'].push(a,b,c)
   }
   for(const [label,ids] of Object.entries(split))add('Body',label,g.clone().setIndex(ids))
   return
  }
  if(part==='Body'||part==='Cockpit')return add(part,finish,g)
  const corners={},p=g.attributes.position,idx=g.index.array
  for(let i=0;i<idx.length;i+=3){
   const key=part+(p.getZ(idx[i])<0?'0':'1')+(p.getX(idx[i])<0?'L':'R')
   ;(corners[key]??=[]).push(idx[i],idx[i+1],idx[i+2])
  }
  for(const [key,indices] of Object.entries(corners))add(key,finish,g.clone().setIndex(indices))
 })
 if(spec===sources.valkyrie){
  splitValkyrie(mergeGeometries(shell),add)
  valkyrieTrim(groups,add)
 }
 if(spec.cabin)suvBrakes(groups,add)
 if(spec===sources.vf3)vfTrim(groups,add)
 if(spec===sources.p1gtr)p1Trim(groups,add)
 if(spec===sources.gtr20)gtrTrim(groups,add)
 if(spec===sources.challenger)challengerTrim(add)
 if(spec===sources.senna)sennaCores(add)
 if(spec===sources.supra)supraTrim(groups,add)
 if(spec===sources.zproto)zTrim(groups,add)
 if(spec===sources.revuelto){
  // The custom source has blank mirror mounts. Fit two swept mirror caps
  // with a recessed silver face, using the original mounting points.
  for(const side of [-1,1]){
   const stalk=new T.CatmullRomCurve3([
    new T.Vector3(.835*side,.645,-.793),new T.Vector3(.90*side,.686,-.745),
    new T.Vector3(.985*side,.723,-.686)
   ])
   add('Body','Black',new T.TubeGeometry(stalk,8,.013,8))
   function cap(x,y,z,w,h,d,mat){
    const g=new T.SphereGeometry(1,26,14)
    const p=g.attributes.position
    for(let i=0;i<p.count;i++){
     const u=p.getX(i)
     p.setXYZ(i,u*w,p.getY(i)*h*(1-.25*u*side)+side*u*.012,p.getZ(i)*d+side*u*.039)
    }
    g.computeVertexNormals()
    add('Body',mat,g.translate(x*side,y,z))
   }
   cap(1.001,.753,-.688,.135,.047,.059,'Carbon')
   cap(1.001,.751,-.652,.124,.039,.028,'Black')
   cap(1.001,.752,-.646,.114,.032,.025,'Aluminium')
  }
 }
 const batches=new Map([...groups].map(([name,list])=>[name,mergeGeometries(list)]))
 if(spec===sources.revuelto){
  // Remove the static camber baked into the show car. The simulation
  // applies live camber at the hub, outside the spinning wheel group.
  for(const i of [0,1])for(const side of [-1,1]){
   const corner=i+(side<0?'L':'R')
   const p=batches.get('Wheel'+corner+' Rubber').attributes.position
   const c=new T.Box3().setFromBufferAttribute(p).getCenter(new T.Vector3())
   for(const [k,g] of batches)if(k.split(' ')[0].endsWith(corner)){
    g.translate(-c.x,-c.y,-c.z).rotateZ(-side*.071).translate(c.x,c.y,c.z)
   }
  }
 }
 return batches
}

function measure(meshes,length){
 const box=key=>new T.Box3().setFromBufferAttribute(meshes.get(key).attributes.position)
 const tracks=[],tires=[],centres=[]
 for(const i of [0,1]){
  const centre=side=>box('Wheel'+i+side+' Rubber').getCenter(new T.Vector3())
  const l=centre('L'),r=centre('R')
  const size=box('Wheel'+i+'L Rubber').getSize(new T.Vector3())
  const rim=box('Wheel'+i+'L Rim').getSize(new T.Vector3())
  tracks.push(r.x-l.x)
  centres.push((l.z+r.z)/2)
  tires.push([size.x,size.y/2,rim.y/2])
  for(const side of ['L','R']){
   const c=side==='L'?l:r
   for(const [name,g] of meshes)if(name.split(' ')[0].endsWith(i+side)){
    g.translate((side==='L'?-.5:.5)*tracks[i]-c.x,size.y/2-c.y,centres[i]-c.z)
   }
  }
 }
 const bounds=new T.Box3()
 for(const name of meshes.keys())bounds.union(box(name))
 const size=bounds.getSize(new T.Vector3())
 const dims={length,width:size.x,roof:size.y,shellWidth:box('Body Paint').getSize(new T.Vector3()).x,
  tracks,tires,base:centres[1]-centres[0],nose:centres[0]+length/2}
 console.log(JSON.stringify(dims,(_,v)=>typeof v==='number'?+v.toFixed(6):v))
}

if(process.argv[2]&&!Object.hasOwn(sources,process.argv[2]))
 throw Error('Unknown model. Choose '+Object.keys(sources).join(', '))
for(const [key,spec] of Object.entries(sources)){
 if(process.argv[2]&&process.argv[2]!==key)continue
 const {scene,image,credit}=await readModel(spec)
 const atlas=spec===sources.sto?await stoAtlas(image(7)):null
 const meshes=splitCar(scene,spec,atlas)
 measure(meshes,spec.length)
 for(const index of new Set(Object.values(spec.maps)))await writeFile(new URL(key+'-'+index+'.png',folder),atlas&&index===7?atlas.ink:image(index))
 for(const low of [false,true]){
  const model=new T.Scene()
  for(const [name,g] of meshes){
   const [part,finish]=name.split(' ')
   if(low&&(part==='Cockpit'||part==='Detail'))continue
   const [color,metalness,roughness]=styles[finish]??[0xffffff,0,.5]
   const m=new T.MeshStandardMaterial({name:finish,side:T.DoubleSide,color,metalness,roughness})
   if(['Wordmark','Ghost','Badge','StripeSTO','Buttons'].includes(finish))m.alphaTest=.45
   if(finish==='Lens'||finish==='TailLens'){m.transparent=true;m.opacity=finish==='Lens'?.18:.32}
   // Reduce the dense SUV tyre treads and the sedan's projector internals,
   // grille and cockpit. Retain full-resolution paint and glass.
   const reduce=spec.cabin&&finish==='Rubber'||key==='luxa'&&!['Paint','Glass','Rubber','Lens','TailLens','Red'].includes(finish)
   const ratio=low?spec.lowRatio??(key==='gtr20'?.055:.17):part==='Cockpit'?.27:.32
   const mesh=new T.Mesh(low||reduce?prepare(g,true,finish,true,ratio,low?spec.lowError:undefined):g,m)
   mesh.name=name
   mesh.userData={part,finish}
   if(finish in spec.maps)mesh.userData.texture=key+'-'+spec.maps[finish]+'.png'
   model.add(mesh)
  }
  if(spec.cabin&&!low)await addCabin(model,spec.cabin)
  model.userData={...credit,changes:'Converted for Apex Rush, see modern-cars.txt'}
  const file=key+(low?'-low':'')+'.glb'
  const data=Buffer.from(await new GLTFExporter().parseAsync(model,{binary:true}))
  await writeFile(new URL(file,folder),packAccessors(data))
  console.log(file,model.children.reduce((total,o)=>total+o.geometry.index.count/3,0),'triangles')
 }
 execFileSync(process.execPath,['tools/fleet/compress.mjs','public/fleet',key],{stdio:'inherit'})
}
