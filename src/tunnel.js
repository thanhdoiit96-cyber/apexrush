import * as T from 'three'

// A continuous inner lining follows both the horizontal and vertical alignment.
// UVs are in road metres so that expansion joints never drift apart through bends.
export function lineTunnels(group,track,tunnels){
 if(!tunnels.length)return
 const japan=track.id===0,ice=track.id===2
 const c=document.createElement('canvas');c.width=1024;c.height=512
 const g=c.getContext('2d')
 const col=japan?'#698fa1':ice?'#8bc2d1':'#c09860'
 const fill=g.createLinearGradient(0,0,0,512)
 fill.addColorStop(0,'#121922');fill.addColorStop(.16,'#4d5e67');fill.addColorStop(.29,col)
 fill.addColorStop(.65,'#62777c');fill.addColorStop(1,'#111a22')
 g.fillStyle=fill;g.fillRect(0,0,1024,512)
 let seed=176
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(let x=0;x<1024;x+=64)for(let y=0;y<512;y+=32){
  g.fillStyle='rgba(4,12,24,'+rnd()*.21+')';g.fillRect(x,y,64,32)
  g.fillStyle='#151b22bc';g.fillRect(x,y,64,1.6);g.fillRect(x,y,1.75,32)
  g.fillStyle='#c8e9ee44';g.fillRect(x,y+2,64,1)
 }
 for(const x of [0,256,512,768,1024]){
  const spill=g.createRadialGradient(x,116,4,x,116,181)
  spill.addColorStop(0,'#ffffffbd');spill.addColorStop(.52,'#b1d4e633');spill.addColorStop(1,'#90b1c100')
  g.fillStyle=spill;g.fillRect(0,0,1024,512)
 }
 for(let i=0;i<14000;i++){
  g.fillStyle='#1317211c';g.fillRect(rnd()*1024,rnd()*512,.5+rnd()*2,1+rnd()**9*47)
 }
 for(const y of [57,68,337,405,433]){
  g.fillStyle='#0b1419';g.fillRect(0,y,1024,8)
  g.fillStyle='#71859a';g.fillRect(0,y,1024,2)
 }
 g.fillStyle='#192633';g.fillRect(0,0,7,512)
 g.fillStyle='#26313b';g.fillRect(0,350,1024,48)
 g.fillStyle=japan?'#20ebff':'#ffe1ad';g.fillRect(0,355,1024,7)
 for(let j=0;j<8;j++){
  const x=j*128
  g.fillStyle='#111d25';g.fillRect(x,0,8,70)
  g.fillStyle='#738a92';g.fillRect(x,3,3,67)
  g.fillStyle='#fdab42';g.fillRect(x,376,42,15)
 }
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;tex.anisotropy=8
 const tiles=new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,emissiveIntensity:.145,bumpMap:tex,bumpScale:.009,roughness:.39,metalness:.19,side:T.DoubleSide})
 const roof=new T.MeshStandardMaterial({color:0x434c54,roughness:.54,metalness:.57,side:T.DoubleSide})
 const light=new T.MeshBasicMaterial({color:new T.Color(japan?.17:2.1,1.65,japan?2.7:.4),side:T.DoubleSide})
 const rows=new Map(),w=track.width/2+.78
 function strip(a,b,x,y,X,Y,material,u,v,t=0,T=1){
  if(!rows.has(material))rows.set(material,{p:[],i:[],uv:[]})
  const r=rows.get(material),i=r.p.length/3
  for(const f of [a,b])for(const [dx,h] of [[x,y],[X,Y]]){
   r.p.push(f.pos.x+f.right.x*dx,f.pos.y+h,f.pos.z+f.right.z*dx)
  }
  r.uv.push(u,t,u,T,v,t,v,T);r.i.push(i,i+1,i+2,i+2,i+1,i+3)
 }
 for(const [start,end] of tunnels){
  for(let d=start;d<end;d+=1.42){
   const next=Math.min(d+1.42,end),a=track.sample(d),b=track.sample(next)
   const u=(d-start)/15.2,v=(next-start)/15.2
   strip(a,b,-w+2.3,7.58,w-2.3,7.58,roof,u,v)
   for(const s of [-1,1]){
    const x=w*s
    strip(a,b,x,-.1,x,5.39,tiles,u,v,0,.83)
    strip(a,b,x,5.39,s*(w-2.3),7.58,tiles,u,v,.83,1)
    strip(a,b,x-s*.022,1.67,x-s*.022,1.72,light,u,v)
    for(let j=0;j<3;j++){
     const p=s*(1.13+j*.31)
     strip(a,b,p-.085,7.52,p+.085,7.52,tiles,u,v,.09,.139)
     strip(a,b,p+.085,7.52,p+.085,7.59,roof,u,v)
    }
   }
  }
 }
 for(const [material,r] of rows){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(r.p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(r.uv,2))
  geo.setIndex(r.i);geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,material)
  mesh.layers.enable(2)
  mesh.receiveShadow=true;group.add(mesh)
 }
}
