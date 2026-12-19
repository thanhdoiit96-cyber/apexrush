import {Vector3} from 'three'
import {components} from './components.mjs'

// The STO paint atlas combines body colour, orange contrast panels and the
// door graphics. Extract a transparent decal so the paint stays adjustable.
export async function stoAtlas(bytes){
 const {default:sharp}=await import('sharp')
 const {data,info:{width,height}}=await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const pixels=Buffer.alloc(data.length)
 const offset=(u,v)=>4*(Math.floor((u-Math.floor(u))*width)+width*Math.floor((v-Math.floor(v))*height))
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=(y*width+x)*4
  const badge=x>380&&x<441&&((y>235&&y<416)||(y>535&&y<731))
  if(badge&&data[i+2]-data[i]<=42)data.copy(pixels,i,i,i+4)
 }
 const ink=await sharp(pixels,{raw:{width,height,channels:4}}).png().toBuffer()
 return {ink,orange(u,v){
  const i=offset(u,v)
  return data[i]>data[i+2]+35&&data[i]>data[i+1]*1.18
 }}
}

function separate(g,add,choose){
 const bins=new Map()
 for(const {indices,box} of components(g)){
  const c=box.getCenter(new Vector3()),s=box.getSize(new Vector3())
  const key=choose(c,s,indices)
  if(!key)continue
  if(!bins.has(key))bins.set(key,[])
  const bin=bins.get(key)
  for(const i of indices)bin.push(i)
 }
 for(const [key,indices] of bins)add(...key.split(' '),g.clone().setIndex(indices))
 return true
}
const corner=p=>(p.z<0?'0':'1')+(p.x<0?'L':'R')

export function stoMaterial(id,name){
 if(id===11)return [name.startsWith('RUOTE')?'Rubber':'Rim','Wheel']
 if(id===9&&name.startsWith('BLOOM_vetro_car_mat'))return ['Lens','Body']
 const cabin=/^(Alcantara|Lambo_car_|cuciture|interni_|Plastica_)/.test(name)
 return [['Suede','Graphite','Carbon','Paint','Black','Arancio','Titanium','White','Black','Glass','Satin'][id],cabin?'Cockpit':'Body']
}
export function splitSto(name,g,add,id,atlas){
 if(name.startsWith('BF_BRAKING'))return separate(g,add,(p,s)=>
  (s.y>.34?'Wheel'+corner(p)+' Rotor':'Brake'+corner(p)+' Caliper'))
 if(id===7)return separate(g,add,p=>p.z>0?'Body Red':'Body White')
 if(id===3){
  if(name.startsWith('PORTA_SX')){
   const decal=g.clone(),p=decal.attributes.position
   for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)+Math.sign(p.getX(i))*.0012)
   add('Body','StripeSTO',decal)
  }
  const uv=g.attributes.uv
  return separate(g,add,(p,s,indices)=>{
   if(p.y>.99&&p.z>.99&&Math.abs(p.x)<.15)return 'Cover Carbon'
   let orange=0
   for(const i of indices)if(atlas.orange(uv.getX(i),uv.getY(i)))orange++
   return orange>indices.length*.5?'Body Arancio':'Body Paint'
  })
 }
 // Isolate the roof scoop, dorsal fin and the inner lid separately from
 // the fixed rear wing, so inspection does not remove the entire rear deck.
 if(name.startsWith('LW_CARBONIO_INTERNO'))return separate(g,add,(p,s)=>s.z>.8?'Cover Carbon':'Body Carbon')
 if(name.startsWith('Carrozzeria_interna_nera'))return separate(g,add,(p,s)=>{
  if(p.z>.7&&p.z<1.8&&p.y>.82&&Math.abs(p.x)<.42)return 'Cover Black'
  if(p.z>2&&p.y>.5&&p.y<.65&&s.x<.25)return 'Body Titanium'
  return 'Body Black'
 })
 if(name.startsWith('dettagli_interni'))return separate(g,add,(p,s)=>{
  if(p.z>2&&s.x>1)return 'Body Void'
  if(p.z>2&&p.y<.5)return 'Body Black'
  return 'Body Titanium'
 })
 return false
}

export function sianMaterial(id){
 const finish=['Badge','Black','Paint','Red','Black','Titanium','Carbon','Aluminium','Glass','White',
 'Black','Graphite','Glass','Satin','Void','Void','Satin','Void','Void','White','Suede','Oxblood',
 'Black','Amber','Red','Wordmark','Titanium','Aluminium','Black','Caliper','TailLens','Titanium',
 'Lens','Amber','Red','Rim'][id]
 return [finish,[4,10,13,16,20,21].includes(id)?'Cockpit':'Body']
}
export function splitSian(name,g,add,id){
 if(id===12)return separate(g,add,p=>p.z< -1.6||p.z>1?'Body Lens':'Body Glass')
 if(id===29||id===5)return separate(g,add,p=>Math.abs(p.x)>.7&&Math.abs(p.z)>1?
  'Brake'+corner(p)+(id===5?' Titanium':' Caliper'):'Cockpit Oxblood')
 if(id===35){
  // Each tyre is welded to the wheel. Split on the bead radius, then
  // isolate the discs behind the spokes without moving the calipers.
  const p=g.attributes.position,ids=g.index.array,bins={}
  const mid=new Vector3(),v=new Vector3()
  for(let i=0;i<ids.length;i+=3){
   mid.set(0,0,0)
   for(let j=i;j<i+3;j++)mid.add(v.fromBufferAttribute(p,ids[j]))
   mid.multiplyScalar(1/3)
   const rear=mid.z>0
   const r=Math.hypot(mid.y-(rear?.355:.337),mid.z-(rear?1.444:-1.249))
   const finish=r>(rear?.286:.281)?'Rubber':r<.218&&Math.abs(mid.x)<.892?'Rotor':'Rim'
   const key='Wheel'+corner(mid)+' '+finish
   ;(bins[key]??=[]).push(ids[i],ids[i+1],ids[i+2])
  }
  for(const [key,indices] of Object.entries(bins))add(...key.split(' '),g.clone().setIndex(indices))
  return true
 }
 return false
}
