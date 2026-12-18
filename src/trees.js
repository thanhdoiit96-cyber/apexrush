import * as T from 'three'

const {sin,cos,pow,PI,max,min}=Math
const mix=(a,b,t)=>a+(b-a)*t
function random(seed){
  return ()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
}

// Draw the outlines and veins once at biome load, then share the texture
// between every roadside instance. RGB modulates the per-tree colour.
function canopy(width,height,draw){
  const canvas=document.createElement('canvas')
  canvas.width=width;canvas.height=height
  const ctx=canvas.getContext('2d')
  ctx.lineCap='round';ctx.lineJoin='round'
  draw(ctx)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const material=new T.MeshStandardMaterial({
    map,side:T.DoubleSide,vertexColors:true,alphaTest:.38,roughness:.88,
    metalness:0,envMapIntensity:.42
  })
  return material
}

function foliage(name){
  const positions=[],uv=[],colors=[],index=[]
  function vertex(x,y,z,u,v,brightness){
    positions.push(x,y,z);uv.push(u,1-v)
    colors.push(brightness,brightness,brightness)
    return positions.length/3-1
  }
  function face(a,b,c,d){index.push(a,b,c,a,c,d)}
  function finish(){
    const g=new T.BufferGeometry()
    g.name=name
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    g.setIndex(index)
    g.computeVertexNormals()
    g.computeBoundingBox()
    return g
  }
  return {vertex,face,finish}
}

function stroke(ctx,x,y,X,Y,w,c){
  ctx.beginPath()
  ctx.moveTo(x,y);ctx.lineTo(X,Y)
  ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()
}

function firTexture(ctx){
  const rng=random(753)
  const shade=v=>'rgb('+v+','+min(255,v+6)+','+(v-11)+')'
  for(let tile=0;tile<4;tile++){
    ctx.save()
    ctx.translate(tile%2*512,Math.floor(tile/2)*384)
    ctx.beginPath();ctx.rect(2,2,508,380);ctx.clip()
    // Whorls of smaller twigs overlap along a slightly crooked branch.
    function spray(x,y,X,Y,b){
      const dx=X-x,dy=Y-y,hyp=Math.hypot(dx,dy)
      const ax=dx/hyp,ay=dy/hyp
      stroke(ctx,x,y,X,Y,5,shade(b-26))
      for(let step=0;step<8;step++){
        const f=(step+rng()*.7)/8, side=step%2?1:-1
        const u=x+dx*f,v=y+dy*f
        const len=6+(8+rng()*15)*(1-f)
        const ex=u+(ax-ay*side*.8)*len,ey=v+(ay+ax*side*.8)*len
        stroke(ctx,u,v,ex,ey,4.5,shade(b-6))
        for(let k=0;k<4;k++){
          const t=k/4, shift=(k%2?1:-1)*(4+rng()*6)
          const sx=mix(u,ex,t),sy=mix(v,ey,t)
          stroke(ctx,sx,sy,sx+ax*11-ay*shift,sy+ay*11+ax*shift,1.5+rng()*1.8,shade(b+8+rng()*25))
        }
      }
    }
    let x=3,y=192
    for(let i=0;i<14;i++){
      const t=(i+.5)/14
      const X=8+452*t,Y=192+sin(t*6+tile*4)*10+sin(t*21)*4
      stroke(ctx,x,y,X,Y,15-10*t,shade(128))
      for(const side of [-1,1]){
        const extent=(.54+rng()*.58)*pow(1-t,.54)
        const dx=22+extent*72,dy=side*(10+extent*141)
        const value=142+56*t+rng()*23
        stroke(ctx,X,Y,X+dx,Y+dy,5,shade(126))
        for(let k=0;k<3;k++){
          const f=(k+rng()*.55)/3
          const a=X+dx*f,b=Y+dy*f
          spray(a,b,a+12+extent*(9+rng()*21),b+side*(5+extent*(k%2===0?31:-18)),value+18*f)
        }
        spray(X,Y,X+dx,Y+dy,value+19)
      }
      x=X;y=Y
    }
    spray(410,192,495,190,223)
    ctx.restore()
  }
}

export function makePine(){
  const rng=random(30952)
  const {vertex,face,finish}=foliage('Fir • weeping boughs')
  // Folded boughs in staggered rings. Older wood hangs down, the young
  // sprays near the leader point upward. Each branch uses eight triangles.
  for(let level=0;level<12;level++){
    const t=level/11, branches=level<6?7:level<10?6:4
    const height=.155+.795*t
    const baseRadius=.205*pow(1-.94*t,.74)*(.94+.06*sin(level*1.5))
    const rotation=level*2.39996+rng()*.8
    for(let j=0;j<branches;j++){
      const angle=rotation+(j+rng()*.36)*2*PI/branches
      const radius=baseRadius*(.74+rng()*.43)
      const rise=(.086*rng()-.11)*(1-t)+.023*t
      const rootY=height+(rng()-.5)*.044
      const tint=(1.16+.54*rng())*(1+t*.35)
      const tile=Math.floor(rng()*4)
      const ax=cos(angle),az=sin(angle)
      const spread=radius*(.46+.27*rng())
      const twist=(rng()-.5)*.48
      const droop=.03+.071*pow(1-t,.7)
      let last
      for(const u of [0,.54,1]){
        const row=[]
        const h=rootY+rise*u+.017*u*u-.026*sin(u*PI)*(1-t)
        const d=radius*u
        for(const side of [-1,0,1]){
          const off=side*spread*(.34+.71*sin(u*2))
          const low=Math.abs(side)*droop*(.53+.45*sin(u*2.6))*(1+.19*side*sin(angle*9))
          const y=h-low+twist*off
          row.push(vertex(d*ax-off*az,y,d*az+off*ax,
            ((tile%2)+u)*.5,(Math.floor(tile/2)+(side+1)*.5)*.5,
            tint*mix(.51,1.27,u)*(side===0?1.06:.91)))
        }
        if(last)for(let k=0;k<2;k++)face(last[k],last[k+1],row[k+1],row[k])
        last=row
      }
    }
  }
  // Upright interior shoots fill the open sight lines under older boughs.
  for(let i=0;i<20;i++){
    const a=i*2.4,t=i/20
    const radius=.127*(1-t)+.033
    const x=cos(a)*radius,z=sin(a)*radius,y=.27+.63*t
    const u=(i%2)*.5
    face(vertex(0,y-.144,0,u,0,.92),vertex(0,y+.045,0,u,.5,.99),
      vertex(x,y-.023,z,u+.5,.5,1.96),vertex(x,y-.169,z,u+.5,0,1.45))
  }
  // The vertical central leader joins the smallest whorl to the silhouette.
  for(let i=0;i<3;i++){
    const x=cos(i*PI/3)*.043,z=sin(i*PI/3)*.043
    face(vertex(-x,.873,-z,0,0,1.2),vertex(x,.873,z,0,.5,1.2),
      vertex(x*.13,1.03,z*.13,.5,.5,2),vertex(-x*.13,1.03,-z*.13,.5,0,2))
  }
  const geometry=finish(), b=geometry.boundingBox
  const width=max(b.max.x-b.min.x,b.max.z-b.min.z)
  geometry.translate(0,-b.min.y,0)
  geometry.scale(.42/width,1/(b.max.y-b.min.y),.42/width)
  // A spray is made of needles facing many directions. Soften the normals
  // toward the outside of the crown to avoid strips of hard specular light.
  const normals=geometry.attributes.normal,positions=geometry.attributes.position
  const n=new T.Vector3(),out=new T.Vector3()
  for(let i=0;i<normals.count;i++){
    n.fromBufferAttribute(normals,i)
    out.fromBufferAttribute(positions,i)
    out.y=.012
    out.normalize()
    if(n.dot(out)<0)out.negate()
    n.lerp(out,.58).normalize()
    normals.setXYZ(i,n.x,n.y,n.z)
  }
  const material=canopy(1024,768,firTexture)
  material.alphaTest=.48
  return {geometry,material}
}

function palmTexture(ctx){
  const rng=random(53021)
  // Each leaflet has a midrib, a paler folded edge and a tapered hooked tip.
  for(const side of [-1,1]){
    for(let i=0;i<60;i++){
      const t=(i+rng()*.33)/60
      const x=28+t*936
      const extent=pow(sin(PI*(.077+t*.923)),.65)
      const len=extent*(.78+rng()*.22)*(rng()<.08?.59:1)
      const dx=min(1018-x,41+len*(77+94*t))
      const y=192+side*(len*173+5)
      const tx=x+dx,mid=192+(y-192)*.62
      const mx=x+dx*(.43+rng()*.15)
      const w=5+rng()*7
      const value=Math.floor(124+103*rng())
      const shade=b=>'rgb('+b+','+min(255,b+12)+','+(b-29)+')'
      ctx.beginPath();ctx.moveTo(x-w,192)
      ctx.quadraticCurveTo(mx-w*1.32,mid,tx,y)
      ctx.quadraticCurveTo(mx+w,mid,x+w,192)
      ctx.closePath();ctx.fillStyle=shade(value);ctx.fill()
      ctx.beginPath();ctx.moveTo(x,192)
      ctx.quadraticCurveTo(mx,mid,tx,y)
      ctx.quadraticCurveTo(mx+w,mid,x+w,192)
      ctx.fillStyle=shade(value+23);ctx.fill()
      stroke(ctx,x,192,mx,mid,1,shade(value+37))
    }
  }
  ctx.fillStyle='#e5ec9d'
  ctx.beginPath();ctx.moveTo(0,185);ctx.lineTo(1023,192);ctx.lineTo(0,199);ctx.fill()
  stroke(ctx,0,192,1022,192,3,'#b7c776')
}

export function makePalm(){
  const {vertex,face,finish}=foliage('Palm • arching pinnae')
  let last
  for(let i=0;i<=11;i++){
    const u=i/11
    const h=.235*sin(PI*u)-.26*u*u
    const roll=.22*sin(4*u)-.11
    const row=[]
    for(const v of [-1,-.38,0,.38,1]){
      const z=v*.165
      const y=h+z*roll-Math.abs(v)*(.048+.09*u)-v*v*.046
      row.push(vertex(u,y,z+.033*sin(u*PI),u,(v+1)/2,
        (.95+.92*u)*(1.19-.32*Math.abs(v))))
    }
    if(last)for(let k=0;k<4;k++)face(last[k],last[k+1],row[k+1],row[k])
    last=row
  }
  return {geometry:finish(),material:canopy(1024,384,palmTexture)}
}
