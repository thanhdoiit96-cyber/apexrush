import * as T from 'three'

// Project graphics onto the exact source triangles. This avoids stretching
// the number panels across the canopy and keeps them attached during dents.
const layouts={
 endurance:{side:[.484,.314,.19],stripe:[.715,.116]},
 hypercar:{side:[.635,.285,.005],stripe:[.574,.115]},
 rally:{side:[.957,.408,.014],stripe:[.282,.235]},
 wedge:{side:[.555,.321,.056],stripe:[.082,.117]},
 streamliner:{side:[.722,.229,.135],stripe:[.107,.115]}
}
const PI=Math.PI
function canvasMap(width,height,draw){
 const c=document.createElement('canvas')
 c.width=width;c.height=height
 draw(c.getContext('2d'))
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace
 t.anisotropy=8
 return t
}
function markings(spec){
 const [number,accent,ink,series]=spec.team
 const {stripe:[offset,width]}=layouts[spec.key]
 // Leave gutters in the atlas so the paint stays clear near panel seams.
 return canvasMap(1024,1024,c=>{
  c.scale(.5,1)
  c.save()
  c.translate(0,191)
  function rect(color,x,y,w,h){
   c.fillStyle=color;c.fillRect(x,y,w,h)
  }
  function label(color,size,text,x,y){
   c.font='italic 900 '+size+'px "Barlow Condensed",Arial,sans-serif'
   c.textAlign='center';c.fillStyle=color;c.fillText(text,x,y)
  }
  for(const sign of [-1,1]){
   c.save()
   c.beginPath();c.rect(0,0,2048,300);c.clip()
   c.translate(1024,150);c.scale(sign,1)
   c.transform(1,0,.66,1,0,0)
   rect(ink,-815,-131,564,223)
   rect(accent,-833,-145,51,263)
   rect(accent,-766,-145,11,263)
   rect(accent,-741,106,160,12)
   rect(accent,-327,-145,138,263)
   rect(ink,-202,-145,24,263)
   rect(ink,-161,-145,9,263)
   c.restore()
   label('#fff',39,'APEX',1024-sign*498,136)
   label(accent,46,'RUSH',1024-sign*498,178)
  }
  rect(ink,847,6,354,288)
  rect('#f3f3ee',856,15,336,221)
  label(ink,220,number,1018,207)
  label('#ffffff',40,series,1024,280)
  c.restore()
  c.translate(0,350)
  c.translate(0,520);c.scale(1,267/390);c.translate(0,-520)
  // Longitudinal stripes in metres across a 2.4 m projection.
  const x=1024-offset*2048/2.4,w=width*2048/2.4
  rect(ink,x-w*.73,315,w*1.46,410)
  rect(accent,x-w*.59,315,w*.95,410)
  rect(accent,x+w*.86,315,w*.2,410)
  if(spec.key==='endurance'||spec.key==='hypercar'){
   rect(ink,2048-x-w*.32,315,w*.64,410)
   rect(accent,2048-x-w*.18,315,w*.36,410)
  }
  if(spec.key==='wedge')c.clearRect(0,520-390*.99/spec.length,2048,390*1.88/spec.length)
  if(spec.key==='rally')c.clearRect(0,520-390*1.26/spec.length,2048,390*1.78/spec.length)
 })
}
function decals(body,spec,low){
 const src=body.getObjectByName('Coachwork').geometry
 const {position:p,normal:n}=src.attributes
 const {side:[y,h,z],stripe:[stripeX]}=layouts[spec.key]
 const pos=[],norm=[],uv=[],ids=[],seen=new Map()
 const ix=src.index.array,W=spec.width*.5
 const a=new T.Vector3(),b=a.clone(),c=a.clone()
 for(let i=0;i<ix.length;i+=3){
  a.fromBufferAttribute(p,ix[i]);b.fromBufferAttribute(p,ix[i+1]);c.fromBufferAttribute(p,ix[i+2])
  const X=(a.x+b.x+c.x)/3,Y=(a.y+b.y+c.y)/3,Z=(a.z+b.z+c.z)/3
  const f=b.sub(a).cross(c.sub(a)).normalize()
  let plane
  if(Math.abs(f.x)>.61&&Math.abs(X)>W*.5&&Math.abs(Y-y)<h*.86&&Math.abs(Z-z)<h*3.3)plane=X>0?1:-1
  else if(Math.abs(f.y)>.57&&Y>spec.roof*.33&&Math.abs(Math.abs(X)-stripeX)<.39)plane=2
  else continue
  for(let j=i;j<i+3;j++){
   const v=ix[j],key=v*5+plane
   if(!seen.has(key)){
    seen.set(key,pos.length/3)
    const x=p.getX(v),py=p.getY(v),pz=p.getZ(v)
    pos.push(x,py,pz)
    norm.push(n.getX(v),n.getY(v),n.getZ(v))
    if(plane===2)uv.push(.5+x/2.4,1-(870+267*pz/spec.length)/1024)
    else uv.push(.5-plane*(pz-z)/(h*6),1-(341-298*T.MathUtils.clamp((py-y)/h,-1,1))/1024)
   }
   ids.push(seen.get(key))
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(ids)
 const m=new T.MeshStandardMaterial({name:'Race graphics',map:markings(spec),metalness:.28,roughness:.29,
  side:T.DoubleSide,alphaTest:.47,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
 const layer=new T.Mesh(g,m)
 layer.name=m.name;layer.receiveShadow=!low
 body.add(layer)
}

function turbine(spec){
 return canvasMap(512,512,c=>{
  c.translate(256,256)
  const disk=(r,color,x=0,y=0)=>{
   c.beginPath();c.arc(x,y,r,0,2*PI);c.fillStyle=color;c.fill()
  }
  disk(369,'#bbb');disk(246,'#383838');disk(240,'#fff');disk(234,'#131313')
  const count=spec.key==='wedge'?15:24
  for(let j=0;j<count;j++){
   c.rotate(2*PI/count)
   const grad=c.createLinearGradient(0,-225,0,-92)
   grad.addColorStop(0,'#ddd');grad.addColorStop(.2,'#969696');grad.addColorStop(1,'#fff')
   c.beginPath();c.arc(0,0,227,-PI/2,-PI/2+4.1/count)
   c.lineTo(-12,-117);c.lineTo(-36,-110);c.fillStyle=grad;c.fill()
   disk(3,'#fff',0,-238)
  }
  disk(126,'#fff');disk(121,'#8f8f8f');disk(116,'#ededed');disk(70,'#1a1a1a')
  for(let j=0;j<5;j++){
   c.rotate(2*PI/5)
   disk(13,'#303030',0,-93);disk(7,'#eee',0,-93)
  }
  disk(50,'#ccc');disk(40,'#333')
 })
}

export function finishPlate(badge,accent){
  if(typeof document==='undefined')return
  badge.material.roughness=.31
  badge.material.map=canvasMap(512,128,c=>{
   c.fillStyle='#0b1019';c.fillRect(0,0,512,128)
   c.fillStyle=accent;c.fillRect(6,6,10,116);c.fillRect(496,6,10,116)
   c.font='italic 900 86px "Barlow Condensed",Arial,sans-serif'
   c.fillStyle='#f8f9f7';c.textAlign='center';c.fillText('APEX RUSH',256,92,436)
  })
}

export function finishConcept(body,spec,wheels,options,low,glass,rim){
 // These concept shells have no cabin geometry behind the smoked glass.
 glass.opacity=low?1:.946
 glass.color.setHex(0x091422)
 glass.metalness=.31
 if(typeof document==='undefined')return
 const badge=body.getObjectByName('Badge')
 if(badge)finishPlate(badge,spec.team[1])
 if(options.livery)decals(body,spec,low)
 if(spec.key==='rally'||low)return
 const map=turbine(spec)
 rim.map=rim.bumpMap=map
 rim.bumpScale=.0018
 for(const wheel of wheels){
  const radius=spec.tires[wheel.frontWheel?0:1][2]
  for(const mesh of wheel.spin.children)if(mesh.material===rim){
   const {position:p,uv}=mesh.geometry.attributes
   for(let i=0;i<p.count;i++)uv.setXY(i,.5+wheel.side*p.getZ(i)/(2*radius),.5+p.getY(i)/(2*radius))
  }
 }
}
