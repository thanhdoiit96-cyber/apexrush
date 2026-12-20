// Author the two optical fields at race load, without reading pixels back.
// RG is local ray deflection. B is the signed light/dark lip of a fracture.
// Neutral grey means intact glass, including when filtered through mipmaps.
export const impactU=.23
export function fracture(seed){
 const size=1280
 const sheet=document.createElement('canvas')
 sheet.width=sheet.height=size
 const ctx=sheet.getContext('2d')
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const signed=()=>rand()*2-1
 const point=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r]
 const offset=([x,y],a,r)=>[x+Math.cos(a)*r,y+Math.sin(a)*r]
 const lerp=([x,y],[u,v],t)=>[x+(u-x)*t,y+(v-y)*t]
 const color=(x,y,b)=>'rgb('+Math.round(128+x)+','+Math.round(128+y)+','+Math.round(128+b)+')'
 ctx.fillStyle=color(0,0,0)
 ctx.fillRect(0,0,size,size)
 ctx.translate(size*impactU,size*.5)
 ctx.lineJoin='round'
 ctx.lineCap='round'
 function facet(points,strength){
  ctx.beginPath()
  for(const v of points)ctx.lineTo(...v)
  ctx.closePath()
  ctx.fillStyle=color(signed()*strength,signed()*strength,(rand()-.33)*strength*.56)
  ctx.fill()
 }
 // Recursively cleave the line. Large turns carry more displacement
 // than the very fine splinters branching off the crack.
 function cleave(path,a,b,rough){
  const dx=b[0]-a[0],dy=b[1]-a[1]
  if(dx*dx+dy*dy<38){path.lineTo(...b);return}
  const mid=lerp(a,b,.32+rand()*.36),k=rough*signed()
  mid[0]-=dy*k;mid[1]+=dx*k
  cleave(path,a,mid,rough*.83)
  cleave(path,mid,b,rough*.83)
 }
 function seam(a,b,width){
  const path=new Path2D()
  path.moveTo(...a)
  cleave(path,a,b,.055+rand()*.082)
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0])+Math.PI*.5
  const [nx,ny]=point(angle,1)
  ctx.save()
  ctx.lineWidth=width*1.95
  ctx.strokeStyle=color(-nx*84,-ny*84,-76-rand()*50)
  ctx.stroke(path)
  ctx.translate(nx*width*.85,ny*width*.85)
  ctx.lineWidth=width*(.56+rand()*.72)
  ctx.strokeStyle=color(nx*108,ny*108,52+rand()*75)
  ctx.stroke(path)
  ctx.restore()
 }
 const count=16+Math.floor(5*rand())
 const phases=[10,24,41,67,105,158,227,326,478,671,914]
 const rays=Array.from({length:count},(_,i)=>{
  let angle=(i+.38*signed())*Math.PI*2/count
  const extent=i%4===0?10:4+Math.floor(rand()*7)
  const ray=[]
  for(let j=0;j<=extent;j++){
   angle+=signed()*(j<6?.067:.11)
   ray.push(point(angle,phases[j]*(1+.165*signed())))
  }
  return ray
 })
 const lines=[]
 // Fragmented annular cracks meet the long radial fractures. Leave
 // irregular gaps in outer rings instead of drawing a uniform spiderweb.
 rays.forEach((ray,i)=>{
  const other=rays[(i+1)%count]
  for(let j=0;j<ray.length;j++){
   const a=ray[j],start=j?ray[j-1]:[0,0]
   const width=(.68+rand()*.66)*(2.85-.197*j)
   lines.push([start,a,width])
   const b=other[j]
   if(b&&rand()<[1,1,.93,.84,.68,.49,.26,.14,.06][j]){
    const split=lerp(a,b,.26+rand()*.48)
    const dip=1+signed()*.114
    split[0]*=dip;split[1]*=dip
    const foot=j?other[j-1]:[0,0]
    const strength=122/(1+.14*j*j)
    facet([start,a,split,b,foot],strength)
    if(rand()<.55)facet([start,split,foot],strength*.82)
    lines.push([a,split,width*.73],[split,b,width*.55])
    if(j<4&&rand()<.61)lines.push([start,split,width*.49])
   }
   if(j<2)continue
   const dir=Math.atan2(a[1]-start[1],a[0]-start[0])
   const forks=rand()<.42?2:1
   for(let k=0;k<forks;k++){
    if(rand()<.15)continue
    const turn=dir+(rand()<.5?1:-1)*(.22+rand()*.76)
    const tip=offset(a,turn,(.09+rand()*.48)*phases[j])
    const elbow=lerp(a,tip,.44)
    lines.push([a,elbow,width*.54],[elbow,tip,width*.32])
    if(rand()<.64)lines.push([elbow,offset(elbow,turn+.58*signed(),phases[j]*.18),width*.27])
   }
  }
 })
 for(const line of lines)seam(...line)
 // Fine secondary crescents cut through the crushed zone (bull's-eye
 // fracture). Their centres drift slightly in the direction of the blow.
 for(let j=0;j<5;j++){
  let angle=rand()*Math.PI*2
  const radius=7+j*7.6,ellipticity=.64+.28*rand()
  const start=angle
  let last
  while(angle<start+Math.PI*2){
   const p=point(angle,radius*(1+.086*signed()))
   p[0]+=radius*.17;p[1]*=ellipticity
   if(last&&rand()<.94-j*.093){
    seam(last,p,1.2+rand()*1.7)
    const sliver=offset(p,angle+.58,2+rand()*6)
    facet([last,p,sliver],108)
   }
   last=p
   angle+=.09+rand()*.31
  }
 }
 // Crushed laminate at the strike, with slivers thinning out into dust.
 for(let i=0;i<630;i++){
  const a=rand()*Math.PI*2,r=rand()**2*112
  const p=point(a,r),l=(1+rand()**2*14)/(1+r*.026)
  const b=a+signed()*.91
  facet([p,offset(p,b,l),offset(p,b+1.4,l*(.16+rand()*.53))],122)
  if(i%4===0)seam(p,offset(p,b,l),.6+rand())
 }
 return sheet
}
