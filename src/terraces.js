import * as T from 'three/webgpu'

// Each band has a steep earthen riser and an almost level planting bed.
// Cut the source triangles along actual elevation contours so every step
// has a silhouette, including on the low geometry preset.
const rise=.18
const clamp=x=>Math.max(0,Math.min(1,x))
const green=[0x7fa13c,0xa0b748,0x83a846,0x648637,0x92b052,0x9cba55,0x656c2a]
const harvest=[0xe8b239,0xd89a22,0xf7cc51,0xeab347,0xbd8a24,0xf3cb5b,0xa99f3c]
export function riceTerraces(id,heights,col,fields,x0,z0,nx,cell){
 const step=id===8?2.81:3.04
 const beds=(id===8?green:harvest).map(c=>new T.Color(c))
 function surface(y,weight){
  const t=y/step-Math.floor(y/step)
  return y+weight*(Math.min(1,t/rise)-t-.38)*step
 }
 function vertex(i){
  return [x0+i%nx*cell,heights[i],z0+Math.floor(i/nx)*cell,fields[i],col[i*3],col[i*3+1],col[i*3+2]]
 }
 // Sutherland–Hodgman half-space clip along the terrain's y axis.
 function split(poly,level){
  const below=[],above=[]
  let a=poly[poly.length-1]
  for(const b of poly){
   if((a[1]<level)!==(b[1]<level)){
    const u=(level-a[1])/(b[1]-a[1])
    const v=[a[0]+(b[0]-a[0])*u,level,a[2]+(b[2]-a[2])*u,a[3]+(b[3]-a[3])*u,
      a[4]+(b[4]-a[4])*u,a[5]+(b[5]-a[5])*u,a[6]+(b[6]-a[6])*u]
    below.push(v);above.push(v)
   }
   if(b[1]<level)below.push(b)
   else above.push(b)
   a=b
  }
  return [below,above]
 }
 function tile(pos,rgb,idx,norm,stalks,fieldUV){
  function face(poly,n,bank){
   if(poly.length<3)return
   const offset=pos.length/3
   const bed=beds[((n%beds.length)+beds.length)%beds.length]
   for(const [x,y,z,strength,r,g,b] of poly){
    const actual=surface(y,strength)
    const w=1-strength
    // Sign separates risers from beds. Interpolating local elevation in
    // the shader avoids a diagonal colour ramp on long clipped triangles.
    const crest=clamp((y/step-n-(bank?0:rise))/(bank?rise:1-rise))
    fieldUV?.push(crest,bank?-strength:strength)
    const rows=.93+.082*Math.sin(x*.17+z*.27)+.059*Math.sin(z*.62+x*.15)
    const grain=rows*strength
    pos.push(x,actual,z)
    rgb.push(r*w+bed.r*grain,g*w+bed.g*grain,b*w+bed.b*grain)
   }
   // Duplicate the contour vertices between adjacent beds for a sharp
   // normal discontinuity at the riser. Use no additional draw calls.
   const j=offset*3
   let vx=0,vy=0,vz=0
   for(let k=1;k<poly.length-1;k++){
    idx.push(offset,offset+k,offset+k+1)
    const a=j+k*3
    const ax=pos[a]-pos[j],ay=pos[a+1]-pos[j+1],az=pos[a+2]-pos[j+2]
    const bx=pos[a+3]-pos[j],by=pos[a+4]-pos[j+1],bz=pos[a+5]-pos[j+2]
    vx+=ay*bz-az*by;vy+=az*bx-ax*bz;vz+=ax*by-ay*bx
   }
   if(vy<0){vx=-vx;vy=-vy;vz=-vz}
   const l=Math.sqrt(vx*vx+vy*vy+vz*vz)||1
   for(let i=0;i<poly.length;i++)norm.push(vx/l,vy/l,vz/l)
  }
  return (a,b,c,ia,ib,ic)=>{
   if(!(fields[a]||fields[b]||fields[c])){idx.push(ia,ib,ic);return}
   let poly=[vertex(a),vertex(b),vertex(c)]
   const min=Math.min(heights[a],heights[b],heights[c]),max=Math.max(heights[a],heights[b],heights[c])
   for(let n=Math.floor(min/step);n<=Math.floor(max/step);n++){
    const sill=(n+rise)*step,next=(n+1)*step
    if(sill>min){
     if(sill>=max){face(poly,n,true);return}
     const pair=split(poly,sill)
     if(stalks){
      const ends=pair[0].filter(v=>v[1]===sill)
      if(ends.length===2&&Math.min(ends[0][3],ends[1][3])>.72){
       const [a,b]=ends
       stalks.add(a[0],surface(sill,a[3]),a[2],b[0],surface(sill,b[3]),b[2])
      }
     }
     face(pair[0],n,true)
     poly=pair[1]
    }
    if(next>=max){face(poly,n,false);return}
    const pair=split(poly,next)
    face(pair[0],n,false)
    poly=pair[1]
   }
  }
 }
 return {surface,tile}
}

// The cut edge of each planting bed carries a row of grain. Paint a single
// seamless metre-scale strip, with bowed seed heads and darker basal leaves.
export function riceHeads(id=9){
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=128
 const g=canvas.getContext('2d')
 let seed=317
 const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const gradient=g.createLinearGradient(0,0,0,128)
 gradient.addColorStop(0,id===8?'#d0df70':'#ffe79b')
 gradient.addColorStop(.37,id===8?'#95b245':'#d8a528')
 gradient.addColorStop(1,id===8?'#3c5c21':'#77711d')
 g.strokeStyle=gradient
 for(let i=0;i<440;i++){
  const u=rand()*512,top=13+66*rand(),lean=rand()*39-17,hue=rand()
  for(const x of [u-512,u,u+512]){
   g.lineWidth=1+2*hue
   g.beginPath();g.moveTo(x,130);g.quadraticCurveTo(x+lean*.19,top+3,x+lean,top);g.stroke()
   if(i%3)continue
   g.fillStyle=id===8?hue>.55?'#cddd66':'#93ae36':hue>.55?'#ffdf76':'#d7aa32'
   for(let j=0;j<8;j++){
    g.beginPath();g.ellipse(x+lean+j*1.69,top+j*j*.29,1.9,3.1,-.61,0,Math.PI*2);g.fill()
   }
  }
 }
 const map=new T.CanvasTexture(canvas)
 map.wrapS=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const material=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.84,alphaTest:.34})
 return ()=>{
  const positions=[],uv=[],indices=[]
  return {
   add(x,y,z,u,v,w){
    const k=positions.length/3,l=Math.hypot(x-u,z-w)
    if(l<.06)return
    const height=(x,z)=>.78+.107*Math.cos(.78*x+1.17*z)+.084*Math.sin(x*.45-z*.39)
    const a=height(x,z),b=height(u,w)
    // Upper tips bend leeward. Endpoints are world anchored across tile edges.
    positions.push(x,y-.19,z,u,v-.19,w,x+a*.16,y+a,z+a*.09,u+b*.16,v+b,w+b*.09)
    uv.push(0,0,l*.23,0,0,1,l*.23,1)
    indices.push(k,k+1,k+2,k+1,k+3,k+2)
   },
   mesh(){
    if(!indices.length)return null
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geo.setIndex(indices);geo.computeVertexNormals()
    const mesh=new T.Mesh(geo,material)
    mesh.receiveShadow=true
    return mesh
   }
  }
 }
}
