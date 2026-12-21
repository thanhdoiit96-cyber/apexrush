import * as T from 'three'
import {exhaustJets} from './nitro.js'
import {openWindscreen} from './driver.js'
import {rearLights} from './tailLights.js'
import {gt3} from './gt3.js'
import {revuelto} from './revuelto.js'
import {challenger,gemera,roadster,sto} from './performanceCars.js'
import {senna} from './senna.js'
import {supra} from './supra.js'
import {valkyrie} from './valkyrie.js'
import {zproto} from './zproto.js'
import {m4} from './m4.js'
import {collectCars} from './collectCars.js'
import {finishConcept,finishPlate} from './conceptFinish.js'
import {vinfast} from './vinfast.js'
import {bodyDetail} from './bodyDetail.js'
import {cabinDetail} from './cabinDetail.js'
import {finishPanels} from './bodyFinish.js'
import {wheelSurfaces} from './wheelSurfaces.js'
import {fleet,assemble,templateFor} from './fleet.js'
import {MeshPhysicalNodeMaterial} from 'three/webgpu'
import {uniform,texture,vec2,mix as blend,positionLocal} from 'three/tsl'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import {suspension,createDamage} from './vehicleRig.js'
import {garageKeys} from './career.js'

let engineAssembly
export function installEngine(template){
  engineAssembly=template
}

// Track, overhangs, glasshouse and wheelbase vary independently of performance.
const definitions = [
  senna,
  zproto,
  challenger,
  supra,
  valkyrie,
  gemera,
  roadster,
  sto,
  ...fleet,...vinfast,gt3,revuelto,...collectCars,m4
]
const byKey=new Map(definitions.map(spec=>[spec.key,spec]))
if(byKey.size!==definitions.length||new Set(garageKeys).size!==garageKeys.length||garageKeys.length!==definitions.length)
  throw Error('Duplicate or unregistered vehicle in garage')
export const cars=garageKeys.map(key=>{
  const spec=byKey.get(key)
  if(!spec)throw Error('Missing garage vehicle '+key)
  return spec
})
const {sin,cos,PI,sqrt,abs,max,min,pow}=Math
const vec=(...args)=>new T.Vector3(...args)
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>min(1,max(0,x))
function curve(knots) {
  // Piecewise cubic Hermite interpolation with limited slopes at local extrema.
  const d=knots.slice(1).map(([x,y],i)=>(y-knots[i][1])/(x-knots[i][0]))
  const slope=knots.map((_,i)=>i===0?d[0]:i===d.length?d[i-1]:d[i]*d[i-1]<0?0:2*d[i]*d[i-1]/(d[i]+d[i-1]||1))
  return x=>{
    let i=0
    while (i<knots.length-2 && knots[i+1][0]<x) i++
    const [x0,y0]=knots[i],[x1,y1]=knots[i+1],h=x1-x0,t=clamp((x-x0)/h)
    return mix(y0,y1,t*t*(3-2*t))+t*(1-t)*h*((1-t)*slope[i]-t*slope[i+1])
  }
}

function pixels(n,fn,srgb=false) {
  const data=new Uint8Array(n*n*4)
  for(let i=0;i<n*n;i++) data.set([...fn(i%n,Math.floor(i/n)),255],i*4)
  const tex=new T.DataTexture(data,n,n)
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipMapLinearFilter
  tex.generateMipmaps=true
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  if(srgb) tex.colorSpace=T.SRGBColorSpace
  tex.needsUpdate=true
  return tex
}
function surfaceMaps(){
  let seed=417
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  // Fine orange peel under the clear coat, sparse mineral flecks and hairline
  // polishing marks. Use the same seeded field for normals and gloss.
  const n=256,grain=new Float32Array(n*n)
  for(let i=0;i<grain.length;i++)grain[i]=random()*.47
  for(let i=0;i<64;i++){
    const x=random()*n,y=random()*n,angle=random()*6.28
    for(let j=0;j<6+random()*38;j++){
      const X=Math.round(x+j*cos(angle))&255,Y=Math.round(y+j*sin(angle))&255
      grain[Y*n+X]-=.42
    }
  }
  const at=(x,y)=>grain[(y&255)*n+(x&255)]
  const micro=pixels(n,(x,y)=>[128+71*(at(x+1,y)-at(x-1,y)),128+71*(at(x,y+1)-at(x,y-1)),250])
  const finish=pixels(n,(x,y)=>[255,Math.max(116,191+109*at(x,y)),228+random()*26])
  const twill=pixels(128,(x,y)=>{
    const a=x+y,b=x-y
    const across=((Math.floor(a/8)+Math.floor(b/8))&3)<2
    const fiber=across?a:b
    return [128+26*sin(fiber*PI/4),128+(across?1:-1)*27*sin(fiber*PI/4),250]
  })
  const weave=pixels(64,(x,y)=>{
    const warp=(Math.floor(x/4)+Math.floor(y/4))%4<2
    const v=warp?36+8*(x%4):17+4*(y%4)
    return [v,v+2,v+5]
  },true)
  const grille=pixels(64,(x,y)=>{
    const dx=((x+(Math.floor(y/8)%2)*4)%8)-3.5,dy=(y%8)-3.5
    const v=(dx*dx+dy*dy)<10?5:54+dy*5
    return [v,v+1,v+2]
  },true)
  const optics=pixels(128,(x,y)=>{
    const dx=x%16-7.5,dy=y%16-7.5
    const cell=dx*dx+dy*dy
    const v=cell<22?255:cell<52?191:cell<65?141:71
    return [v,v,v]
  })
  for(const tex of [weave,twill])tex.repeat.set(4,4)
  for(const tex of [micro,finish,weave,grille,twill,optics])tex.anisotropy=8
  return {micro,finish,weave,grille,twill,optics}
}
let maps

// Builder emits indexed grids then batches static parts by material.
// Indices wind along the first parameter then the second.
function build(group) {
  const batches=new Map()
  function add(mat,g,pos=[0,0,0],rot=[0,0,0]){
    if(!batches.has(mat)) batches.set(mat,[])
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot))).translate(...pos)
    if(!g.index) g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i))
    batches.get(mat).push(g)
  }
  function grid(mat,m,n,fn,uv=[1,1],invert=false){
    const p=[],a=[],idx=[]
    for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
      const u=i/m,v=j/n
      p.push(...fn(u,v));a.push(u*uv[0],v*uv[1])
      if(i<m&&j<n){
        const q=j*(m+1)+i,r=q+m+1
        idx.push(...(invert?[q,r,q+1,r,r+1,q+1]:[q,q+1,r,r,q+1,r+1]))
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(a,2))
    g.setIndex(idx);g.computeVertexNormals()
    add(mat,g)
  }
  function bar(mat,p,q,r,seg=8) {
    const a=vec(...p),b=vec(...q),g=new T.CylinderGeometry(r,r,a.distanceTo(b),seg)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),b.clone().sub(a).normalize()))
    add(mat,g,a.lerp(b,.5).toArray())
  }
  function tube(mat,pts,r,segments=24,sides=6) {
    add(mat,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>vec(...p))),segments,r,sides))
  }
  function box(mat,p,size,rot) {add(mat,new T.BoxGeometry(...size),p,rot)}
  function batch(){
    for(const [mat,parts] of batches){
      const geo=mergeGeometries(parts)
      const mesh=new T.Mesh(geo,mat)
      mesh.castShadow=mesh.receiveShadow=true
      mesh.name=mat.name
      group.add(mesh)
      for(const part of parts)part.dispose()
    }
    batches.clear()
  }
  return {add,bar,grid,box,tube,batch}
}
function standard(name,color,metalness,roughness,extra={}) {
  const mat=new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,...extra})
  mat.name=name
  return mat
}
const seq=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))

// Rear plate width, height, position, tilt, accent, then exhaust bore in metres.
const exhaustTrim={
 modelx:{plate:[.353,.147,.842,2.489,-.22,'#1a589e']},
 vf9:{plate:[.55,.109,.938,2.525,0,'#0c8595']},
 luxa:{plate:[.323,.15,.568,2.432,-.35,'#b11024'],radius:.026,back:2.30},
 vf3:{plate:[.298,.161,.46,1.558,-.194,'#f7b400']},
 p1gtr:{plate:[.29,.081,.295,2.078,-.14,'#ffc31b'],radius:.055,back:2.062},
 gtr20:{plate:[.387,.116,.609,2.267,0,'#366bea'],radius:.053,back:2.195},
 sto:{plate:[.334,.085,.455,2.191,-.1,'#ff730e'],radius:.046,back:2.139},
 sian:{plate:[.361,.108,.566,2.385,-.15,'#b37e3e'],radius:.063,back:2.335},
 challenger:{plate:[.323,.142,.481,2.478,-.18,'#e41c2a'],radius:.032,back:2.402},
 gemera:{plate:[.362,.102,.501,2.448,.205,'#37acc3'],radius:.039,back:1.607},
 roadster:{plate:[.368,.105,.587,2.237,-.23,'#c61b31']},
 senna:{plate:[.296,.114,.386,2.32,-.17,'#ff5400'],radius:.028,back:2.241},
 supra:{plate:[.337,.106,.6,2.106,-.321,'#ed2838'],radius:.045,back:2.079},
 m4g82:{plate:[.454,.113,.805,2.265,-.255,'#258ce2'],radius:.037,back:2.31},
 c8:{plate:[.37,.099,.683,2.268,-.21,'#cf1429'],radius:.043,back:2.057},
 revuelto:{plate:[.407,.086,.357,2.364,.525,'#ff5812'],radius:.029,back:2.307},
 zproto:{plate:[.355,.111,.494,2.18,-.09,'#f3c30a'],radius:.044,back:2.126}
}
export function createCar(index=0,options={},low=false,course=-1,rivalWheel=null){
  const spec=cars[index]??cars[0],{length,width,axles,roof,cabin,rise,bulge,tail}=spec
  if(spec.key)options={color:spec.color,spoiler:spec.spoiler,livery:spec.livery,caliper:spec.caliper,finish:['zproto','c8','luxa','vf9'].includes(spec.key)?'pearl':'metallic',...options}
  const {color='#ff5708',finish='metallic',livery=false,wheels=0,spoiler=false,caliper='#ef3026',flame='#3cd9ff'}=options
  const root=new T.Group(),body=new T.Group(),wheelsData=[],jets=[]
  root.name=spec.name;body.name='Sprung chassis';root.add(body)
  const builder=build(body)
  const {add,grid,tube,bar,box,batch}=builder
  const L=length/2,W=width/2,R=index===2?.352:.339
  const lm=index===7,muscle=index===2,track=lm,concept=index===5,electric=spec.type==='Electric'
  const vesper=lm,hasEngine=vesper&&!low&&!!engineAssembly
  const N=low?40:140,K=low?9:30
  const matte=finish==='matte',pearl=finish==='pearl'
  if(!low) maps??=surfaceMaps()
  const raceFinish=course>=0&&!low
  const Finish=raceFinish?MeshPhysicalNodeMaterial:T.MeshPhysicalMaterial
  const paint=new Finish({
    color,metalness:matte?.24:pearl?.34:.59,roughness:matte?.59:pearl?.315:.37,
    clearcoat:matte?.16:1,clearcoatRoughness:matte?.42:pearl?.105:.078,
    iridescence:pearl?.22:0,iridescenceIOR:1.38,
    iridescenceThicknessMinimum:270,iridescenceThicknessMaximum:410,
    side:T.DoubleSide,
    ...(!low?{normalMap:maps.micro,normalScale:new T.Vector2(.16,.16),clearcoatNormalMap:maps.micro,clearcoatNormalScale:new T.Vector2(.018,.018),roughnessMap:maps.finish,metalnessMap:maps.finish}:{}),
  })
  paint.name='Coachwork'
  const residue=uniform(0)
  const dusty=course===1||course===5, salt=course===2||course===7
  if(raceFinish){
    const tint=uniform(new T.Color(dusty?0x997455:salt?0xb8c1ca:0x554d47))
    const p=positionLocal
    const uv=vec2(p.x.add(p.z.mul(.82)),p.y.add(p.z.mul(.12)))
    const mottling=texture(maps.micro,uv.mul(vec2(.113,.21))).r.sub(.44).mul(7)
    const grit=texture(maps.micro,uv.mul(.89)).g.sub(.44).mul(8)
    const mask=p.y.smoothstep(.14,.75).oneMinus().mul(mottling.add(grit)).mul(residue).clamp(0,.68)
    paint.colorNode=blend(uniform(paint.color),tint,mask)
  }
  const glass=new Finish({name:spec.key?'Tinted canopy':'Smoked glass',
    color:low?0x101b23:0x10212b,metalness:.09,roughness:.083,ior:1.62,
    clearcoat:.85,clearcoatRoughness:.065,side:T.DoubleSide,forceSinglePass:true,
    transparent:!low,depthWrite:low,opacity:low?1:spec.suv?.38:spec.key?.6:.54})
  const black=standard('Obsidian trim',0x101318,.21,.39)
  const carbon=low?black:new T.MeshPhysicalMaterial({color:0xb4b7ba,metalness:.29,roughness:.38,side:T.DoubleSide,
    map:maps.weave,normalMap:maps.twill,normalScale:new T.Vector2(.16,.16),clearcoat:.53,clearcoatRoughness:.21})
  if(!low)carbon.name='Carbon twill'
  const lining=low?black:standard('Duct lining',0x06070a,.05,.84,{envMapIntensity:.18})
  const alloy=low?black:standard('Anodised graphite',0x475058,.74,.35,{roughnessMap:maps.finish})
  const mesh=low?black:standard('Perforated grille',0xd3d3d3,.33,.46,{map:maps.grille})
  const chrome=standard('Alloy',0xc8ced4,.94,.16)
  const rubber=low?black:standard('Tread',0x121419,.04,.72,{normalMap:maps.micro,normalScale:new T.Vector2(.25,.25)})
  const emissiveMap=low?null:maps.optics
  const white=standard('Headlamps',0xc2d5eb,.32,.14,{emissive:0xc5e2ff,emissiveIntensity:3.3,emissiveMap})
  const red=standard('Tail LEDs',0x45010a,.32,.16,{emissive:0xff0006,emissiveIntensity:.96,emissiveMap})
  if(spec.key){
    const wheelMat=standard('Forged rims',[spec.rim,0x282e3a,0xd3aa62][wheels]??spec.rim,.81,.26)
    const rotor=standard('Ventilated rotor',0x504e49,.69,.42)
    const template=templateFor(spec,low)
    if(!template)throw Error('Missing geometry for '+spec.name)
    const vent=standard('Perforated intake',0x595d65,.47,.53,low?{}:{map:maps.grille})
    const rig=assemble(template,spec,root,body,low,options,{
      Paint:paint,Void:vent,Graphite:alloy,Lining:lining,Glass:glass,Rim:wheelMat,Rotor:rotor,Rubber:rubber,Carbon:carbon,
      White:white,Red:red,Caliper:standard('Caliper',caliper,.34,.26)
    },rivalWheel)
    if(exhaustTrim[spec.key]){
      const {plate:[w,h,y,z,tilt,accent],radius,back}=exhaustTrim[spec.key]
      const plate=new T.Mesh(new T.BoxGeometry(w,h,.011),standard('Rear plate',0xffffff,.13,.31))
      plate.rotation.x=tilt
      plate.position.set(0,y,z)
      plate.name='Rear plate'
      finishPlate(plate,accent)
      plate.material.emissive.setHex(0xffffff)
      plate.material.emissiveIntensity=.53
      plate.material.emissiveMap=plate.material.map
      body.add(plate)
      if(spec.key==='vf9'){
        const front=plate.clone()
        front.name='Front plate'
        front.rotation.y=Math.PI
        front.position.set(0,.595,-2.535)
        body.add(front)
      }
      const bores=spec===revuelto?[-.226,-.163,-.10,.10,.163,.226].map(x=>[x,.72]):spec.ports
      for(const [x,y] of bores){
        const baffle=new T.Mesh(new T.CircleGeometry(radius,low?12:32),lining)
        baffle.position.set(x,y,back)
        baffle.name='Exhaust bore'
        body.add(baffle)
      }
      const detailedCabin=spec.suv||spec.key==='luxa'||spec.key==='p1gtr'||spec.key==='gtr20'||spec===sto||spec.key==='sian'||spec===roadster||spec===gemera||spec===senna||spec===m4||spec===supra
      glass.opacity=low?1:detailedCabin?.44:.966
      if(spec.credit){
        glass.color.setHex(0x0b1420)
        glass.metalness=.30
        glass.roughness=.114
      }
      if(!low&&!matte){
        paint.roughness=pearl?.28:.29
        paint.clearcoatRoughness=.065
        paint.normalScale.setScalar(spec===m4?.085:.046)
      }
      if(detailedCabin&&spec!==m4){
        glass.metalness=.14
        glass.clearcoatRoughness=.082
        if(!matte){
          paint.metalness=pearl?.32:.52
          paint.clearcoatRoughness=.073
        }
      }
      if(spec.key==='gtr20'&&!low)glass.opacity=.69
      if(spec===zproto){
        glass.roughness=.16
        glass.clearcoatRoughness=.13
        if(!matte){
          paint.metalness=pearl?.22:.48
          paint.iridescence=pearl?.12:0
          paint.clearcoatRoughness=.083
        }
      }
      if(rubber.map){
        rubber.color.setHex(0xe5e5e5)
        rubber.bumpMap=rubber.map
        rubber.bumpScale=.0014
        rubber.normalMap=null
      }
    }
    if(spec===valkyrie&&!low){
      glass.opacity=.52
      if(!matte){
        paint.roughness=pearl?.275:.305
        paint.clearcoatRoughness=.08
        paint.normalScale.setScalar(.067)
      }
    }
    if(spec===sto&&hasEngine){
      const engine=engineAssembly.clone(true)
      engine.name='STO V10'
      engine.position.set(0,.8,1.27)
      engine.scale.setScalar(.94)
      // Reuse the garage V10 with a new plenum badge and mounts. Keep
      // the badge on the engine so it moves with the crank vibration.
      const badge=build(engine)
      badge.box(alloy,[0,.141,.031],[.091,.005,.112])
      badge.box(carbon,[0,.144,.031],[.083,.002,.104])
      for(const [i,color] of [0x008746,0xeeeeef,0xce2637].entries()){
        badge.box(standard('Enamel',color,.23,.31),[(i-1)*.022,.146,.029],[.022,.002,.017])
      }
      for(const z of [-.008,.066])badge.box(chrome,[0,.146,z],[.064,.002,.002])
      badge.batch()
      body.add(engine)
      box(lining,[0,.618,1.27],[.935,.026,.96])
      for(const side of [-1,1]){
        box(carbon,[side*.461,.778,1.27],[.019,.31,.96])
        box(lining,[0,.749,1.27+side*.47],[.934,.261,.025])
        const crossbar=1.27+side*.411
        bar(carbon,[-.192,.876,crossbar],[.192,.876,crossbar],.022,20)
        for(const x of [-.18,.18]){
          bar(chrome,[x-.009,.876,crossbar],[x+.009,.876,crossbar],.024,16)
          bar(alloy,[x,.628,crossbar],[x,.876,crossbar],.014,12)
        }
        for(const end of [-1,1]){
          const z=1.27+end*.411
          bar(alloy,[side*.45,.866,z],[side*.17,.876,z],.019,16)
          bar(carbon,[side*.43,.882,z],[side*.43,.908,z],.054,24)
          bar(chrome,[side*.43,.909,z],[side*.43,.917,z],.018,6)
          tube(black,[[side*.435,.81,z],[side*.342,.829,z],[side*.29,.806,z-end*.131]],.018)
        }
        bar(carbon,[side*.426,.9,.86],[side*.15,.882,1.023],.017,16)
        bar(carbon,[side*.426,.9,1.68],[side*.15,.884,1.53],.017,16)
        bar(alloy,[side*.15,.882,1.023],[side*.15,.793,1.023],.014,12)
        bar(alloy,[side*.15,.884,1.53],[side*.15,.79,1.53],.014,12)
      }
      batch()
    }
    finishPanels(body,spec,paint,red,white,low)
    if(!low)wheelSurfaces(rig.wheels,spec.tires)
    // Open the cabin before capturing the undamaged geometry for restarts.
    if(raceFinish&&spec.key==='wedge')openWindscreen(body)
    if(spec.team)finishConcept(body,spec,rig.wheels,options,low,glass,wheelMat)
    for(const [x,y] of spec.ports)jets.push([x,y,L-(spec.tipInset??0),exhaustTrim[spec.key]?.radius])
    const car=animateCar({root,body,wheelsData:rig.wheels,R:spec.tires[0][1],low,wheelMat,wheels,spokeCount:spec.spokes,rotor,paint,
      flame,jets,length,width,red,white,raceFinish,residue,dusty,salt,electric,actuate:rig.actuate,contactY:spec.contactY})
    return {...car,openDoors:rig.openDoors}
  }
  const detail=bodyDetail(builder,{paint,carbon,black,white,chrome,mesh,alloy,lining},index,low)
  const stripe=standard('Race stripe',0xf1f2ec,.35,.24)
  const gold=lm?standard('Satin champagne',0xfbc967,.74,.26):null
  const half=curve([[-1,muscle?.88:concept?.62:.74],[-.955,.862],[-.87,.965],[axles[0],1],[-.045,.956-bulge],[axles[1],1.015],[.855,.996],[.961,.963],[1,muscle?.934:.876]])
  const deck=curve([[-1,.535+rise*1.8],[-.84,.63+rise*1.35],[axles[0],.68+rise],[-.34,.76+rise*.7],[.08,.751+rise*.62],[.63,tail+.017],[.89,tail+.036],[1,tail]])
  const shoulder=curve([[-1,.48+rise*1.7],[-.891,.64+rise*1.4],[axles[0],.796+rise*.68],[-.21,.699+rise],[.04,.704+rise],[.62,max(.815,tail+.06)],[.88,tail+.01],[1,tail-.042]])
  const well=t=>Math.min(...axles.map(a=>abs(t-a)*L))
  const arch=t=>{
    const d=well(t),r=R+.044
    if(d>=r+.028)return .157
    if(d>r)return mix(R,.157,(d-r)/.028)
    return R+sqrt(max(0,r*r-d*d))
  }
  // Keep the upper skin clear of the wheel openings, even on the low concept nose.
  const outer=t=>max(shoulder(t),arch(t)+.058)
  const top=(t,f,s=1,h=0)=>{
    const w=half(t)*W,k=abs(f)
    const crown=.026*(1-k*k)-.065*pow(k,14)
    const y=mix(deck(t),outer(t),k*k*(3-2*k))+crown
      -.022*Math.exp(-pow((k-.58)/.105,2))*(1-abs(t))
      +(vesper?.082:.032)*Math.exp(-pow((k-.823)/.154,2)-pow((t-.604)/.317,2))
      +(vesper?.062:.024)*Math.exp(-pow((k-.805)/.156,2)-pow((t+.656)/.257,2))
      +.025*Math.exp(-pow((k-.507)/.061,2)-pow((t+.8)/.198,2))
    return [s*w*f,y+h,L*t]
  }
  const side=(t,v,s,h=0)=>{
    const [x,y,z]=top(t,1,s)
    const relief=.042*sin(v*PI*2.06)*(.86-.42*abs(t))-.066*pow(sin(PI*v),2)*(1-abs(t))
    return [x+s*(h-.052*v+relief-.044*v**3*abs(t)**8),mix(y,arch(t),v),z]
  }
  const [front,back]=cabin
  const crown=curve([[front,deck(front)+.041],[mix(front,back,muscle?.32:.39),roof-.018],[mix(front,back,.52),roof],[mix(front,back,muscle?.73:.65),roof-.024],[back,deck(back)+(vesper?.142:.033)]])
  const pane=(t,f,s,h=0)=>{
    const u=(t-front)/(back-front),k=pow(max(0,sin(u*PI)),.62)
    const w=(muscle?.747:concept?.655:electric?.742:.69)-(muscle?.058:concept?.187:.105)*k
    const y=mix(crown(t),top(t,w)[1],.11*f*f)-.041*pow(f,8)*k
    return [s*w*W*f,y+h,t*L]
  }
  const sideWindow=(t,v,s,h=0)=>{
    const a=pane(t,1,s),b=top(t,.795,s,.009)
    return [mix(a[0],b[0],v)+s*(.012*sin(v*PI)+h),mix(a[1],b[1],v),t*L]
  }
  const buttress=(u,v,s,h=0)=>{
    const a=sideWindow(back,v,s,.012),b=top(.833,.635+.169*v,s,.003)
    const x=mix(a[0],b[0],u),z=mix(a[2],b[2],u)
    const y=top(z/L,abs(x)/(half(z/L)*W),s)[1]
    return [x,max(y+.005,mix(a[1],b[1],u)+.028*sin(PI*u))+h,z]
  }
  if(!low)cabinDetail(builder,{lining,black,alloy,chrome,carbon,paint},spec,index,pane,top)
  for(const s of [-1,1]){
    const hatch=t=>.537/half(t)/W
    if(!low){
      // Split the top skin at the window seals. Preserve UV scale across patches.
      const skin=(a,b,start)=>{
        if(b<=a)return
        grid(paint,Math.ceil((b-a)*N/2),Math.ceil((1-start)*K),
          (u,v)=>top(mix(a,b,u),mix(start,1,v),s),[2.5*(b-a),2*(1-start)],s<0)
      }
      skin(-1,front,0)
      skin(front,back,.795)
      skin(back,hasEngine?.528:1,0)
    }
    if(hasEngine){
      grid(paint,30,K,(u,v)=>{const t=mix(.528,.91,u);return top(t,mix(hatch(t),1,v),s)},[1,1],s<0)
      grid(paint,12,K,(u,v)=>top(mix(.91,1,u),v,s),[.5,2],s<0)
    }else if(low)grid(paint,N,K,(u,v)=>top(2*u-1,v,s),[5,2],s<0)
    grid(paint,N,low?5:18,(u,v)=>side(2*u-1,v,s),[6,1],s<0)
    grid(glass,N/2,low?5:12,(u,v)=>pane(mix(front,back,u),v,s),[2,1],s<0)
    grid(glass,N/2,5,(u,v)=>sideWindow(mix(front,back,u),v,s),[2,1],s<0)
    // Tapered windscreen surround and split roof.
    tube(concept?black:paint,seq(16,u=>pane(mix(front,back,u),1,s,.004)),low?.018:.021,low?16:32)
    tube(black,seq(16,u=>sideWindow(mix(front,back,u),1,s,.005)),.013,low?12:28)
    if(!concept) {
      grid(track?carbon:paint,10,6,(u,v)=>pane(mix(front,back,.365+u*(muscle?.34:.252)),v,s,.008),[2,1],s<0)
      grid(paint,16,7,(u,v)=>sideWindow(mix(front,back,.6+.399*u-.042*v*(1-u)),v,s,.013),[2,1],s<0)
      if(vesper){
        grid(paint,20,12,(u,v)=>buttress(u,v,s),[1,1],s<0)
        tube(carbon,seq(16,u=>buttress(u,0,s,.003)),.011,17)
        tube(black,seq(13,v=>sideWindow(mix(front,back,.6-.042*v),v,s,.018)),.007,17)
      }
      if(muscle||electric)grid(black,3,5,(u,v)=>sideWindow(mix(front,back,.48+.026*u+.061*v),v,s,.011),[1,1],s<0)
    }
    if(livery) {
      for(const [a,b] of [[-1,front],[back,hasEngine?.525:1]])if(a<b)
        grid(stripe,Math.ceil((b-a)*N/2),3,(u,v)=>top(mix(a,b,u),.036+v*.119,s,.005),[1,1],s<0)
      if(!concept)grid(stripe,10,2,(u,v)=>pane(mix(front,back,.365+u*(muscle?.34:.252)),.06+.2*v,s,.013),[1,1],s<0)
    }
    // Beltline sculpting and stepped side sill.
    const sillStart=axles[0]+(R+.084)/L,sillEnd=axles[1]-(R+.084)/L
    if(lm){
      // Scalloped race sills, twin front dive planes, and a tapered pinstripe
      // following the top of each fender.
      grid(carbon,42,8,(u,v)=>[s*(W*.936+.14*v+.024*sin(PI*u)),.118+.068*v**3+.091*u**7,mix(sillStart,sillEnd,u)*L],[6,1])
      grid(gold,48,4,(u,v)=>side(mix(sillStart,sillEnd,u),.827-.46*u**2+.103*v,s,.024),[4,1])
      for(let j=0;j<2;j++){
        const winglet=(u,v)=>{
          const z=-1+.144*u
          return [s*(half(z)*W-.092+.177*v),.196+.098*j+.108*u*u+.035*v,L*z-.046*(1-u)]
        }
        grid(carbon,22,6,winglet,[2,1])
        tube(gold,seq(16,u=>winglet(u,1)),.003,18)
      }
      for(const [a,b] of [[-1,-.32],[.38,.965]])grid(gold,48,3,(u,v)=>top(mix(a,b,u),.86-.123*sin(u*PI)+.032*v,s,.012),[4,1])
      for(let i=0;i<6;i++)grid(carbon,5,9,(u,v)=>top(-.753+.039*i+.027*u,.66+.22*v,s,.01+.022*(1-u)*sin(v*PI)),[1,2])
      grid(carbon,12,8,(u,v)=>[s*(.11+.066*u)*sin(v*PI*.5),roof+.016+.094*cos(v*PI*.5)*(1-.83*u),-.26+.54*u],[2,1])
      grid(black,2,8,(u,v)=>[s*.11*u*sin(v*PI*.5),roof+.016+.094*cos(v*PI*.5),-.26],[1,1])
    }
    grid(carbon,20,6,(u,v)=>[s*(half(mix(sillStart,sillEnd,u))*W-.052+.091*sin(v*PI)),.209-.11*v+.046*pow(2*u-1,4),L*mix(sillStart,sillEnd,u)],[3,1],s<0)
    if(!muscle&&!electric){
      detail.duct((u,v,d)=>{
        const z=mix(-.114+.226*v+.024*(2*v-1)**6,sillEnd-.029-.029*(2*v-1)**6,u)
        return side(z,.286+.552*v-.04*u,s,d+.015)
      },.56,.308,track?.067:.052,track?3:2)
    }
    if(!low){
      for(const t of axles) {
        const collar=(u,v)=>{
          const a=-.015+u*(PI+.03),r=R+.033+.026*v
          const z=t*L+r*cos(a)
          return [s*(half(z/L)*W-.048+.035*v),R+r*sin(a),z]
        }
        grid(paint,44,5,collar,[2,1],s<0)
        grid(black,36,3,(u,v)=>{
          const p=collar(u,.1)
          p[0]-=s*(.29*v+.011)
          return p
        },[2,1])
      }
      tube(black,seq(12,u=>side(mix(sillStart+.034,sillEnd-.092,u),.846,s,.004)),.004,18)
      for(const a of [sillStart+.034,sillEnd-.094]) tube(black,seq(12,v=>side(a+.041*sin(v*PI),.844*v,s,.004)),.004,14)
      tube(black,seq(9,v=>top(mix(-.95,front,v),.55+.086*v,s,.004)),.0045,14)
      // Wheel arch to bumper relief cut and wraparound corner reflectors.
      tube(black,seq(12,u=>side(.891+.057*u,u*.965,s,.003)),.004,14)
      tube(red,seq(9,u=>side(.9+.098*u,.183+.023*u,s,.006)),.008,12)
      grid(mesh,10,5,(u,v)=>side(.82+.074*u+.03*v,.39+.37*v,s,.005),[1.4,1],s<0)
      for(let i=0;i<3;i++)tube(carbon,seq(4,u=>side(.829+.073*u+.009*i,.432+.12*i,s,.012)),.011,7)
      tube(chrome,seq(4,u=>side(mix(.15,.207,u),.14,s,.014)),.011,8)
      const mx=half(-.29)*W
      bar(black,[s*(mx-.17),.797+rise,-.71],[s*(mx+.042),.877+rise,-.639],.028)
      add(paint,new T.SphereGeometry(1,20,10).scale(.143,.058,.097),[s*(mx+.057),.895+rise,-.651],[0,-s*.16,0])
      add(chrome,new T.SphereGeometry(1,14,7).scale(.112,.041,.019),[s*(mx+.057),.9+rise,-.574])
      if(track||concept) for(let i=0;i<4;i++){
        grid(carbon,3,5,(u,v)=>top(-.727+.045*i+.024*u,.656+.198*v,s,.006),[1,1],s<0)
      }
    }
  }
  box(black,[0,.199,0],[1.51,.142,length-.178])

  // The fascias return around the corners rather than ending at a plane.
  for(const end of [-1,1]){
    const rear=end===1
    const face=(f,v,h=0)=>{
      const [,y]=top(end,f)
      const edge=side(end,v,1)[0]
      return [f*edge,mix(y,.157,v),end*(L+h+(1-f*f)*(.05*sin(PI*v)-.019*v))]
    }
    if(!rear||!vesper)grid(paint,low?22:68,low?10:28,(u,v)=>{
      const f=u*2-1
      const recess=clamp((v-(rear?.435:.34))*10)*clamp((.965-v)*12)*clamp((1-abs(f))*7)
      return face(f,v,-.057*recess)
    },[3,1],rear)
    const inset=(mat,f0,f1,y,h,z,bend=0,tip=0)=>{
      grid(mat,low?10:32,3,(u,v)=>{
        const f=mix(f0,f1,u),k=pow(abs(u*2-1),4)
        return face(f,y+bend*f*f+h*(.5+(v-.5)*(1-tip*k)),z)
      },[max(1,(f1-f0)*4),1.3],rear)
    }
    if(rear&&vesper){
      // A chamfered tail panel with a recessed grille, blade brake lights
      // and cantilevered diffuser. The centre of the lens sits farther back
      // than the wheel arches, wrapping around both rear shoulders.
      const mask=standard('Red optical filters',0x360613,.52,.24,{emissive:0x47000b,emissiveIntensity:.19})
      const core=low?red:standard('Light guide',0xff4242,.03,.22,{emissive:0xff2521,emissiveIntensity:1.75})
      core.toneMapped=false
      const fascia=(f,v,h=0)=>{
        const r=abs(f),z=L+.076-.068*pow(r,3.4)+h
        const high=.788-.084*r**5
        return [.891*f*(1-.115*v*v),mix(high,.153,v),z+.027*sin(PI*v)]
      }
      grid(black,48,10,(u,v)=>fascia(2*u-1,v,.006),[5,1],true)
      // Broad shoulder returns with a raised lip and a continuous shut line.
      grid(paint,48,10,(u,v)=>{
        const f=u*2-1,a=top(1,f,1,.002),b=fascia(f,.101,.033)
        return [mix(a[0],b[0],v),mix(a[1],b[1],v)+.033*sin(PI*v),mix(a[2],b[2],v)+.031*sin(PI*v)]
      },[4,1],true)
      detail.tail(fascia,L,true)
      for(const s of [-1,1]){
        grid(paint,16,14,(u,v)=>{
          const a=side(1,v,s),b=fascia(s*(.987-.012*sin(v*PI)),v,.046)
          const r=u*u*(3-2*u)
          return [mix(a[0],b[0],r)+s*.03*sin(PI*u),mix(a[1],b[1],r),mix(a[2],b[2],u)]
        },[1,1],s<0)
        grid(paint,12,12,(u,v)=>fascia(s*(.853+.147*u-.062*sin(v*PI)),.354+.555*v,.05+.013*sin(u*PI)),[1,1],true)
        grid(paint,24,5,(u,v)=>fascia(s*(.174+.77*u),.402+.052*v-.054*u*u,.036+.032*sin(PI*v)),[3,1],true)
        grid(mask,24,6,(u,v)=>fascia(s*(.16+.805*u),.134+.208*v+.045*(1-u),.026),[3,1],true)
        const lens=(u,v,h=0)=>{
          const f=.132+.837*u
          return fascia(s*f,.17+.109*(1-u)**1.5+.05*v+.013*u*u,.041+h)
        }
        grid(red,32,4,(u,v)=>lens(u,v),[1,1],true)
        tube(core,seq(17,u=>lens(u,.44,.004)),.0054,22)
        grid(red,24,4,(u,v)=>fascia(s*mix(.485,.94,u),.327-.078*u+v*.026,.041),[2,1],true)
        if(!low){
          for(let j=0;j<19;j++){
            const t=j/19
            grid(mask,2,3,(u,v)=>lens(t+.005*u,v,.006),[1,1],true)
          }
          for(let i=0;i<5;i++){
            const f=.579+.075*i
            grid(red,3,3,(u,v)=>fascia(s*(f+.023*u+.034*v),.352-.047*f+.03*v,.042),[1,1],true)
          }
          tube(chrome,seq(12,u=>fascia(s*(.35+.55*u),.458-.045*u,.053)),.0036,15)
        }
        // Heat-stained jet shells, concentric chamfered lips, dark throats.
        const x=s*.563,y=.325,z=L+.192
        const shell=(angle,r,d)=>[x+r*cos(angle)*1.24,y+r*sin(angle),z+d]
        grid(carbon,32,6,(u,v)=>shell(2*PI*u,.124+.017*sin(PI*v),mix(-.137,-.018,v)),[4,1])
        grid(chrome,32,5,(u,v)=>shell(2*PI*u,mix(.103,.09,v),mix(-.064,.006,v)),[3,1])
        grid(black,32,5,(u,v)=>shell(2*PI*u,mix(.09,.081,v),mix(.006,-.031,v)),[3,1])
        add(lining,new T.CircleGeometry(.085,32).scale(1.24,1,1),[x,y,z-.03])
        if(!low){
          tube(chrome,seq(32,u=>shell(2*PI*u,.091,.007)),.005,40)
          tube(black,seq(32,u=>shell(2*PI*u,.117,-.009)),.009,40)
          for(let j=0;j<13;j++)bar(chrome,shell(j*PI*2/13,.081,-.034),shell(j*PI*2/13+.13,.076,-.022),.0027)
        }
        jets.push([x,y,z+.006])
        const hook=fascia(s*.066,.221,.054)
        bar(chrome,hook,fascia(0,.302,.059),.008)
        bar(chrome,fascia(s*.048,.227,.054),fascia(0,.261,.058),.004)
      }
      if(!low){
        box(black,[0,.403,L+.13],[.405,.123,.026])
        const glyphs=lm?['100100100100111','101111111101101','111101111101111']:['110101110101101','111101101101111','111101111001111']
        glyphs.forEach((g,i)=>[...g].forEach((bit,j)=>{
          if(bit==='1')box(stripe,[(i-1)*.073+((j%3)-1)*.016+(2-Math.floor(j/3))*.003,.403+.015*(2-Math.floor(j/3)),L+.144],[.016,.015,.003])
        }))
        for(const s of [-1,1])for(const k of [-1,1])add(chrome,new T.SphereGeometry(.005,6,4),[s*.177,.403+k*.044,L+.146])
      }
    }else if(rear){
      inset(black,-.981,.981,.097,.313,.014,-.012,.47)
      detail.tail(face,L,false)
      if(!muscle)inset(red,-.927,.927,.196,.034,.031,-.059,.15)
      for(const s of [-1,1]){
        if(muscle){
          for(let i=0;i<3;i++) inset(red,s*(.49+.144*i),s*(.578+.144*i),.13,.206,.031,0,.2)
        } else if(concept||electric){
          for(let i=0;i<10;i++)inset(red,s*(.325+i*.059),s*(.361+i*.059),.245,.115,.033,-.042,.39)
        } else {
          const pattern=3
          for(let i=0;i<pattern;i++){
            inset(red,s*(.4+.09*i),s*(.932-.033*i),.247+i*.058,.038,.03,-.057,.52)
          }
          if(!low)inset(red,s*.42,s*.913,.184,.012,.034,-.053,.2)
        }
      }
      if(!low){
        for(const s of [-1,1]){
          tube(black,seq(28,u=>face(s*(.033+.93*u),.375-.056*u**4,.037)),.011,32)
          tube(alloy,seq(24,u=>face(s*(.033+.92*u),.106-.016*u,.031)),.004,28)
          if(muscle){
            for(let k=0;k<3;k++)for(const h of [.177,.215,.253,.291])
              inset(black,s*(.492+.144*k),s*(.576+.144*k),h,.008,.034,0,.15)
          }
        }
      }
      const badge=tail-.178
      for(const s of [-1,1])bar(chrome,[0,badge-.028,L+.071],[s*.067,badge+.008,L+.07],.009)
      if(!electric&&!concept) for(const s of [-1,1]){
        const count=muscle||track?2:1
        for(let i=0;i<count;i++){
          const x=s*(count===1?.617:.482+.19*i),y=muscle?.278:.309,z=L+.059
          const ring=(angle,r,offset)=>[x+r*cos(angle),y+r*sin(angle),z+offset]
          for(const [surface,r0,r1,d0,d1] of [
            [carbon,.095,.091,-.099,.036],[alloy,.091,.086,.036,.042],
            [chrome,.086,.076,.042,.045],[lining,.076,.068,.045,-.005]
          ])grid(surface,low?16:48,3,(u,v)=>ring(u*PI*2,mix(r0,r1,v),mix(d0,d1,v)),[4,1])
          add(lining,new T.CircleGeometry(.069,low?16:40),[x,y,z+.002])
          if(!low){
            tube(chrome,seq(36,t=>ring(t*PI*2,.081,.046)),.0025,40,5)
            for(let j=0;j<16;j++)bar(alloy,ring(j*PI/8,.073,.024),ring((j+.22)*PI/8,.072,.016),.0025)
          }
          jets.push([x,y,z+.045])
        }
      } else if(!electric)for(const s of [-1,1])jets.push([s*.54,.213,L+.056])
      if(!low){
        if(!muscle&&!electric&&!hasEngine){
          grid(black,18,16,(u,v)=>top(mix(back,.907,u),(v*2-1)*(.57-.058*u),1,.007),[3,1])
          for(let i=0;i<5;i++){
            const t=back+.005+(.893-back)*i/5
            grid(carbon,7,16,(u,v)=>top(t+(.88-back)*.164*u,(v*2-1)*(.543-.012*i),1,.027-.016*u),[1,3])
          }
        }
        // Stamped model code and countersunk registration screws.
        const py=tail*.41+.087
        box(black,[0,py,L+.081],[.36,.128,.017])
        for(const s of [-1,1]) {
          box(chrome,[s*.157,py+.046,L+.093],[.014,.009,.005])
          box(chrome,[s*.157,py-.046,L+.093],[.014,.009,.005])
        }
        const codes=['R09','S04','440','SV5','GT4','LX5','E06']
        const font={0:'111101101101111',4:'101101111001001',5:'111100111001111',6:'111100111101111',S:'111100111001111',V:'101101101101010',G:'111100101101111',T:'111010010010010',L:'100100100100111',X:'101101010101101',E:'111100110100111'}
        const glyphs=[...codes[index]].map(c=>font[c].match(/.../g))
        glyphs.forEach((glyph,i)=>glyph.forEach((row,r)=>[...row].forEach((bit,c)=>{
          if(bit==='1')box(stripe,[(i-1)*.073+(c-1)*.016+(2-r)*.003,py+.015*(2-r),L+.093],[.016,.015,.003])
        })))
      }
    }else{
      detail.nose(face,top)
      for(const s of [-1,1]){
        inset(black,s*.426,s*.961,.062,.229,.021,.012,.55)
        inset(white,s*.468,s*.92,.103,vesper?.024:.057,.03,.012,.33)
        if(!vesper)inset(white,s*.591,s*.908,.215,.026,.032,-.023,.34)
        if(!low) {
          grid(black,12,7,(u,v)=>top(-.999+.152*u,.454+.29*u+(.39-.27*u)*v,s,.007),[2,1],s<0)
          grid(white,12,3,(u,v)=>top(-.999+.146*u,.47+.29*u+.026*v,s,.013),[1,1],s<0)
        }
      }
      if(muscle) {
        grid(paint,12,16,(u,v)=>top(-.887+.473*u,(2*v-1)*.345,1,.079*(1-u)*sin(PI*v)),[1,1])
        tube(black,seq(16,u=>top(-.888,(u*2-1)*.302,1,.043*sin(PI*u))),.026,18)
      }
    }
  }
  if(hasEngine){
    const powertrain=engineAssembly.clone(true)
    powertrain.position.set(0,.80,1.65)
    powertrain.name='Vesper R9 powertrain'
    body.add(powertrain)
    const cover=standard('Inspection canopy',0x63869a,.29,.092,{
      transparent:true,opacity:.19,depthWrite:false,side:T.FrontSide,envMapIntensity:1.7
    })
    const lid=(u,v,h=0)=>[.537*(v*2-1),.974-.097*u**4-.027*(v*2-1)**4+h,mix(.528,.91,u)*L]
    grid(cover,24,28,lid)
    box(black,[0,.586,1.66],[1.10,.05,.92])
    for(const s of [-1,1]){
      box(carbon,[.541*s,.705,1.66],[.022,.209,.91])
      box(black,[0,.698,1.66+.435*s],[1.08,.196,.035])
      tube(black,seq(22,u=>lid(u,(s+1)/2)),.014,26)
      tube(carbon,seq(22,u=>lid((s+1)/2,u)),.012,24)
      grid(carbon,32,8,(u,v)=>{
        const t=mix(.528,.91,u),a=lid(u,(s+1)/2)
        const b=top(t,.625,s,.009)
        return a.map((x,i)=>mix(x,b[i],v))
      },[3,1],s<0)
      // The tinted front return and the rear lip close the access hatch.
      grid(black,20,3,(u,v)=>{
        const a=lid((s+1)/2,u);a[1]=mix(a[1],.796,v);return a
      })
      const edge=(u,v,h=0)=>buttress(u,.13+.76*v,s,h+.007)
      grid(mesh,24,10,(u,v)=>edge(.125+.781*u+.055*v,v),[3,1],s<0)
      for(let i=0;i<5;i++){
        const t=.126+i*.163
        grid(carbon,6,12,(u,v)=>edge(t+.109*u+.054*v,v,.004+.019*(1-u)),[1,1],s<0)
      }
    }
  }
  // Integrated trailing edge plus optional two-element swan-neck wing.
  const lip=(u,v)=>{
    const f=(u*2-1)*.944,high=(1-f**8)*.032
    return top(.899+.101*v,f,1,.002+high*v*v)
  }
  grid(paint,48,9,lip,[3,1],true)
  grid(vesper?carbon:paint,48,4,(u,v)=>{
    const a=lip(u,1)
    a[1]-=(.004+.032*(1-(2*u-1)**8))*v
    return a
  },[4,1],true)
  if(spoiler||track) {
    const y=tail+(lm?.478:track?.344:.253)
    for(const s of [-1,1]){
      if(lm){
        const x=W*.96*s
        grid(paint,12,7,(u,v)=>[x,y-.165+.235*v+.073*u,.95*L-.173+.392*u+.057*v],[2,1])
        grid(gold,12,3,(u,v)=>[x+s*.002,y-.095+.061*v+.105*u,.95*L-.134+.36*u],[1,1])
        bar(chrome,[s*.713,tail+.035,.868*L],[s*.452,y,.935*L],.014)
        bar(gold,[s*.432,y+.048,.944*L],[s*.432,y+.048,.98*L],.017)
      }
      bar(carbon,[s*.431,tail,.87*L],[s*.431,y+.036,.95*L],.035)
      box(carbon,[s*.431,y+.019,.95*L],[.044,.037,.142],[.05,0,0])
      grid(carbon,12,3,(u,v)=>[s*W*.955,y-.069+.17*v+.056*u,.95*L+.353*(u-.5)],[1,1])
    }
    for(let k=0;k<2;k++)grid(carbon,24,7,(u,v)=>[(u*2-1)*W*.957,y+.046*v*v+.033*k+.05*pow(u*2-1,2),.95*L+.205*(v-.68)+.171*k],[5,1])
    if(lm)tube(gold,seq(25,u=>[(u*2-1)*W*.957,y+.079+.05*pow(u*2-1,2),.95*L+.237]),.0085,32)
  }
  batch()
  finishPanels(body,spec,paint,red,white,low)
  for(const part of body.children)if(part.material===glass)part.castShadow=false
  const wheelMat=low?chrome:standard('Forged rims',[0x8e9aad,0x343740,0xd3aa62][wheels]??0x9ca9b7,.87,.245)
  const rotor=low?black:standard('Ventilated rotor',0x424650,.68,.44)
  const caliperMat=low?black:standard('Caliper',caliper,.42,.28)
  const spokeCount=low?5:[5,7,10][wheels]??5
  for(const s of [-1,1])for(const t of axles){
    const frontWheel=t<0
    const hub=new T.Group(),spin=new T.Group()
    hub.position.set(s*(half(t)*W-.172),R,t*L)
    hub.name=frontWheel?'Steering knuckle':'Rear carrier'
    root.add(hub);hub.add(spin)
    const w=build(spin),fixed=build(hub),seg=low?20:64
    const wheelPlane=(x,r,a)=>[s*x,r*cos(a),r*sin(a)]
    const axleRot=[0,PI/2,0]
    const profile=[[.148,.77],[.15,.858],[.133,.948],[.107,.994],[.083,1],[-.091,1],[-.124,.979],[-.145,.87],[-.144,.77]]
    w.grid(rubber,seg,profile.length-1,(u,v)=>{
      const [x,r]=profile[Math.round(v*(profile.length-1))]
      return wheelPlane(x,r*R,u*PI*2)
    },[5,1],s>0)
    w.add(wheelMat,new T.TorusGeometry(R*.768,.012,low?4:8,seg),[s*.144,0,0],axleRot)
    w.add(black,new T.CylinderGeometry(.228,.228,.275,seg,1,true),[0,0,0],[0,0,PI/2])
    w.add(rotor,new T.CylinderGeometry(R*.629,R*.629,.023,seg),[s*.091,0,0],[0,0,PI/2])
    w.add(wheelMat,new T.CylinderGeometry(.061,.061,.06,seg),[s*.133,0,0],[0,0,PI/2])
    for(let j=0;j<spokeCount;j++){
      const a=2*PI*j/spokeCount
      for(const branch of low||wheels===2?[1]:[-1,1]){
        w.grid(wheelMat,6,4,(u,v)=>{
          const angle=a+branch*(.027+.139*u)+.172*u+.12*(2*v-1)*(.84-.37*u)
          return wheelPlane(.124+.027*sin(2.1*u)+.008*sin(v*PI),(.15+.612*u)*R,angle)
        },[1,1])
      }
    }
    if(!low){
      w.add(chrome,new T.TorusGeometry(R*.786,.0038,5,seg),[s*.151,0,0],axleRot)
      w.add(black,new T.TorusGeometry(R*.872,.0025,4,seg),[s*.148,0,0],axleRot)
      w.add(black,new T.CircleGeometry(.032,28),[s*.165,0,0],axleRot)
      w.add(chrome,new T.TorusGeometry(.032,.003,5,24),[s*.167,0,0],axleRot)
      for(const sign of [-1,1])w.bar(chrome,[s*.17,.007,.019*sign],[s*.17,-.009,0],.0035)
      for(let j=0;j<spokeCount;j++){
        const a=2*PI*j/spokeCount
        w.grid(wheelMat,8,6,(u,v)=>wheelPlane(.142+.018*sin(2.2*u)+.003*sin(PI*v),R*(.174+.576*u),a+.169*u+.21*(v-.5)*(1-.5*u)))
        for(const d of [-1,1]){
          w.tube(chrome,seq(6,u=>wheelPlane(.135+.021*sin(2.1*u),R*(.169+.575*u),a+d*(.027+.139*u)+.172*u)),.0036,8,4)
        }
      }
      fixed.box(caliperMat,[s*.112,.015,frontWheel?.175:-.175],[.048,.19,.071],[.11,0,0])
      fixed.box(black,[s*.138,.023,frontWheel?.175:-.175],[.004,.09,.025],[.11,0,0])
      for(const y of [-.044,.044])fixed.add(chrome,new T.CylinderGeometry(.007,.007,.014,6),[s*.136,y,frontWheel?.175:-.175],[0,0,PI/2])
      for(let j=0;j<5;j++)w.add(chrome,new T.CylinderGeometry(.009,.009,.012,6),wheelPlane(.165,.041,j*PI*.4),[0,0,PI/2])
      for(let j=0;j<24;j++)w.add(black,new T.CircleGeometry(.007,6),wheelPlane(.103,R*(j%2?.49:.56),j*PI/12),axleRot)
      for(let j=0;j<4;j++)w.add(black,new T.TorusGeometry(R-.002,.004,4,seg),[.055*(j-1.5),0,0],axleRot)
      fixed.batch()
    }
    w.batch()
    wheelsData.push({hub,spin,frontWheel,side:s,z:t*L})
  }
  if(!low)wheelSurfaces(wheelsData,axles.map(()=>[.30,R,R*.768]))
  return animateCar({root,body,wheelsData,R,low,wheelMat,wheels,spokeCount,rotor,paint,flame,jets,length,width,
    red,white,raceFinish,residue,dusty,salt,electric})
}

function animateCar({root,body,wheelsData,R,low,wheelMat,wheels,spokeCount,rotor,paint,flame,jets,length,width,
  red,white,raceFinish,residue,dusty,salt,electric,actuate,contactY}){
  const exhaust=exhaustJets(body,electric?[]:jets,flame,low)
  const original=paint.color.clone()
  const {roughness,clearcoat,clearcoatRoughness}=paint
  const animate=suspension(root,body,wheelsData,R,low,wheelMat,spokeCount??[5,7,10][wheels]??5)
  const scar=low?null:createDamage(body,length,width,contactY,raceFinish)
  const engine=body.getObjectByName('STO V10')??body.getObjectByName('Vesper R9 powertrain')
  let heat=0
  function update(dt,state={}){
    const {speed=0,steer=0,brake=false,drift=false,damage=0,landing=0,time=0}=state
    animate(dt,state)
    actuate?.(dt,state)
    if(scar)scar(state)
    const pressure=state.brakePressure??(brake?1:0)
    heat=clamp(heat+dt*(pressure*speed*.016-(.105+.0019*speed)*heat))
    if(!speed&&!damage&&state.distance===0)heat=0
    if(!low&&rotor)rotor.emissive.setRGB(2.1*heat**2,.145*heat**3,.027*heat**5)
    if(engine)engine.position.y=.8+.0014*sin(time*(state.rpm??900)*PI/30)
    const burnt=state.wreck?clamp(state.wreck.age*3.7):0
    if(state.night!==undefined)rear.update(state,state.night,state.tunnel)
    else red.emissiveIntensity=(brake?4.1:.96)*(low?.7:1)*(1-burnt)
    white.emissiveIntensity=(low?2.45:3.3)*(1-burnt)
    red.emissive.setHex(brake?0xff0b0f:0xff0006)
    paint.color.copy(original).multiplyScalar((1-.33*damage)*(1-.95*burnt))
    if(raceFinish){
      if(state.distance===0&&!speed)residue.value=0
      if(!state.jump)residue.value=Math.min(.58,residue.value+dt*speed*(dusty?.00015:salt?.000098:.000046)*(1+(state.slip||0)*1.5))
    }
    paint.roughness=min(1,roughness+.195*damage+.092*(residue?.value??0)+.64*burnt)
    // Crossing zero switches Three's physical lighting model and recompiles
    // the paint, shadow and mirror passes in the middle of the explosion.
    paint.clearcoat=clearcoat*Math.max(.0001,1-burnt)*(1-.55*(residue?.value??0))
    paint.clearcoatRoughness=min(1,clearcoatRoughness+.18*damage+.32*(residue?.value??0))
    exhaust.update(dt,state)
  }
  // Measure the front light clusters once in the car's resting frame.
  const lamps=new T.Box3(),point=new T.Vector3()
  if(!low){
    root.updateMatrixWorld(true)
    root.traverse(mesh=>{
      if(mesh.material!==white)return
      const pos=mesh.geometry.attributes.position
      for(let i=0;i<pos.count;i++){
        point.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
        point.x=Math.abs(point.x)
        if(point.z<-.3*length&&point.x>.18*width)lamps.expandByPoint(point)
      }
    })
  }
  const headlamp=lamps.isEmpty()?new T.Vector3(.35*width,.62,0):lamps.getCenter(point)
  headlamp.y=T.MathUtils.clamp(headlamp.y,.45,.98)-.52
  headlamp.z=-length*.5-.04
  const rear=rearLights(body,red,length,width)
  const contactPatches=wheelsData.map(({hub,side,frontWheel})=>({hub,side,front:frontWheel}))
  return {root,update,length,headlamp,rear,contactPatches,outlets:exhaust.outlets}
}
