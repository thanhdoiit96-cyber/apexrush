import * as T from 'three'

// Layered sprays for broadleaf canopies and distant stands of highland pine.
// Camera-independent planes preserve depth as the car drives past.
function foliage(pine,rnd,coastal=false){
 const c=document.createElement('canvas')
 c.width=512;c.height=512
 const ctx=c.getContext('2d')
 ctx.lineCap='round'
 function twig(x,y,x1,y1,width,value){
  ctx.strokeStyle='rgb('+value+','+value+','+value*.91+')'
  ctx.lineWidth=width
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x1,y1);ctx.stroke()
 }
 if(coastal){
  // Rounded evergreen crowns. Secondary branch fans break up the rim
  // of the canopy while leaving a gapped, dark understory.
  twig(256,510,248,121,13,78)
  for(let i=0;i<47;i++){
   const a=i*2.4,r=Math.sqrt(rnd())
   const x=247+176*r*Math.cos(a),y=193+123*r*Math.sin(a)+rnd()*58
   const size=29+37*rnd(),sun=115+78*rnd()+28*(1-y/370)
   twig(256,365,x,y,2+rnd()*5,68)
   for(let j=0;j<18;j++){
    const dir=j*2.4,b=size*Math.sqrt(rnd()),u=x+b*Math.cos(dir),v=y+b*Math.sin(dir)*.72
    twig(x,y,u,v,1.6,85)
    for(let k=0;k<11;k++){
     const l=Math.min(255,Math.floor(sun+(y-v)*1.65+rnd()*71-42))
     ctx.fillStyle='rgb('+l+','+l+','+l*.84+')'
     ctx.beginPath()
     ctx.ellipse(u+(rnd()-.5)*27,v+(rnd()-.5)*23,1.7+rnd()*3,2+rnd()*6,dir+k,0,2*Math.PI)
     ctx.fill()
    }
   }
  }
 }else if(pine){
  twig(256,508,256,11,9,65)
  for(let i=0;i<108;i++){
   const y=20+i*3.8,w=(i%2?1:-1)*(12+200*(.32+.68*rnd())*(y/430)**.76)
   const slope=(rnd()-.26)*.31
   twig(256,y,256+w,y+Math.abs(w)*slope,4,87)
   for(let j=0;j<36;j++){
    const t=rnd(),x=256+w*t,h=y+Math.abs(w)*slope*t
    const extent=4+(1-t)*y*.075
    twig(x,h,x+w*.085,h+(rnd()-.54)*extent*2,2+rnd()*5,100+t*70+rnd()*80)
   }
  }
 }else{
  for(let arm=0;arm<27;arm++){
   const a=arm*2.4,dx=Math.cos(a)*(71+116*rnd()),dy=Math.sin(a)*(71+113*rnd())
   twig(254,326,256+dx,237+dy,4,93)
   for(let i=0;i<75;i++){
    const t=.15+.87*rnd(),x=256+dx*t+(rnd()-.5)*100,y=284+(dy-47)*t+(rnd()-.5)*90
    const v=99+t*91+rnd()*57
    ctx.fillStyle='rgb('+v+','+v+','+v*.85+')'
    ctx.beginPath();ctx.ellipse(x,y,3+6*rnd(),7+13*rnd(),rnd()*Math.PI,0,2*Math.PI);ctx.fill()
   }
  }
 }
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,vertexColors:true,
  alphaTest:.33,roughness:.91,envMapIntensity:.62})
 const pos=[],index=[],uv=[],colors=[]
 for(let i=0;i<(pine?3:38);i++){
  const a=i*(pine?Math.PI/3:2.4),r=pine?0:.24*Math.sqrt(rnd()),y=pine?.5:.57+.31*rnd()
  const w=coastal?.3+.034*i:pine?.207:.15+.09*rnd(),h=coastal?.49-.037*i:pine?.5:.16+.095*rnd()
  const x=Math.cos(a)*r,z=Math.sin(a)*r,skew=coastal?.075*(i-1):pine?0:rnd()-.43
  const k=pos.length/3
  for(const s of [-1,1])for(const t of [-1,1]){
   const p=r+t*h*skew
   pos.push(x-Math.sin(a)*s*w+Math.cos(a)*(p-r),y+t*h,z+Math.cos(a)*s*w+Math.sin(a)*(p-r))
   uv.push((s+1)*.5,(t+1)*.5)
   const value=(pine?1.04:y*1.65+.15)*(t<0?.64:1.25)
   colors.push(value,value,value)
  }
  index.push(k,k+1,k+2,k+1,k+3,k+2)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setIndex(index);geometry.computeVertexNormals()
 return {geometry,material}
}

export function woodland(id){
 let seed=904+id
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const bark=new T.CylinderGeometry(.19,.55,1,10,7)
 const pos=bark.attributes.position
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
  const r=1+.32*(.5-y)**4+.05*Math.sin(20*y+7*x)
  pos.setXYZ(i,x*r+.12*Math.sin(y*5),y,z*r)
 }
 bark.computeVertexNormals()
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=512
 const g=canvas.getContext('2d')
 g.fillStyle='#c6bba9';g.fillRect(0,0,256,512)
 for(let i=0;i<3900;i++){
  const x=random()*256,y=random()*512
  g.fillStyle=random()<.6?'#4c302447':'#fff7d838'
  g.fillRect(x,y,random()*4,4+random()*68)
 }
 for(let i=0;i<22;i++){
  const y=i*23
  g.fillStyle='#4933235c';g.fillRect(0,y,256,3)
  g.fillStyle='#fffbd840';g.fillRect(0,y+3,256,1)
 }
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const material=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.051,roughness:.94})
 return {bark,material,leaves:foliage(false,random),stand:[6,7,8,9,10].includes(id)?foliage(true,random,id===10):null}
}
