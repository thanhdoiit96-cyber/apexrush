import {campusFront} from './quyHoa.js'
import {gridSlot,startLine} from './startGrid.js'
import {routeInstances} from './routeInstances.js'
import {lampMist,mountingHeight,outreach,setback,streetPools} from './streetLights.js'
import {roadSurface} from './roadSurface.js'
import {lanes,pavingData} from './paving.js'
import * as T from 'three'
import {MeshPhysicalNodeMaterial,MeshStandardNodeMaterial} from 'three/webgpu'
import {attribute,mix,normalMap,texture,normalViewGeometry,positionWorld,vec2,vec3,uv} from 'three/tsl'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const clamp = (x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
const sideColors=[0x1de9ff,0xfda431,0x59edff,0xec6440,0xc2ed32,0xffd03f,0x29ccd6,0xfa4846,0xe66191,0xfbbc44,0x13cbba]

function paint(w,h,draw,repeat=false) {
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c)
  map.anisotropy=8
  map.colorSpace=T.SRGBColorSpace
  if(repeat)map.wrapS=map.wrapT=T.RepeatWrapping
  return map
}

// Generate millions of texels in parallel with loading cars and scenery.
// Fall back to local generation if a browser blocks module workers.
export function preparePaving(id,quality){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./paving-worker.js',import.meta.url),{type:'module'})
    worker.onmessage=e=>{worker.terminate();resolve(e.data)}
    worker.onerror=e=>{e.preventDefault();worker.terminate();reject(e)}
    worker.postMessage({id,quality})
  }).catch(()=>null)
}

function granite(data,q){
  const n=q?512:256
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true;map.anisotropy=q?8:4
  return map
}

function paving(id,q,prepared){
  const wet=id===0
  const {n,h,maps,grain}=prepared??pavingData(id,q)
  const tex=maps.map((data,i)=>{
    const t=new T.DataTexture(data,n,h,T.RGBAFormat)
    if(i===0||i===3)t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=q===0?4:8;t.generateMipmaps=true
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
    return t
  })
  const asphalt=new MeshStandardNodeMaterial({
    map:tex[0],normalMap:tex[2],roughnessMap:tex[1],roughness:1,metalness:0,
    emissiveMap:tex[3]??null,emissive:wet?0xffffff:0,emissiveIntensity:.82,vertexColors:true
  })
  // Multi-scale, independent of lane width and road-space UVs. World-space
  // sampling means cut-throughs meet the same mineral field as the main road.
  asphalt.grainMap=granite(grain,q)
  return asphalt
}

function graphics(id) {
  const accent='#'+sideColors[id].toString(16).padStart(6,'0')
  const sign=(w,h,draw)=>new T.MeshBasicMaterial({map:paint(w,h,draw),toneMapped:false,side:T.DoubleSide})
  const banner=sign(1024,144,(g,w,h)=>{
    g.fillStyle='#0a1421';g.fillRect(0,0,w,h)
    g.font='italic 800 114px Fz Montserrat,sans-serif';g.textAlign='right';g.fillStyle='#fff';g.fillText('APEX',w/2-3,113,292)
    g.textAlign='left';g.fillStyle='#dbff2c';g.fillText('RUSH',w/2+3,113,292)
    for(let i=0;i<4;i++)for(const s of [-1,1]){
      g.fillStyle=i===3?'#d5ff29':accent
      g.setTransform(s,0,0,1,s<0?w:0,0)
      g.beginPath();g.moveTo(i*42,10);g.lineTo(i*42+44,72);g.lineTo(i*42,134);g.lineTo(i*42+25,134);g.lineTo(i*42+69,72);g.lineTo(i*42+25,10);g.fill()
    }
  })
  function arrow(direction,shortcut=false) {
    if(!shortcut){
      const foil=paint(512,192,(g,w,h)=>{
        const undercoat=g.createLinearGradient(0,0,0,h)
        undercoat.addColorStop(0,'#4e514d');undercoat.addColorStop(.12,'#22252a')
        undercoat.addColorStop(.91,'#13181c');undercoat.addColorStop(1,'#3a3d40')
        g.fillStyle=undercoat;g.fillRect(0,0,w,h)
        g.strokeStyle='#acbac1';g.lineWidth=4;g.strokeRect(3,3,506,186)
        if(direction<0)g.setTransform(-1,0,0,1,w,0)
        g.fillStyle=id===2?'#ffc24d':'#ffcc46'
        for(let i=0;i<3;i++){
          const x=36+i*153
          g.beginPath();g.moveTo(x,20);g.lineTo(x+61,20);g.lineTo(x+139,96)
          g.lineTo(x+61,172);g.lineTo(x,172);g.lineTo(x+78,96);g.fill()
        }
        for(let y=6;y<h;y+=5)for(let x=6;x<w;x+=5){
          g.fillStyle=(x+y)%2?'#fffae448':'#10140e49'
          g.fillRect(x,y,2,2)
        }
        for(const x of [14,498])for(const y of [16,176]){
          g.fillStyle='#080b0d';g.beginPath();g.arc(x,y,6,0,Math.PI*2);g.fill()
          g.fillStyle='#bfc4c7';g.beginPath();g.arc(x,y-1,4,0,Math.PI*2);g.fill()
        }
      })
      return new T.MeshStandardMaterial({map:foil,roughness:.46,metalness:.16,emissiveMap:foil,
        emissive:0xffffff,emissiveIntensity:id===0||id===2?.56:.26,side:T.DoubleSide})
    }
    return sign(512,192,(g,w,h)=>{
      g.fillStyle='#063541';g.fillRect(0,0,w,h)
      g.fillStyle=shortcut==='charge'?'#4effed':'#c1fc45'
      g.fillRect(0,0,w,6);g.fillRect(0,h-6,w,6)
      g.font='italic 800 87px Fz Montserrat,sans-serif';g.textAlign='center'
      g.fillText(shortcut==='charge'?'NITRO':'CUT',direction<0?344:168,128,280)
      if(direction<0)g.setTransform(-1,0,0,1,w,0)
      const x=344
      g.beginPath();g.moveTo(x,21);g.lineTo(x+68,21);g.lineTo(x+147,96);g.lineTo(x+68,171)
      g.lineTo(x,171);g.lineTo(x+79,96);g.fill()
    })
  }
  const ramp=[0,1].map(roll=>sign(512,1024,(g,w,h)=>{
    g.fillStyle='#202933';g.fillRect(0,0,w,h)
    for(let y=0;y<h;y+=12){
      g.fillStyle='#4a5762';g.fillRect(0,y,w,3)
      g.fillStyle='#0b141b';g.fillRect(0,y+4,w,2)
    }
    for(let i=0;i<24;i++){
      g.fillStyle=i%2?'#0d171e':'#fdbd2c'
      for(let x of [0,w-37])g.fillRect(x,i*h/24,37,h/24+1)
    }
    g.fillStyle=roll?'#55fff5':'#dfff3d'
    for(let x of [42,w-52])g.fillRect(x,0,10,h)
    for(let y=150;y<h;y+=205){
      g.beginPath();g.moveTo(90,y);g.lineTo(256,y-112);g.lineTo(422,y);g.lineTo(422,y+55);g.lineTo(256,y-57);g.lineTo(90,y+55);g.fill()
    }
    if(roll){
      g.fillStyle='#0c1925';g.fillRect(60,445,392,130);g.fillStyle='#55fff5';g.font='italic 800 110px Fz Montserrat,sans-serif';g.textAlign='center';g.fillText('360°',256,548)
    }
  }))
  return {banner,ramp,arrows:[arrow(-1),arrow(1)],cuts:[arrow(-1,true),arrow(1,true)],charge:[arrow(-1,'charge'),arrow(1,'charge')]}
}

export async function createRoad(scene,track,quality=1,inTunnel=()=>0,prepared,ultra=false){
  const {id,width,length,forks,ramps}=track,half=width/2
  const loader=new GLTFLoader()
  // Downloads overlap paving. Handle each failure immediately, before
  // awaiting the worker, and keep the corresponding procedural prop.
  const optional=url=>loader.loadAsync(url).then(gltf=>gltf.scene).catch(error=>{
    console.warn('Using fallback road prop',url,error)
    return null
  })
  const night=id===0||id===2,streetlight=night||id===7
  const assets=Promise.all([optional('/gate.glb'),optional(streetlight?'/streetlight.glb':'/light.glb'),
    quality&&![3,4,5].includes(id)?optional('/road-marker.glb'):null])
  const group=new T.Group();group.name='Raceway';scene.add(group)
  const asphalt=paving(id,quality,await prepared),art=graphics(id)
  const {mirror,tick,tilt,gradient,drops,planeOrigin,planeNormal}=roadSurface(asphalt,track,quality,group,ultra)
  const cement=paint(512,192,(g,w,h)=>{
    let seed=173
    const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    g.fillStyle='#eeeeee';g.fillRect(0,0,w,h)
    for(let i=0;i<29000;i++){
      g.fillStyle=i%4?'#130e0825':'#ffffff45'
      g.fillRect(rnd()*w,rnd()*h,.3+rnd()*1.4,.3+rnd()*1.8)
    }
    for(let i=0;i<53;i++){
      g.fillStyle='#1f1c1d13';g.fillRect(rnd()*w,0,rnd()*6,17+rnd()**3*127)
    }
    g.fillStyle='#191e24ba';g.fillRect(0,0,3,h)
    for(const x of [31,481])for(const y of [32,146]){
      g.fillStyle='#fff';g.beginPath();g.arc(x,y+1.8,5.6,0,Math.PI*2);g.fill()
      g.fillStyle='#676768';g.beginPath();g.arc(x,y,5,0,Math.PI*2);g.fill()
    }
    const grime=g.createLinearGradient(0,0,0,h)
    grime.addColorStop(0,'#100e0911');grime.addColorStop(.47,'#100e0900');grime.addColorStop(1,'#100e09a0')
    g.fillStyle=grime;g.fillRect(0,0,w,h)
  },true)
  const concrete=new T.MeshStandardMaterial({vertexColors:true,map:cement,bumpMap:ultra?null:cement,bumpScale:.024,roughness:.89,metalness:.025,side:T.DoubleSide})
  const metal=new MeshStandardNodeMaterial({vertexColors:true,roughness:.32,metalness:.77,side:T.DoubleSide})
  // Zinc mottling and oxidation in world space, continuous across rail sections.
  const zinc=texture(asphalt.grainMap,vec2(positionWorld.x.add(positionWorld.z.mul(.67)),positionWorld.y.mul(3).add(positionWorld.z.mul(.11))))
  const dirt=texture(asphalt.grainMap,positionWorld.xz.mul(.19)).g
  if(!ultra){
    metal.colorNode=vec3(zinc.r.mul(.32).add(.71)).mul(dirt.mul(.29).add(.76))
    metal.roughnessNode=zinc.g.mul(.27).add(dirt.mul(.13)).add(id===0?.15:.23)
  }
  const paintMat=new MeshStandardNodeMaterial({vertexColors:true,roughness:.56,metalness:.02,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,alphaTest:.27})
  const grain=texture(asphalt.grainMap,positionWorld.xz.mul(.79))
  const speck=texture(asphalt.grainMap,positionWorld.xz.mul(.123)).g
  const fringe=uv().x.sub(.5).abs().smoothstep(.26,.5)
  const wear=grain.r.mul(.81).add(speck.mul(.56)).sub(fringe.mul(.22))
  if(!ultra){
    paintMat.colorNode=vec3(wear.mul(.47).add(.45))
    paintMat.opacityNode=wear
    paintMat.roughnessNode=grain.r.mul(.18).add(track.precipitation==='rain'?.22:track.precipitation==='snow'?.36:.51)
    paintMat.normalNode=normalViewGeometry.add(tilt(gradient.mul(.3))).normalize()
  }
  const led=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false})
  const rubber=new T.MeshBasicMaterial({color:0x10131a,transparent:true,depthWrite:false,opacity:.31,side:T.DoubleSide})
  const urban=[0,3,4,5].includes(id),accent=sideColors[id]
  const C=new Map()
  function tint(color){
    if(!C.has(color))C.set(color,new T.Color(color))
    return C.get(color)
  }
  const batches=new Map(),chunks=Math.ceil(length/250)
  // Cache all ribbon anchors on a common lattice to preserve coincident borders.
  const steps=Math.ceil(length/(quality===0?2.75:1.85)),pitch=length/steps
  function anchor(d){
    const s=track.sample(d)
    s.d=d
    s.f=forks.find(f=>d>=f.start&&d<=f.end)
    return s
  }
  const anchors=Array.from({length:steps+1},(_,i)=>anchor(pitch*i))
  const stations=[],spacing=[26,76,65,32,38,32,56,50,76,93,40][id]
  const lighting=anchors.map(a=>[1-inTunnel(a.d),0,0])
  function station(d){
    const a=anchor(d)
    for(const s of [-1,1]){
      if(id===10&&campusFront(d,s))continue
      if(!urban&&s!==(Math.floor(d/spacing)%2?-1:1))continue
      stations.push({a,s,x:s*(boundary(a,s)+setback)})
      if((id!==0&&id!==2&&id!==3)||boundary(a,s)>half+2)continue
      const radius=id===3?5.1:mountingHeight
      for(let j=Math.ceil((d-17)/pitch);j*pitch<=d+17;j++){
        const intensity=1/(1+((j*pitch-d)/radius)**2)**2
        lighting[(j+steps)%steps][s<0?1:2]+=intensity
      }
    }
  }
  if(id===0)for(let d=55;d<=445;d+=30)station(d)
  for(let d=14;d<length-8;d+=spacing){
    if(track.railAt(d)||id===0&&d<460||id===6&&d<163||inTunnel(d)>0||track.waterAt(d)||Math.abs(d-startLine(track))<6)continue
    station(d)
  }
  lighting[steps]=lighting[0]
  function vertex(a,x,y) {
    return [a.pos.x+a.right.x*x,a.pos.y+y,a.pos.z+a.right.z*x]
  }
  function quad(mat,d,p0,p1,p2,p3,c=0xffffff,u0=0,u1=1,v0=0,v1=1){
    const chunk=Math.min(chunks-1,Math.floor(d*chunks/length))
    const key=chunk+'_'+mat.id
    let data=batches.get(key)
    if(!data)batches.set(key,data={chunk,mat,verts:[],idx:[],uv:[],rgb:[],outdoor:[]})
    const j=data.verts.length/3
    data.verts.push(...p0,...p1,...p2,...p3)
    data.idx.push(j,j+1,j+2,j+2,j+1,j+3)
    data.uv.push(u0,v0,u1,v0,u0,v1,u1,v1)
    if(mat===asphalt&&(track.precipitation||id===3)){
      const row=Math.round(d/pitch)
      const a=lighting[row],b=lighting[row+1]
      data.outdoor.push(...a,...a,...b,...b)
    }
    if(mat.vertexColors) {
      const {r,g,b}=tint(c)
      data.rgb.push(r,g,b,r,g,b,r,g,b,r,g,b)
    }
  }
  function strip(mat,a,b,left,right,y,c,yl=y){
    quad(mat,a.d,vertex(a,left,y),vertex(a,right,y),vertex(b,left,yl),vertex(b,right,yl),c)
  }
  function boundary(a,s){
    return a.f?.side===s?Math.max(half,Math.abs(a.f.offset(a.d))+a.f.width/2):half
  }
  const cycle=Math.round(length/36)
  function edge(a,b,s,xa,xb,dividing=false) {
    if(track.waterAt((a.d+b.d)*.5))return
    // Cross-section dimensions relative to the actual collision boundary.
    function profile(mat,x0,y0,x1,y1,color){
      if(mat===concrete){
        quad(mat,a.d,vertex(a,xa+s*x0,y0),vertex(b,xb+s*x0,y0),vertex(a,xa+s*x1,y1),vertex(b,xb+s*x1,y1),color,a.d/4.5,b.d/4.5,y0,y1)
        return
      }
      quad(mat,a.d,vertex(a,xa+s*x0,y0),vertex(a,xa+s*x1,y1),vertex(b,xb+s*x0,y0),vertex(b,xb+s*x1,y1),color)
    }
    const corner=Math.abs(track.curvature(a.d))>.007
    profile(concrete,0,-2.4,0,.12,0x393e46)
    profile(concrete,0,.12,.47,.12,0x92989c)
    profile(concrete,.47,.12,.47,-2.4,0x565d64)
    profile(paintMat,-.58,.013,-.445,.013,id===1?0xffca53:0xe3e4dc)
    profile(paintMat,-.38,.012,0,.012,corner?(Math.floor(a.d/3.6)%2?0xe7e5d9:0xd34127):0x525962)
    const station=(a.d+b.d)*.5
    if(!dividing&&track.rails.some(r=>s===r.side&&station>=r.start-4&&station<r.end+40)){
      // Extend the shoulder through the runout, with UVs across its width.
      quad(concrete,a.d,vertex(a,xa+s*.47,.06),vertex(b,xb+s*.47,.06),
        vertex(a,xa+s*8.9,-.12),vertex(b,xb+s*8.9,-.12),
        urban?0x76757a:0x756b5d,a.d/4.5,b.d/4.5,0,1.87)
      profile(concrete,8.9,-.12,8.9,-3,0x423f3b)
      if(track.railAt(station,s))return
    }else if(id===10&&!dividing&&(
      station<179||station>1120&&station<1660||station>2260&&station<2590||
      station>2840&&station<4390||station>5200&&station<5450)){
      // Kerbed promenade and contrasting granite border above the bank.
      profile(concrete,.47,.06,1.05,.06,0x998f84)
      profile(concrete,1.05,.06,3.85,.06,0xc7bdb0)
      profile(concrete,3.85,.06,4.11,.06,0x847d77)
      profile(concrete,4.11,.06,4.11,-3,0x746d63)
    }else if(id===0&&!dividing&&a.d>470&&!inTunnel(a.d)){
      profile(concrete,.47,.06,5.6,.06,0x6f747d)
      profile(concrete,5.6,.06,5.6,-3,0x374455)
    }
    if(id===3&&!dividing){
      profile(concrete,0,.12,.06,.32,0xb49b84)
      profile(concrete,.06,.32,.46,.32,0xffddba)
      profile(concrete,.46,.32,.46,.12,0x9e8f7f)
      profile(metal,.19,.68,.19,.74,0x392e2c)
      profile(metal,.19,.74,.27,.74,0x534338)
    }else if(urban||dividing){
      profile(concrete,0,.12,.17,.44,0x555e68)
      profile(concrete,.17,.44,.24,.88,id===3?0xc5b4a1:0x959da6)
      profile(metal,.24,.88,.46,.88,0xc3cad2)
      profile(metal,.23,.72,.23,.778,0x283038)
      profile(concrete,.46,.88,.46,.12,0x565f68)
      profile(led,.217,.79,.227,.855,dividing?0x46ffed:accent)
    }else{
      profile(metal,.04,.47,.13,.57,0x757e86)
      profile(metal,.13,.57,.025,.68,0xbcbdba)
      profile(metal,.025,.68,.13,.79,0x8d9597)
      profile(metal,.13,.79,.015,.87,0xd1d2ce)
      if(corner)profile(led,.01,.865,.02,.905,accent)
    }
  }
  for(let i=0;i<steps;i++){
    const a=anchors[i],b=anchors[i+1],d=a.d,v0=d*cycle/length,v1=b.d*cycle/length
    quad(asphalt,d,vertex(a,-half,0),vertex(a,half,0),vertex(b,-half,0),vertex(b,half,0),0xffffff,0,1,v0,v1)
    for(let j=1;j<lanes[id];j++){
      const x=width*j/lanes[id]-half
      if(i%6<2)strip(paintMat,a,b,x-.065,x+.065,.014,0xdadbd7)
    }
    for(const s of [-1,1]){
      const ea=boundary(a,s),eb=boundary(b,s)
      edge(a,b,s,s*ea,s*eb)
      if(ea===half&&eb===half)continue
      const f=a.f??b.f
      const ia=Math.max(half,ea-f.width),ib=Math.max(half,eb-f.width)
      const l=s===1?ia:-ea,r=s===1?ea:-ia,ll=s===1?ib:-eb,rr=s===1?eb:-ib
      quad(asphalt,d,vertex(a,l,0),vertex(a,r,0),vertex(b,ll,0),vertex(b,rr,0),0xcfe3e3,.28,.28+(r-l+rr-ll)/(2*width),v0,v1)
      if(ia>half||ib>half){
        quad(concrete,d,vertex(a,s*half,-.04),vertex(a,s*ia,-.04),vertex(b,s*half,-.04),vertex(b,s*ib,-.04),0x394453)
      }
      if(ia>half+.45&&ib>half+.45){
        edge(a,b,s,s*half,s*half,true)
        edge(a,b,-s,s*ia,s*ib,true)
      }else if(i%3===0)strip(led,a,b,s*(half-.42),s*(half-.26),.022,0x3be4d9)
    }
  }
  // Flexible patches follow the camber and grade. The same ellipse is
  // sampled independently at the tyres by the dynamics and spray systems.
  if(track.puddles.length){
    const waterMask=paint(256,256,g=>{
      const img=g.createImageData(256,256)
      for(let i=0;i<65536;i++){
        const x=(i%256-128)/128,y=(Math.floor(i/256)-128)/128
        const radius=x*x+y*y+.038*Math.sin(26*x+9*y)+.026*Math.sin(42*y-18*x)
        img.data[i*4]=img.data[i*4+1]=img.data[i*4+2]=255
        img.data[i*4+3]=Math.round(255*clamp((1-radius)*6))
      }
      g.putImageData(img,0,0)
    })
    // Preserve the already reflected road beneath the thin layer of water.
    const puddle=new MeshPhysicalNodeMaterial({map:waterMask,color:id===0?0x202d3f:0x344550,
      ior:1.333,roughness:.105,metalness:0,
      transparent:true,depthWrite:false,opacity:.58,envMapIntensity:1.24})
    puddle.normalNode=normalViewGeometry.add(tilt(gradient.mul(.058).add(drops.mul(2.7)))).normalize()
    for(const site of track.puddles){
      const {x,rx,rz,d}=site
      for(let i=0;i<16;i++){
        const v=i/16,w=(i+1)/16
        const a=anchor(d+(2*v-1)*rz),b=anchor(d+(2*w-1)*rz)
        quad(puddle,d,vertex(a,x-rx,.034),vertex(a,x+rx,.034),vertex(b,x-rx,.034),vertex(b,x+rx,.034),0xffffff,0,1,v,w)
      }
    }
  }
  let stream
  if(track.fords.length){
    // Periodic normal field. Stream velocity is lateral, independent of lap progress.
    const ripples=paint(256,256,ctx=>{
      const image=ctx.createImageData(256,256)
      for(let y=0;y<256;y++)for(let x=0;x<256;x++){
        const a=x*Math.PI/128,b=y*Math.PI/128,i=(y*256+x)*4
        const wave=5*a+Math.sin(b*3+2*a)+.56*Math.cos(8*b-a)+1.4*Math.sin(b*2-a*3)
        const eddy=Math.cos(7*b+5*a)*Math.sin(3*a-b)*4
        image.data[i]=128+22*Math.sin(wave)+13*Math.cos(17*a-11*b+eddy)
        image.data[i+1]=128+17*Math.sin(7*b+wave)+11*Math.sin(26*b+3*a+eddy)
        image.data[i+2]=249
        image.data[i+3]=255
      }
      ctx.putImageData(image,0,0)
    },true)
    ripples.colorSpace=T.NoColorSpace
    stream=new MeshPhysicalNodeMaterial({roughness:.17,transparent:true,depthWrite:false,
      ior:1.333,envMapIntensity:1.32,side:T.DoubleSide})
    stream.rippleMap=ripples
    // The ford follows the tyre immersion profile. Break up the first
    // centimetres with capillary ripples while the central stream flows across.
    const channel=uv(),flow=texture(ripples,channel.sub(vec2(tick.mul(.41),0)))
    const eddy=texture(ripples,channel.mul(vec2(1.61,2.14)).sub(vec2(tick.mul(.53),tick.mul(.049))))
    const depth=attribute('immersion','float')
    const edge=depth.add(flow.r.sub(.5).mul(.76)).add(eddy.g.sub(.5).mul(.39)).smoothstep(.04,.94)
    const bank=channel.x.abs().mul(5.7).smoothstep(half-1.8,half+3)
    const foam=flow.r.add(eddy.g).smoothstep(1.06,1.22).mul(bank.mul(.72).add(edge.oneMinus().mul(.38)))
    stream.colorNode=mix(vec3(.061,.13,.132),vec3(.68,.77,.76),foam)
    stream.roughnessNode=foam.mul(.44).add(.17)
    stream.opacityNode=edge.mul(.56).add(foam.mul(.44)).clamp(0,.91)
    stream.normalNode=normalMap(mix(flow.rgb,eddy.rgb,.37)).add(tilt(drops.mul(1.5))).normalize()
    for(const f of track.fords){
      for(let d=f.start;d<f.end;d++){
        const a=anchor(d),b=anchor(d+1)
        const bed=(row,x)=>{
          const depth=track.waterAt(row.d)
          const bank=Math.max(0,Math.abs(x)-half)
          return vertex(row,x,.135*depth-.008-bank*(x>0?.065:.012))
        }
        const xs=[-24,-half,half,32]
        for(let j=1;j<xs.length;j++){
          const x=xs[j-1],u=xs[j]
          quad(stream,d,bed(a,x),bed(a,u),bed(b,x),bed(b,u),0xffffff,x/5.7,u/5.7,d/7.9,(d+1)/7.9)
        }
      }
    }
  }
  // Deposits in braking zones follow the road surface and fade into the apex.
  for(let i=2;i<steps-34;i+=5){
    const a=anchors[i],turn=track.curvature(a.d+42)
    if(Math.abs(turn)<.0105||a.f)continue
    const count=16+Math.floor(8*(.5+.5*Math.sin(a.d)))
    for(let j=0;j<count;j++){
      const p=anchors[i+j],q=anchors[i+j+1]
      const drift=t=>Math.sign(turn)*half*(.42*Math.cos(t/count*Math.PI)-.18*Math.sin(t/count*Math.PI))
      const w=.102*Math.sin((j+.5)/count*Math.PI)**.45
      for(const dx of [-.82,.82]){
        const x=dx+drift(j),y=dx+drift(j+1)
        quad(rubber,p.d,vertex(p,x-w,.018),vertex(p,x+w,.018),vertex(q,y-w,.018),vertex(q,y+w,.018))
      }
    }
    i+=count+43
  }

  const [arch,bulb,marker]=await assets
  const markerParts=[]
  marker?.traverse(o=>{if(o.isMesh)markerParts.push(o)})
  const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry(),post=new T.CylinderGeometry(.43,.5,1,9)
  const parts=new Map(),dummy=new T.Object3D()
  function model(geo,mat,a,x,y,z,w,h,depth,color=0xffffff,turn=0,tilt=0){
    const key=geo.id+'_'+mat.id
    if(!parts.has(key))parts.set(key,{geo,mat,items:[]})
    dummy.position.copy(a.pos).addScaledVector(a.right,x).addScaledVector(a.forward,-z)
    dummy.position.y+=y
    dummy.scale.set(w,h,depth)
    dummy.rotation.set(0,Math.atan2(-a.right.z,a.right.x)+turn,tilt,'YXZ')
    dummy.updateMatrix()
    parts.get(key).items.push({d:a.d,m:dummy.matrix.clone(),c:tint(color)})
  }
  // Instanced meshes supply their own colors instead of per-vertex attributes.
  const steel=new T.MeshStandardMaterial({roughness:.33,metalness:.65})
  const matte=new T.MeshStandardMaterial({roughness:.72,metalness:.08})
  const lit=new T.MeshBasicMaterial({toneMapped:false})
  if(id===4){
    for(let d=78;d<length-80;d+=13){
      const a=anchor(d)
      if(a.f||Math.abs(track.curvature(d))>.0018)continue
      for(const s of [-1,1]){
        const x=s*(half-.81)
        model(cube,lit,a,x,.045,0,.22,.076,.31,0x33caff)
        if(d%78===0)for(let j=0;j<4;j++){
          const stripe=s*(half-1.4-j*.87)
          strip(paintMat,a,anchor(d+6.3),stripe-.29,stripe+.29,.016,0xd3d6c8)
        }
      }
    }
  }
  if(id===3)for(let d=0;d<length;d+=3){
    if(track.railAt(d))continue
    const a=anchor(d)
    for(const s of [-1,1])model(post,matte,a,s*(boundary(a,s)+.23),.53,0,.117,.48,.117,0x483732)
  }
  for(const d of new Set([0,startLine(track)])){
    const a=anchor(d),scale=(half+.57)/10.7
    if(arch){
      const root=arch.clone(true)
      root.position.copy(a.pos);root.rotation.y=Math.atan2(-a.right.z,a.right.x)
      root.scale.x=scale;group.add(root)
      root.traverse(o=>{if(o.isMesh)o.receiveShadow=true})
    }else{
      for(const side of [-1,1])model(cube,steel,a,side*(half+.48),4,0,.55,8,.74,0x465668)
      model(cube,matte,a,0,7.48,0,width+1.6,1.68,.78,0x243042)
    }
    model(plane,art.banner,a,0,7.49,.81,10.9*scale,1.57,1)
    model(plane,art.banner,a,0,7.49,.42,10.9*scale,1.57,1,0xffffff,Math.PI)
    if(d!==0){
      // The separate starting stripe must not look like a second finish.
      strip(paintMat,a,anchor(d+.38),-half,half,.024,0xe6e7e3)
      continue
    }
    for(let k=0;k<3;k++){
      const from=anchor(d+k*.55),to=anchor(d+(k+1)*.55)
      for(let j=0;j<32;j++){
        strip(paintMat,from,to,-half+j*width/32,-half+(j+1)*width/32,.024,(k+j)%2?0xe6e7e3:0x101a26)
      }
    }
  }
  for(let i=0;i<6;i++){
    const {distance,offset:x}=gridSlot(track,i)
    const d=distance<0?length+distance:distance
    const a=anchor(d+1.1),b=anchor(d+2.4)
    strip(paintMat,anchor(d+2.24),b,x-1.35,x+1.35,.021,0xe7e8e3)
    for(const s of [-1,1])strip(paintMat,a,b,x+s*1.35,x+s*1.21,.021,0xe7e8e3)
  }
  for(const r of ramps){
    const n=12,l=r.offset-r.width/2,h=l+r.width
    for(let i=0;i<n;i++){
      const t=i/n,u=(i+1)/n,a=anchor(r.start+(r.end-r.start)*t),b=anchor(r.start+(r.end-r.start)*u)
      const y=r.height*t+.012,z=r.height*u+.012
      quad(art.ramp[r.roll?1:0],a.d,vertex(a,l,y),vertex(a,h,y),vertex(b,l,z),vertex(b,h,z),0xffffff,0,1,t,u)
      for(const x of [l,h]){
        quad(metal,a.d,vertex(a,x,0),vertex(a,x,y),vertex(b,x,0),vertex(b,x,z),i%2?0x4c575f:0x333d49)
        if(i%2)model(cube,lit,b,x,z-.065,0,.078,.1,1.23,0xffb432)
      }
      if(i===n-1)quad(concrete,b.d,vertex(b,l,0),vertex(b,h,0),vertex(b,l,z),vertex(b,h,z),0x1e2937)
    }
  }
  for(let i=1;i<track.checkpoints.length;i++){
    const a=anchor(track.checkpoints[i])
    if(track.railAt(a.d))continue
    if(id===0&&(a.d<460||inTunnel(a.d)))continue
    for(const s of [-1,1]){
      const x=s*(half+.36)
      model(cube,matte,a,x,2,0,.37,4.2,.51,0x1c2939)
      model(cube,lit,a,x,2.52,.27,.25,2.88,.035,0xcaee4a)
      model(cube,lit,a,x,3.91,0,.396,.18,.54,0xf3ffbd)
    }
  }
  for(const f of forks){
    const side=f.side
    const routeSigns=f.type==='charge'?art.charge:art.cuts
    for(const d of [f.start-39,f.start+23]){
      const a=anchor(d),x=side*(half+.51)
      model(post,steel,a,x,1.74,0,.18,3.8,.18,0x545b62)
      model(plane,routeSigns[side>0?1:0],a,x,3.04,.18,4.25,1.6,1,0xffffff,-side*.18)
    }
    const tip=anchors.find(a=>a.d>f.start&&a.d<f.end&&Math.abs(f.offset(a.d))>half+f.width/2+.6)
    if(tip){
      const x=side*(half+.47)
      model(cube,matte,tip,x,.64,0,.8,1.28,.73,0x14212f)
      for(let k=0;k<4;k++)model(cube,lit,tip,x,.17+k*.28,.385,.72,.12,.045,0xffce33,0,-side*.22)
      model(post,steel,tip,x,1.47,0,.14,1.23,.14,0x4f5761)
      model(plane,routeSigns[side>0?1:0],tip,x,2.08,.13,2.92,1.09,1)
    }
    for(let j=0;j<5;j++){
      const d=f.start+5+j*10,a=anchor(d),b=anchor(d+2.85)
      const x=side*(half-2.12+j*.31)
      for(const k of [-1,1]){
        const l=x+1.14*k,h=x+.5*side
        quad(led,d,vertex(a,l-.23,.025),vertex(a,l+.23,.025),vertex(b,h-.23,.025),vertex(b,h+.23,.025),f.type==='charge'?0x49ffe5:0xc3fc45)
      }
    }
    for(let d=f.entry+18;d<f.exit-12;d+=9){
      const a=anchor(d),b=anchor(d+3.2),x=f.offset(d),y=f.offset(d+3.2)
      const color=f.type==='charge'?0x65ecff:0xb3cf48
      for(const s of [-1,1]){
        const u=x+s*(f.width*.5-.89),v=y+s*(f.width*.5-.89)
        quad(led,d,vertex(a,u-.068,.025),vertex(a,u+.068,.025),vertex(b,v-.068,.025),vertex(b,v+.068,.025),color)
      }
    }
  }
  // Crest markers close up on steep approaches. Keep the sight line clear
  // at urban intersections, tunnels, fords and breakaway barriers.
  if(quality&&![3,4,5].includes(id))for(let d=18;d<length-18;d+=18){
    if(inTunnel(d)||track.waterAt(d)||track.railAt(d)||id===0&&d<460||id===6&&d<390)continue
    const a=anchor(d),bend=track.curvature(d)
    if(a.f||id===10&&d<4760||id===0&&Math.abs(track.grade(d))<.045)continue
    const crest=track.grade(d-32)-track.grade(d+32)>.035
    for(const s of [-1,1]){
      if(!crest&&(d%36||Math.abs(bend)>.005&&s===Math.sign(bend)))continue
      if(!markerParts.length){
        model(cube,matte,a,s*(half+.35),.46,0,.14,.92,.12,0xd8dee1)
        model(cube,lit,a,s*(half+.35),.76,0,.15,.12,.13,s>0?0xff812c:0xe5f4ff)
      }
      for(const part of markerParts){
        const lens=part.material.name==='Prismatic lens'
        const mat=lens?lit:part.material
        const color=lens?(s>0?0xff812c:id===2?0xffda73:0xe5f4ff):0xffffff
        model(part.geometry,mat,a,s*(half+.35),.08,0,1,1,1,color,-s*.18)
      }
    }
  }
  for(let d=0;d<length;d+=4.5){
    if(track.waterAt(d))continue
    const a=anchor(d)
    for(const s of [-1,1]){
      if(track.railAt(d,s))continue
      const x=s*boundary(a,s)
      if(quality&&d%9===0){
        // Expansion covers, recessed rail fasteners and amber road studs.
        if(!urban){
          model(cube,steel,a,x+s*.014,.67,0,.021,.38,.24,0x9b9fa1)
          for(const y of [.535,.796])model(cube,matte,a,x-s*.004,y,0,.027,.044,.046,0x4a4c4b)
        }
        model(cube,matte,a,x-s*.66,.019,0,.126,.033,.224,0x393735)
        model(cube,lit,a,x-s*.66,.034,.064,.091,.024,.062,id===2?0xffb948:0xffe8a4)
      }
      if(!urban)model(cube,steel,a,x+s*.22,.46,0,.16,.92,.17,0x676f78)
      if(quality>0){
        if(!urban){
          model(cube,steel,a,x+s*.14,.68,0,.15,.3,.27,0x63686e)
          for(const y of [.555,.784])model(cube,matte,a,x+s*.096,y,0,.093,.066,.06,0x252931)
        }
        if(d%18===0){
          const drain=x-s*.21
          model(cube,matte,a,drain,.018,0,.324,.014,.76,0x27292b)
          for(let j=-4;j<=4;j++)model(cube,steel,a,drain,.032,j*.078,.3,.021,.034,0x616266)
        }
      }
      if(d%9===0)model(cube,lit,a,x+s*(urban?.18:0),.64,0,.055,.125,.39,s===1?0xff7046:0xe6f7f6)
    }
    if(d%18===0&&!track.railAt(d)&&Math.abs(track.curvature(d))>.0075){
      const s=-Math.sign(track.curvature(d))
      // Keep the face and both supports clear of the streetlight pole.
      const shift=stations.some(l=>l.s===s&&Math.abs(l.a.d-d)<2.6)
      const site=shift?anchor(d-4.5):a
      if(shift&&(track.railAt(site.d,s)||track.waterAt(site.d)))continue
      // Include the inward corner of the 3 m sign, even on a widening fork.
      const x=s*(Math.max(boundary(site,s),boundary(anchor(site.d-1),s),boundary(anchor(site.d+1),s))+1.86)
      const yaw=-s*.44
      for(const u of [-.86,.86])
        model(post,steel,site,x+u*Math.cos(yaw),.93,-u*Math.sin(yaw),.092,1.93,.092,0x9098a3)
      model(cube,steel,site,x,1.87,0,3.04,1.15,.096,0x7c8389,yaw)
      model(plane,art.arrows[s===1?0:1],site,x+.052*Math.sin(yaw),1.87,.052*Math.cos(yaw),3,1.11,1,0xffffff,yaw)
    }
  }
  const fixtures=[]
  bulb?.traverse(o=>{if(o.isMesh)fixtures.push(o)})
  const mist=night&&quality?lampMist():null
  if(streetlight)for(const fixture of fixtures){
    if(fixture.name==='Diffusers'){
      fixture.material=new T.MeshBasicMaterial({color:night?new T.Color(4.8,5.7,6.4):new T.Color(2.4,2.36,2.1)})
    }else{
      fixture.material.color.multiplyScalar(.49)
      fixture.material.roughness=.48
    }
  }
  for(const {a,s,x} of stations){
      const y=id===3?5.1:mountingHeight
      if(mist)model(plane,mist,a,x-s*outreach,y-3,0,10,12,1)
      if(streetlight&&fixtures.length){
        for(const f of fixtures)model(f.geometry,f.material,a,x,0,0,1,1,1,0xffffff,s>0?Math.PI:0)
        continue
      }
      model(post,steel,a,x,y*.5,0,.205,y,.205,0x677384)
      model(post,matte,a,x,.72,0,.345,1.52,.345,0x323b44)
      model(cube,steel,a,x-s*.98,y-.11,0,2.13,.14,.15,0x748292)
      model(cube,steel,a,x-s*.49,y-.55,0,1.35,.085,.085,0x788897,0,-s*.72)
      if(!fixtures.length)model(cube,lit,a,x-s*2.25,y-.19,0,.79,.13,.35,0xfff0d3)
      for(const fixture of fixtures)model(fixture.geometry,fixture.material,a,x-s*2.55,y-.15,0,1,1,1)
  }
  const renderGroups=[]
  // Plain road surface for the car probe, without the wet-road mirror pass.
  const reflectedRoad=new T.MeshBasicMaterial({color:id===0?0x161b2a:0x45484b})
  for(const {mat,chunk,verts,idx,rgb,uv,outdoor} of batches.values()){
    const g=new T.BufferGeometry()
    g.setIndex(idx)
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    if(outdoor.length)g.setAttribute('roadLight',new T.Float32BufferAttribute(outdoor,3))
    if(rgb.length)g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    if(mat===stream){
      const depth=new Float32Array(uv.length/2)
      for(let i=0;i<depth.length;i++)depth[i]=track.waterAt(uv[2*i+1]*7.9)
      g.setAttribute('immersion',new T.BufferAttribute(depth,1))
    }
    if(mat===asphalt){
      // Share a continuous grade normal across ribbon quads and chunks.
      // Faceted normals used to break up highlights into 1.85 m bands.
      const normals=new Float32Array(verts.length),normal=new T.Vector3()
      for(let j=0;j<uv.length;j+=4){
        const row=Math.round(uv[j+1]*steps/cycle)
        const sample=anchors[row]
        normal.crossVectors(sample.right,sample.forward).normalize()
        normal.toArray(normals,j*1.5)
        normal.toArray(normals,j*1.5+3)
      }
      g.setAttribute('normal',new T.BufferAttribute(normals,3))
    }else g.computeVertexNormals()
    const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;group.add(mesh)
    if(quality&&mat===asphalt){
      const surface=new T.Mesh(g,reflectedRoad)
      surface.layers.set(2)
      mesh.add(surface)
    }
    renderGroups.push({mesh,d:(chunk+.5)*length/chunks})
  }
  batches.clear()
  const near=ultra?155:[220,360,510][quality]
  for(const p of parts.values()){
    const delineator=markerParts.some(part=>part.geometry===p.geo)
    const range=p.mat===mist?205:delineator?Math.min(near,230):near
    const {mesh,update}=routeInstances(group,p.geo,p.mat,p.items,length,range,85)
    if(streetlight&&fixtures.some(f=>f.geometry===p.geo))mesh.layers.enable(2)
    mesh.receiveShadow=quality>0&&!p.mat.isMeshBasicMaterial
    mesh.castShadow=quality>0&&p.geo===post
    p.update=update
  }
  const mirrorAxis=new T.Vector3(0,0,1)
  let previous=-Infinity
  function update(dt,time,d){
    tick.value=time
    if(mirror){
      const a=track.sample(d)
      mirror.target.position.copy(a.pos)
      planeOrigin.value.copy(a.pos)
      planeNormal.value.crossVectors(a.right,a.forward).normalize()
      mirror.target.quaternion.setFromUnitVectors(mirrorAxis,planeNormal.value)
    }
    if(Math.abs(d-previous)<16)return
    previous=d
    const current=((d%length)+length)%length
    for(const item of renderGroups){
      const delta=(item.d-current+length)%length
      item.mesh.visible=delta<near+length/chunks*.5+70||delta>length-115-length/chunks*.5
    }
    for(const p of parts.values())p.update(current)
  }
  update(0,0,0)
  return {group,update,pools:night&&quality?streetPools(stations,length):null,dispose(){mirror?.dispose()}}
}
