import * as T from 'three'
import {MeshStandardNodeMaterial} from 'three/webgpu'
import {attribute,reflector,texture,normalWorld,positionWorld,cameraPosition,vec2,vec3,uv} from 'three/tsl'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const clamp = (x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
const sideColors=[0x1de9ff,0xfda431,0x59edff,0xec6440,0xc2ed32,0xffd03f,0x29ccd6,0xfa4846]
const lanes = [4,4,3,2,4,5,3,3]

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

// Periodic noise in road space keeps a continuous aggregate field across
// chunks. A second mask is evaluated in world space to hide repetition.
function octave(width,height,rnd){
  const grid=Float32Array.from({length:width*height},()=>rnd()*2-1)
  return (u,v)=>{
    const x=u*width,y=v*height,i=Math.floor(x),j=Math.floor(y)
    let a=x-i,b=y-j
    a=a*a*(3-2*a);b=b*b*(3-2*b)
    const k=(i+1)%width,p=j*width,q=((j+1)%height)*width
    return (grid[p+i]*(1-a)+grid[p+k]*a)*(1-b)+(grid[q+i]*(1-a)+grid[q+k]*a)*b
  }
}

function granite(rnd,q){
  const n=q?512:256,data=new Uint8Array(n*n*4)
  const broad=octave(6,6,rnd),salt=octave(62,62,rnd),pebble=octave(158,158,rnd)
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
    const u=x/n,v=y/n,chip=pebble(u,v),r=rnd()
    data[i]=clamp(121+chip*74+(r-.5)*111+salt(u,v)*29+(r>.976?51:0),0,255)
    data[i+1]=clamp(117+88*broad(u,v)+41*salt(u,v),0,255)
    data[i+2]=clamp(128+123*chip+101*(r-.5),0,255)
    data[i+3]=255
  }
  const map=new T.DataTexture(data,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true;map.anisotropy=q?8:4
  return map
}

// One continuous grain field drives paint wear, bump and specular breakup.
// The RGB emission layer records the scattered light below the Tokyo signs.
function paving(id,q) {
  let seed=3581+id
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const n=q===0?512:1024, h=n*2
  const wet=id===0,ice=id===2,stones=id===3
  const palette=[[39,43,50],[82,75,68],[106,127,139],[107,96,83],[74,76,76],[71,71,70],[78,78,76],[67,70,72]][id]
  const maps=Array.from({length:wet?4:3},()=>new Uint8Array(n*h*4))
  const base=maps[0],rma=maps[1],norm=maps[2],glow=maps[3]
  const strips=Array.from({length:38},(_,i)=>({
    x:(.028+rnd()*.38)*(i%2?1:-1)+.5,y:rnd(),width:.004+rnd()*.032,len:.025+rnd()*.12,
    tint:[[4,132,208],[153,11,77],[55,43,156],[139,177,196],[14,32,55]][i%5]
  }))
  const lights=wet?new Float32Array(256*512*3):null
  if(wet)for(const s of strips) {
    for(let row=0;row<512;row++){
      const y=Math.abs(s.y-row/512)
      const strength=Math.exp(-1.4*(Math.min(y,1-y)/s.len)**2)*(.46+rnd()*.54)
      if(strength<.01)continue
      const mid=s.x*256+(rnd()-.5)*8
      for(let x=Math.max(0,Math.floor(mid-s.width*550));x<=Math.min(255,mid+s.width*550);x++){
        const spec=strength*Math.exp(-((x-mid)**2)/(s.width*256)**2)
        for(let c=0;c<3;c++)lights[(row*256+x)*3+c]+=spec*s.tint[c]
      }
    }
  }
  const roughField=octave(11,23,rnd),stain=octave(29,47,rnd),gravel=octave(137,254,rnd)
  const wear=Float32Array.from({length:n},(_,x)=>{
    let a=0
    for(let l=0;l<lanes[id];l++) {
      const track=Math.abs((x/n*lanes[id]-l-.5))
      a+=Math.exp(-((track-.175)**2)/.0035)
    }
    return a*14+Math.max(0,Math.abs(x/n-.5)-.38)*98+rnd()*4
  })
  let t=0
  for(let y=0;y<h;y++){
    const v=y/h,phase=Math.sin(v*Math.PI*6)*.015
    const aggregate=(rnd()-.5)*5
    for(let x=0;x<n;x++,t+=4){
      const u=x/n
      const a=rnd()-.5,b=rnd()-.5
      const fragments=gravel(u,v),spots=stain(u,v),swell=roughField(u,v)
      const mottled=.58*swell+.24*spots+.13*fragments+.05*a
      const pool=clamp((mottled+.025)*4.6)
      const verge=clamp((Math.abs(u-.5)-.371+mottled*.057)*10)
      const climate=verge*(ice?97:id===7?24:id===1?31:id===5?37:0)
      const frozen=ice?(1-pool)*19:0
      const edge=clamp((Math.abs(u-.5)-.45)*22)
      const grooved=id===4&&y%(h/8)<3
      const p=aggregate+32*a+12*b+10*fragments+(wet||ice?14:8)*mottled-wear[x]*.73+frozen
        -edge*(wet?8:16)-(grooved?27:0)
      const smooth=wet?1-pool*.86:ice?.55:1
      for(let c=0;c<3;c++)base[t+c]=clamp(palette[c]+p+(ice?climate:climate*(1-c*.32))-(wet?pool*9:0),3,255)
      norm[t]=127+(a*55+fragments*12)*smooth
      norm[t+1]=127+(b*57+fragments*20)*smooth
      norm[t+2]=252
      const finish=wet?136-pool*104:ice?151-pool*77:stones?173+spots*32:190+spots*23
      rma[t]=rma[t+1]=rma[t+2]=clamp(finish+a*47*smooth-wear[x]*1.35+verge*24,26,255)
      if(stones){
        // Uneven Istrian stone pavers. The staggered mortar and rounded
        // bevels are encoded into both height gradients and albedo.
        const row=Math.floor(v*119),sx=u*29+(row%2)*.5,sy=v*119
        const a=sx-Math.floor(sx)-.5,b=sy-row-.5
        const edge=Math.max(Math.abs(a),Math.abs(b))+.016*fragments
        const separation=clamp((edge-.457)*28)
        const tint=Math.sin(row*73+Math.floor(sx)*437)*10
        for(let c=0;c<3;c++)base[t+c]=clamp(base[t+c]+tint-31*separation,4,255)
        if(edge>.42){
          norm[t]+=Math.sign(a)*clamp((Math.abs(a)-.419)*12)*52
          norm[t+1]+=Math.sign(b)*clamp((Math.abs(b)-.419)*12)*43
        }
      }
      if(wet){
        const i=(Math.floor(512*v)*256+clamp(Math.floor((u+b*.012+phase)*256),0,255))*3
        for(let c=0;c<3;c++)glow[t+c]=Math.min(255,lights[i+c]*(.18+pool*.92)*(.78+.58*a))
        glow[t+3]=255
      }
      base[t+3]=rma[t+3]=norm[t+3]=255
    }
  }
  if(!stones&&!ice){
    // Saw-cut repairs follow the lanes. Shoulders have a narrow band of
    // darker bitumen, while the interior has a newer, coarser aggregate.
    for(let j=0;j<9;j++){
      const w=n*(.024+.11*rnd()),len=h*(.016+.072*rnd())
      const cx=n*(.05+.9*rnd()),cy=h*rnd(),tilt=(rnd()-.5)*.14
      const shade=.68+.44*rnd()
      for(let b=0;b<len;b++)for(let a=0;a<w;a++){
        const x=Math.floor(cx+a+b*tilt+n)%n,y=Math.floor(cy+b+h)%h
        const i=4*(y*n+x)
        const dist=Math.min(a,w-a,b,len-b)+rnd()*2-1
        if(dist<0)continue
        const edge=dist<n*.0028,noise=(rnd()-.5)*19
        for(let c=0;c<3;c++)base[i+c]=clamp(base[i+c]*(edge?.57:shade)+noise,3,255)
        norm[i]+=edge?Math.sign(w*.5-a)*31:noise*1.82
        rma[i+1]=edge?78:clamp(rma[i+1]*.91+noise,18,245)
      }
    }
  }
  // Irregular tar repairs and exposed aggregate around their edges.
  if(!stones)for(let k=0;k<32;k++){
    let x=rnd()*n,y=rnd()*h,angle=rnd()*Math.PI*2
    for(let j=0,count=n*(.05+rnd()*.21);j<count;j++){
      angle+=(rnd()-.5)*.48
      x+=Math.cos(angle);y+=Math.sin(angle)
      const i=((Math.floor(y+h)%h)*n+Math.floor(x+n)%n)*4
      for(let c=0;c<3;c++)base[i+c]*=ice?.87:.53
      norm[i+1]=85;rma[i+1]=97
    }
  }
  const tex=maps.map((data,i)=>{
    const t=new T.DataTexture(data,n,h,T.RGBAFormat)
    if(i===0||i===3)t.colorSpace=T.SRGBColorSpace
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=q===0?4:8;t.generateMipmaps=true
    t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.needsUpdate=true
    return t
  })
  const asphalt=new MeshStandardNodeMaterial({
    map:tex[0],normalMap:tex[2],roughnessMap:tex[1],roughness:1,metalness:wet?.21:ice?.14:.045,
    emissiveMap:tex[3]??null,emissive:wet?0xffffff:0,emissiveIntensity:.82,vertexColors:true
  })
  // Multi-scale, independent of lane width and road-space UVs. World-space
  // sampling means cut-throughs meet the same mineral field as the main road.
  asphalt.grainMap=granite(rnd,q)
  const world=positionWorld.xz
  const chip=texture(asphalt.grainMap,world.mul(.358)).r
  const large=texture(asphalt.grainMap,world.mul(.0215)).g
  const close=positionWorld.distance(cameraPosition).smoothstep(6,38).oneMinus()
  const response=chip.sub(.48).mul(.6).mul(close).add(large.sub(.45).mul(.24)).add(1)
  asphalt.colorNode=texture(tex[0]).rgb.mul(response)
  asphalt.roughnessNode=texture(tex[1]).g.add(chip.sub(.48).mul(.19)).add(large.sub(.45).mul(.095)).clamp(.085,1)
  return asphalt
}

function graphics(id) {
  const accent='#'+sideColors[id].toString(16).padStart(6,'0')
  const sign=(w,h,draw)=>new T.MeshBasicMaterial({map:paint(w,h,draw),toneMapped:false,side:T.DoubleSide})
  const banner=sign(1024,144,(g,w,h)=>{
    g.fillStyle='#0a1421';g.fillRect(0,0,w,h)
    g.font='italic 800 114px "Barlow Condensed",sans-serif';g.textAlign='right';g.fillStyle='#fff';g.fillText('APEX',w/2,113)
    g.textAlign='left';g.fillStyle='#dbff2c';g.fillText('RUSH',w/2,113)
    for(let i=0;i<4;i++)for(const s of [-1,1]){
      g.fillStyle=i===3?'#d5ff29':accent
      g.setTransform(s,0,0,1,s<0?w:0,0)
      g.beginPath();g.moveTo(i*42,10);g.lineTo(i*42+44,72);g.lineTo(i*42,134);g.lineTo(i*42+25,134);g.lineTo(i*42+69,72);g.lineTo(i*42+25,10);g.fill()
    }
  })
  function arrow(direction,shortcut=false) {
    return sign(512,192,(g,w,h)=>{
      g.fillStyle=shortcut?'#063541':'#10161d';g.fillRect(0,0,w,h)
      g.fillStyle=shortcut==='charge'?'#4effed':shortcut?'#c1fc45':'#e3fc45'
      g.fillRect(0,0,w,6);g.fillRect(0,h-6,w,6)
      if(shortcut){
        g.font='italic 800 87px "Barlow Condensed",sans-serif';g.textAlign='center'
        g.fillText(shortcut==='charge'?'NITRO':'CUT',direction<0?344:168,128)
      }
      if(direction<0)g.setTransform(-1,0,0,1,w,0)
      for(let i=0;i<(shortcut?1:3);i++){
        const x=shortcut?344:27+i*160
        g.beginPath();g.moveTo(x,21);g.lineTo(x+68,21);g.lineTo(x+147,96);g.lineTo(x+68,171)
        g.lineTo(x,171);g.lineTo(x+79,96);g.fill()
      }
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
      g.fillStyle='#0c1925';g.fillRect(60,445,392,130);g.fillStyle='#55fff5';g.font='italic 800 110px "Barlow Condensed",sans-serif';g.textAlign='center';g.fillText('360°',256,548)
    }
  }))
  return {banner,ramp,arrows:[arrow(-1),arrow(1)],cuts:[arrow(-1,true),arrow(1,true)],charge:[arrow(-1,'charge'),arrow(1,'charge')]}
}

export async function createRoad(scene,track,quality=1,inTunnel=()=>0){
  const {id,width,length,forks,ramps}=track,half=width/2
  const loader=new GLTFLoader()
  const assets=Promise.all([loader.loadAsync('/gate.glb'),loader.loadAsync('/light.glb')])
  const group=new T.Group();group.name='Raceway';scene.add(group)
  const asphalt=paving(id,quality),art=graphics(id)
  // Block baked city reflections under the roof while retaining live reflections
  // from the overhead fixtures. Interpolate at the portals in road coordinates.
  const cityGlow=id===0?texture(asphalt.emissiveMap).rgb.mul(attribute('outdoor','float')):null
  if(cityGlow)asphalt.emissiveNode=cityGlow.mul(.82)
  // A tangent-plane reflection probe follows the player's local grade.
  // Fade into the roughness atlas before distant road sections change slope.
  let mirror
  if((id===0||id===2)&&quality>0){
    mirror=reflector({resolutionScale:quality===2?.65:.4,generateMipmaps:true,bounces:false})
    mirror.uvNode=mirror.uvNode.add(texture(asphalt.normalMap).rg.sub(.5).mul(vec2(.018,.088)))
    group.add(mirror.target)
    const pool=texture(asphalt.roughnessMap).g.mul(-2.85).add(1.42).clamp(.07,.82)
    const falloff=positionWorld.distance(cameraPosition).smoothstep(9,52).oneMinus()
    const fresnel=normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().saturate().oneMinus().pow(5)
    const reflection=mirror.level(1.65).rgb.mul(pool).mul(falloff).mul(fresnel.mul(.86).add(.035)).mul(id===0?.88:.59)
    asphalt.emissiveNode=cityGlow?reflection.add(cityGlow.mul(.55)):reflection
  }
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
  const concrete=new T.MeshStandardMaterial({vertexColors:true,map:cement,bumpMap:cement,bumpScale:.024,roughness:.89,metalness:.025,side:T.DoubleSide})
  const metal=new MeshStandardNodeMaterial({vertexColors:true,roughness:.32,metalness:.77,side:T.DoubleSide})
  // Zinc mottling and oxidation in world space, continuous across rail sections.
  const zinc=texture(asphalt.grainMap,vec2(positionWorld.x.add(positionWorld.z.mul(.67)),positionWorld.y.mul(3).add(positionWorld.z.mul(.11))))
  const dirt=texture(asphalt.grainMap,positionWorld.xz.mul(.19)).g
  metal.colorNode=vec3(zinc.r.mul(.32).add(.71)).mul(dirt.mul(.29).add(.76))
  metal.roughnessNode=zinc.g.mul(.27).add(dirt.mul(.13)).add(id===0?.15:.23)
  const paintMat=new MeshStandardNodeMaterial({vertexColors:true,roughness:.56,metalness:.02,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,alphaTest:.27})
  const grain=texture(asphalt.grainMap,positionWorld.xz.mul(.79))
  const speck=texture(asphalt.grainMap,positionWorld.xz.mul(.123)).g
  const fringe=uv().x.sub(.5).abs().smoothstep(.26,.5)
  const wear=grain.b.mul(.74).add(speck.mul(.57)).sub(fringe.mul(.18))
  paintMat.colorNode=vec3(wear.mul(.53).add(.42))
  paintMat.opacityNode=wear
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
    if(mat===asphalt&&cityGlow){
      const a=1-inTunnel(d),b=1-inTunnel(d+pitch)
      data.outdoor.push(a,a,b,b)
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

  const [{scene:arch},{scene:bulb}]=await assets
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
  if(id===3)for(let d=0;d<length;d+=3){
    const a=anchor(d)
    for(const s of [-1,1])model(post,matte,a,s*(boundary(a,s)+.23),.53,0,.117,.48,.117,0x483732)
  }
  for(const d of [0,45]){
    const a=anchor(d),root=arch.clone(true)
    root.position.copy(a.pos);root.rotation.y=Math.atan2(-a.right.z,a.right.x)
    const scale=(half+.57)/10.7
    root.scale.x=scale;group.add(root)
    root.traverse(o=>{if(o.isMesh)o.receiveShadow=true})
    model(plane,art.banner,a,0,7.49,.81,10.9*scale,1.57,1)
    model(plane,art.banner,a,0,7.49,.42,10.9*scale,1.57,1,0xffffff,Math.PI)
  }
  for(let k=0;k<3;k++){
    const a=anchor(k*.55),b=anchor((k+1)*.55)
    for(let j=0;j<32;j++){
      strip(paintMat,a,b,-half+j*width/32,-half+(j+1)*width/32,.024,(k+j)%2?0xe6e7e3:0x101a26)
    }
  }
  for(let i=1;i<=5;i++){
    const d=i*5.5,x=[0,.44,-.48,.16,-.23,.56][i]*half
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
  for(let d=0;d<length;d+=4.5){
    const a=anchor(d)
    for(const s of [-1,1]){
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
    if(d%18===0&&Math.abs(track.curvature(d))>.0075){
      const s=-Math.sign(track.curvature(d)),x=s*(boundary(a,s)+.49)
      model(post,steel,a,x,.99,0,.14,2.14,.14,0x414751)
      model(plane,art.arrows[s===1?0:1],a,x,1.88,.14,3.62,1.35,1,0xffffff,-s*.48)
    }
  }
  const spacing=[26,76,65,32,38,32,56,50][id]
  const fixtures=[]
  bulb.traverse(o=>{if(o.isMesh)fixtures.push(o)})
  for(let d=14;d<length-8;d+=spacing){
    if(inTunnel(d)>0||Math.abs(d-45)<6)continue
    const a=anchor(d)
    for(const s of [-1,1]){
      if(!urban&&s!==(Math.floor(d/spacing)%2?-1:1))continue
      const x=s*(boundary(a,s)+.58),y=id===3?5.1:7.25
      model(post,steel,a,x,y*.5,0,.205,y,.205,0x677384)
      model(post,matte,a,x,.72,0,.345,1.52,.345,0x323b44)
      model(cube,steel,a,x-s*.98,y-.11,0,2.13,.14,.15,0x748292)
      model(cube,steel,a,x-s*.49,y-.55,0,1.35,.085,.085,0x788897,0,-s*.72)
      for(const fixture of fixtures)model(fixture.geometry,fixture.material,a,x-s*2.55,y-.15,0,1,1,1)
    }
  }
  const renderGroups=[]
  // Plain road surface for the car probe, without the wet-road mirror pass.
  const reflectedRoad=new T.MeshBasicMaterial({color:id===0?0x161b2a:0x45484b})
  for(const {mat,chunk,verts,idx,rgb,uv,outdoor} of batches.values()){
    const g=new T.BufferGeometry()
    g.setIndex(idx)
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    if(outdoor.length)g.setAttribute('outdoor',new T.Float32BufferAttribute(outdoor,1))
    if(rgb.length)g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.computeVertexNormals()
    const mesh=new T.Mesh(g,mat);mesh.receiveShadow=true;group.add(mesh)
    if(quality&&mat===asphalt){
      const surface=new T.Mesh(g,reflectedRoad)
      surface.layers.set(2)
      mesh.add(surface)
    }
    renderGroups.push({mesh,d:(chunk+.5)*length/chunks})
  }
  for(const p of parts.values()){
    p.mesh=new T.InstancedMesh(p.geo,p.mat,p.items.length)
    p.mesh.frustumCulled=false
    p.mesh.receiveShadow=quality>0&&!p.mat.isMeshBasicMaterial
    p.mesh.castShadow=quality>0&&p.geo===post
    p.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    group.add(p.mesh)
    p.items.forEach((item,i)=>p.mesh.setColorAt(i,item.c))
  }
  let previous=-Infinity
  function update(dt,time,d){
    if(mirror){
      const a=track.sample(d)
      mirror.target.position.copy(a.pos)
      mirror.target.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),a.right.cross(a.forward).normalize())
    }
    if(Math.abs(d-previous)<16)return
    previous=d
    const near=[220,360,510][quality]
    const current=((d%length)+length)%length
    for(const item of renderGroups){
      const delta=(item.d-current+length)%length
      item.mesh.visible=delta<near+length/chunks*.5+70||delta>length-115-length/chunks*.5
    }
    for(const {mesh,items} of parts.values()){
      let n=0
      for(const item of items){
        const delta=(item.d-current+length)%length
        if(delta>near&&delta<length-85)continue
        mesh.setMatrixAt(n,item.m)
        mesh.setColorAt(n++,item.c)
      }
      mesh.count=n;mesh.visible=n>0
      mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true
    }
  }
  update(0,0,0)
  return {group,update,dispose(){mirror?.dispose()}}
}
