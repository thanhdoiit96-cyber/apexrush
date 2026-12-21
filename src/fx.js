import * as T from 'three'
import {wreckEffects} from './wreckFX.js'
import {exhaustPoint} from './nitro.js'

const V = T.Vector3
const {sin, cos, PI, abs, min, max, floor, pow} = Math
const clamp = n => max(0, min(1, n))
const fract = n => n-floor(n)

// Procedural opacity fields. RGB stays white so the edge of an atlas cell
// cannot contaminate the tint of rain, smoke, dust or hot fragments.
function mask(type) {
  const n=64, bytes=new Uint8Array(4*n*n)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(x+.5)/n*2-1, v=(y+.5)/n*2-1
    const r=u*u+v*v
    let alpha
    if(type==='vapor'){
      const curl=sin(7*u+2*sin(5*v))+sin(11*v+sin(23*u))+sin(19*u+sin(13*v))
      alpha=pow(clamp(1-r),2.2)*(.77+.09*curl)
    }else if(type==='rubber'){
      const groove=abs(sin(u*7.2))<.14?.44:1
      const lug=cos(29*v+abs(u)*12)> .83?.64:1
      alpha=clamp((1-abs(u))*14)*(.85+.1*sin(u*30)+.05*cos(23*v+40*u))*groove*lug
    }else if(type==='petal'){
      // Split lip and tapered base of a single Prunus petal.
      const edge=.7*Math.sqrt(max(0,1-v*v))*(.81+.33*v)
      alpha=clamp((edge-abs(u+.083*sin(3*v)))*40)*clamp((.77+.74*abs(u)-v)*26)
    }else if(type==='leaf'){
      const width=.61*(1-v*v)
      alpha=clamp((width-abs(u+.13*sin(v*3)))*48)*(.7+.25*sin(28*v+abs(u)*15))
    }else alpha=pow(clamp(1-r),2.4)
    bytes.set([255,255,255,Math.round(clamp(alpha)*255)],(x+y*n)*4)
  }
  const map=new T.DataTexture(bytes,n,n)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

// One indexed draw per blend mode and texture, irrespective of particle count.
// The alpha channel is per vertex so strip ends can fade independently.
function layer(root,name,capacity,tex,additive=false){
  const geo=new T.BufferGeometry()
  const pos=new T.BufferAttribute(new Float32Array(capacity*12),3).setUsage(T.DynamicDrawUsage)
  const colors=new T.BufferAttribute(new Float32Array(capacity*16),4).setUsage(T.DynamicDrawUsage)
  const uv=new Float32Array(capacity*8),indices=new Uint16Array(capacity*6)
  for(let i=0;i<capacity;i++){
    const j=i*4
    uv.set([0,0,1,0,1,1,0,1],8*i)
    indices.set([j,j+1,j+2,j,j+2,j+3],6*i)
  }
  geo.setAttribute('position',pos)
  geo.setAttribute('color',colors)
  geo.setAttribute('uv',new T.BufferAttribute(uv,2))
  geo.setIndex(new T.BufferAttribute(indices,1))
  const material=new T.MeshBasicMaterial({
    vertexColors:true,map:tex,transparent:true,side:T.DoubleSide,depthWrite:false,
    blending:additive?T.AdditiveBlending:T.NormalBlending,toneMapped:false,
    fog:!additive,forceSinglePass:true
  })
  const mesh=new T.Mesh(geo,material)
  mesh.name=name
  mesh.userData.standby=true
  mesh.renderOrder=additive?6:name==='Tyre grooves'?1:name==='Fuel tongues'?5:4
  mesh.frustumCulled=false
  mesh.visible=false
  root.add(mesh)
  let count=0
  function quad(a,b,c,d,tint,alpha,end=alpha){
    if(count>=capacity||alpha+end<.003)return
    let i=count*4
    pos.setXYZ(i,a.x,a.y,a.z);pos.setXYZ(i+1,b.x,b.y,b.z)
    pos.setXYZ(i+2,c.x,c.y,c.z);pos.setXYZ(i+3,d.x,d.y,d.z)
    for(let k=0;k<4;k++)colors.setXYZW(i+k,tint.r,tint.g,tint.b,k<2?alpha:end)
    count++
  }
  const a=new V(),b=new V(),c=new V(),d=new V()
  function card(p,w,h,tint,alpha){
    a.copy(p).sub(w).sub(h);b.copy(p).add(w).sub(h)
    c.copy(p).add(w).add(h);d.copy(p).sub(w).add(h)
    quad(a,b,c,d,tint,alpha)
  }
  function commit(){
    geo.setDrawRange(0,count*6)
    mesh.visible=count>0
    if(count){
      for(const attr of [pos,colors]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,count*4*attr.itemSize)
        attr.needsUpdate=true
      }
    }
    count=0
  }
  return {quad,card,commit}
}

// Particle positions repeat in a moving, camera-centred volume. Coordinates
// are world anchored, so raindrops and snow show real parallax through turns.
const profiles=[
  // count, horizontal wind, fall speed, tint, near-weather type
  [760,2.7,16,0xabcfff],
  [285,11,.83,0xffc187,'sand'],
  [685,2.5,2.8,0xe6f7ff],
  [72,.95,1.25,0xd98133,'leaf'],
  [105,3.7,1.45,0xa9c15e,'leaf'],
  [245,6,.41,0xffdfaa,'sand'],
  [110,1.4,.32,0xe2fcff,'salt'],
  [185,-2.3,6.8,0xcbe1e1],
  [495,2.45,1.49,0xff9dc1,'petal'],
  [84,2.6,.41,0xfce2b1,'wind'],
  [102,-3.4,.32,0xffecba,'wind']
]

export function createFX(scene,track,quality=1,inTunnel=()=>0,ultra=false){
  const root=new T.Group()
  root.name='Weather and tyre effects'
  scene.add(root)
  const [density,wind,fall,tint,type=track.precipitation]=profiles[track.id]
  const scale=ultra?.18:[.46,.74,1][quality]
  const rain=type==='rain',dust=type==='sand',snow=type==='snow',leaf=type==='leaf'
  const soft=mask('soft'),vapor=mask('vapor')
  const count=Math.round(density*scale)
  const petals=type==='petal'
  const air=layer(root,'Weather',count,leaf||petals?mask(type):soft,rain||snow)
  const fog=layer(root,'Turbulent wakes',Math.ceil(440*scale)+24,vapor)
  const glare=layer(root,'Spark filaments',Math.ceil((track.fords.length?1200:260)*scale)+100,soft,true)
  // Store a separate history for each axle. A busy pack cannot erase the
  // player's racing line. Only nearby segments go back to the GPU.
  const markCapacity=[Math.round(6600*scale),...Array(5).fill(Math.round(1280*scale))]
  const rubber=layer(root,'Tyre grooves',Math.round(3800*scale),mask('rubber'))
  const wrecks=wreckEffects(root,track,scale,layer,billboard,soft)
  let seed=18769+track.id
  function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  const droplets=Array.from({length:count},()=>({
    x:rand(),y:rand(),z:rand(),size:.6+rand()*.9,phase:rand()*PI*2
  }))
  const fogColor=new T.Color(tint), white=new T.Color(0xe9f3ff)
  const sprayColor=new T.Color(track.id===0?0x8598ad:0xaebec6)
  const wetLight=new T.Color()
  const head=new V(),headDir=new V(),across=new V()
  const soot=new T.Color(0x12151a), blue=new T.Color(0x66deff), fire=new T.Color(0xffa443)
  const up=new V(),right=new V(),view=new V(),w=new V(),h=new V(),p=new V(),v=new V()
  const origin=new V(), eye=new V()
  function billboard(draw,point,width,height,angle,tone,opacity){
    w.copy(right).multiplyScalar(cos(angle)*width).addScaledVector(up,sin(angle)*width)
    h.copy(up).multiplyScalar(cos(angle)*height).addScaledVector(right,-sin(angle)*height)
    draw.card(point,w,h,tone,opacity)
  }
  function weather(time,camera,player){
    const outdoors=1-inTunnel(player.distance)
    if(outdoors<.01)return
    origin.copy(camera.position).addScaledVector(view,12)
    const lit=rain||snow
    if(lit){
      const sample=track.sample(player.distance,player.offset)
      headDir.copy(sample.forward).multiplyScalar(cos(player.yaw)).addScaledVector(sample.right,sin(player.yaw))
      across.copy(sample.right)
      head.copy(sample.pos).addScaledVector(headDir,1.96)
      head.y+=player.height+.69
    }
    for(const a of droplets){
      const t=time*a.size, phase=a.phase+t
      const sway=rain?0:sin(phase*1.5)*.56
      const x=(fract(a.x+(wind*t-origin.x)/38)-.5)*38
      const z=(fract(a.z+(.46*t-origin.z)/38)-.5)*38
      const y=(fract(a.y+(-fall*t-origin.y)/15)-.5)*15
      p.set(origin.x+x+sway,origin.y+y,origin.z+z)
      if(petals){
        p.x+=.92*sin(phase*1.2+cos(time*.7))
        p.y+=.19*sin(phase*4.7)+.37*cos(phase*1.9)
        p.z+=.91*sin(phase*1.21)
      }
      v.subVectors(p,camera.position)
      const depth=v.dot(view)
      if(depth<1||depth>31||abs(v.dot(right))>depth*1.6)continue
      const opacity=outdoors*clamp((depth-1)*.45)*clamp((31-depth)*.13)
      const radius=a.size*(1+.013*depth)
      if(lit){
        v.subVectors(p,head)
        const z=v.dot(headDir),lateral=abs(v.dot(across)),elevation=v.y-z*headDir.y
        const beams=z>0&&!player.wreck&&track.id!==7?
          clamp(1-abs(lateral-.67)/(.41+z*.4))*clamp(1-elevation/(.28+z*.045))*clamp(1-z/24):0
        const back=z< -3&&z> -8?clamp(1-abs(lateral-.82)*1.4)*clamp(1-abs(elevation)*1.3):0
        wetLight.copy(fogColor).multiplyScalar((.54+.37*sin(phase*2.3)**2)+beams*3.4)
        wetLight.r+=back*(player.brake?1.9:.49)
      }
      if(rain){
        // A short exposure integrates wind, falling water and camera motion.
        h.set(-wind,fall,-.46).addScaledVector(headDir,player.speed).multiplyScalar(radius*.0063)
        w.crossVectors(h,view).normalize().multiplyScalar(.011*radius)
        air.card(p,w,h,wetLight,opacity*.48)
      }else if(petals){
        const flip=sin(phase*4.7),facing=abs(flip)
        const size=.042*radius
        wetLight.copy(fogColor).lerp(white,.22+.25*flip).multiplyScalar(.81+.42*facing)
        billboard(air,p,size*(.19+.81*facing),size*1.28,phase*1.67+cos(phase*3.12),wetLight,
          opacity*(.7+.28*facing))
      }else if(leaf){
        billboard(air,p,.061*radius*(.2+abs(sin(phase*3))),.077*radius,phase*2,fogColor,opacity*.89)
      }else {
        const size=radius*(snow?.04:dust?.032:.019)
        billboard(air,p,size,size*(snow?1.15:1.4),phase,snow?wetLight:fogColor,opacity*(snow?.69:type==='wind'?.32:.53))
      }
    }
    if(dust){
      // Low sheets blow across the track on the two arid circuits.
      for(let i=0;i<11;i++){
        const t=time*.035*wind+i*.62
        const s=track.sample(player.distance+14+i*6,36*(fract(t*.2)-.5))
        s.pos.y+=.42+.31*sin(i+time)
        billboard(fog,s.pos,9+4*sin(i),1.4+.6*cos(i),.062*sin(t),fogColor,
          outdoors*(.11+.065*sin(t))*(track.id===1?1:.67))
      }
    }
  }

  const pool=Array.from({length:Math.ceil(360*scale)},()=>({
    p:new V(),v:new V(),age:0,life:0
  }))
  const marks=markCapacity.map(capacity=>({cursor:0,count:0,segments:Array.from({length:capacity},()=>({
    a:new V(),b:new V(),c:new V(),d:new V(),strength:0,distance:0
  }))}))
  const wheels=Array.from({length:24},()=>({a:new V(),b:new V(),last:new V(),wet:false,valid:false,credit:0}))
  const lastHit=new Float32Array(6),lastLanding=new Float32Array(6)
  let particleHead=0,surge=0,streakTime=0,lastTime=0,lastRace
  function spawn(start,forward,side,speed,kind,sign,intensity=1){
    const a=pool[particleHead++%pool.length]
    const spark=kind==='spark',spray=kind==='spray'
    a.kind=kind;a.age=0
    a.life=spark?.21+rand()*.25:spray?.32+rand()*.39:.84+rand()*.72
    a.p.copy(start);a.p.y+=spark?.27:.1
    a.v.copy(forward).multiplyScalar(spark?speed*(.2+.48*rand())-9*rand():speed*(.19+.13*rand()))
    a.v.addScaledVector(side,(spark?rand()*15-6:rand()*2.8+.55)*sign)
    a.v.y+=spark?rand()*8+.15:spray?rand()*3.3+1:rand()*1.2+.5
    a.spin=rand()*PI;a.size=(.58+rand()*.6)*Math.sqrt(intensity)
    if(spray||kind==='dust'&&snow){
      // Release the tread film as a low, outward fan. The fine mist
      // decelerates more quickly than a bead thrown from the contact patch.
      const strength=clamp(speed/68)
      a.v.copy(forward).multiplyScalar(speed*(.15+.39*rand()))
      a.v.addScaledVector(side,sign*(.59+strength*rand()*3.64))
      a.v.y+=.45+strength*rand()*(spray?2.65:1.78)
      a.life=(spray?.22:.48)+rand()*.24
      a.p.addScaledVector(forward,-.66*rand())
      a.size*=.48+strength*.47
    }
    if(kind==='splash'){
      const kick=clamp(speed/57)
      a.v.copy(forward).multiplyScalar(speed*(.08+.57*rand()))
      a.v.addScaledVector(side,sign*(2.2+kick*(4+rand()*9)))
      a.v.y+=1.2+kick*(2+rand()*5)
      a.life=.33+.32*rand()
    }
    return a
  }
  const patchAxis=new V(),tread=new V(),axle=new V(),dir=new V(),outer=new V(),inner=new V()
  const exhaustColor=new T.Color(0xa4a9b8),hotGas=new T.Color(0x418aff),ignition=new T.Color(0xff6715)
  const plumeLight=new T.Color()
  // Project the glow onto the road tangent. A camera-facing sprite here
  // would intersect the asphalt and leave a sharp line below the exhaust.
  function spill(point,sample,color,alpha){
    const {pos,forward}=sample
    const along=(point.x-pos.x)*forward.x+(point.z-pos.z)*forward.z
    point.y=pos.y+along*forward.y/(1-forward.y**2)+.065
    w.copy(axle).multiplyScalar(.34)
    h.copy(dir).multiplyScalar(.76)
    glare.card(point,w,h,color,alpha)
  }
  const tailColor=new T.Color(0xff1724),toCamera=new V(),normal=new V()
  function tailGlow(car,sample,rear,camera,exposed){
    if(!rear?.power?.glow)return
    toCamera.subVectors(camera.position,rear.lamps[0].position)
    const distance=toCamera.length()
    const facing=clamp((toCamera.normalize().dot(rear.backward)-.08)*1.35)
    const alpha=rear.power.glow*facing*clamp((90-distance)/35)
    if(alpha<.005)return
    normal.crossVectors(sample.right,sample.forward).normalize()
    const eyeHeight=toCamera.subVectors(camera.position,sample.pos).dot(normal)
    for(const {position} of rear.lamps){
      p.copy(position).addScaledVector(rear.backward,.042)
      billboard(glare,p,.32,.111,0,tailColor,alpha*.65)
      billboard(glare,p,.44,.36,0,tailColor,alpha*.26)
      if(car.jump||car.ramp||car.height>.15||eyeHeight<.12)continue
      // Opponents share the existing particle batch. Full local lighting
      // on the player already reaches road geometry and nearby walls.
      if(car.id){
        p.copy(position).addScaledVector(dir,-.85)
        spill(p,sample,tailColor,alpha*.42)
      }
      if(!rain&&!snow)continue
      // Intersect the ray to the mirrored lamp with the local road plane.
      // Keep streaks near the contact patch, even with a distant chase view.
      const height=toCamera.subVectors(position,sample.pos).dot(normal)
      if(height<=0)continue
      const t=height/(height+eyeHeight)
      p.copy(position).addScaledVector(normal,-2*height).lerp(camera.position,t)
      const falloff=clamp((5-p.distanceTo(position))*.35)
      if(!falloff)continue
      p.addScaledVector(normal,.034)
      h.subVectors(camera.position,p).projectOnPlane(normal).normalize()
      w.crossVectors(h,normal).multiplyScalar(.29)
      h.multiplyScalar(rain?1.23:.7)
      glare.card(p,w,h,tailColor,alpha*falloff*(rain?.61:.32)*(.55+.45*exposed))
    }
  }
  function vehicle(car,dt,player,model,camera){
    const {outlets,rear}=model
    const i=car.id,delta=abs(car.distance-player.distance)%track.length
    if(model.group?.visible===false||min(delta,track.length-delta)>95){
      for(let j=i*4;j<i*4+4;j++){wheels[j].wet=wheels[j].valid=false;wheels[j].credit=0}
      return
    }
    const sample=track.sample(car.distance,car.offset)
    const {forward,right:side}=sample
    const yaw=car.yaw+(car.spin||0)
    dir.copy(forward).multiplyScalar(cos(yaw)).addScaledVector(side,sin(yaw))
    axle.copy(side).multiplyScalar(cos(yaw)).addScaledVector(forward,-sin(yaw))
    const struck=car.hit>lastHit[i]+.1,landed=car.landing>lastLanding[i]+.25
    lastHit[i]=car.hit;lastLanding[i]=car.landing
    const scrub=clamp(max(car.slip||0,abs(car.slipAngle||0)*2.2))
    const locked=car.drift||car.wreck||scrub>.41||car.brake&&car.speed>25
    const loose=dust&&(car.drift||abs(car.offset-(car.fork?.offset(car.distance%track.length)??0))>(car.fork?.width??track.width)*.5-2.3)
    const exposed=1-inTunnel(car.distance)
    if(model.group?.visible)tailGlow(car,sample,rear,camera,exposed)
    const contact=!car.jump&&!car.ramp&&car.height<.13&&car.speed>7
    const loads=car.wheelLoad
    const total=loads?loads[0]+loads[1]+loads[2]+loads[3]:0
    // Each wheel has its own trail and emitter. The live hubs include
    // suspension travel, axle spacing and the inside wheel's steering angle.
    for(let j=0;j<4;j++){
      const {hub,side:sign,front}=model.contactPatches[j]
      const state=wheels[4*i+j],bank=marks[i]
      const x=hub.position.x,z=-hub.position.z,angle=hub.rotation.y
      tread.copy(sample.pos).addScaledVector(dir,z).addScaledVector(axle,x)
      tread.y+=.036
      patchAxis.copy(axle).multiplyScalar(cos(angle)).addScaledVector(dir,sin(angle))
      if(!front&&struck&&sign===(car.impactSide||Math.sign(car.offset)||1)){
        p.copy(sample.pos).addScaledVector(axle,sign*.96)
        if(car.contact)p.addScaledVector(dir,1.86)
        p.y+=car.height
        for(let k=0;k<Math.ceil((14+car.hit*20)*scale);k++)spawn(p,dir,axle,car.speed,'spark',sign)
      }
      const load=total>0?loads[(front?0:2)+(sign>0?1:0)]/total*4:1
      if(!contact||load<.01){state.wet=state.valid=false;state.credit=0;continue}
      const water=(track.fords.length||track.puddles.length)?
        track.waterAt(car.distance+z*cos(yaw)-x*sin(yaw),car.offset+x*cos(yaw)+z*sin(yaw)):0
      const slip=front?abs(car.frontSlip||0):abs(car.rearSlip||0)
      const intensity=(front?.41+.59*clamp(slip*3.8+abs(angle)*.66+.15):1)*min(1.28,Math.sqrt(load))
      const sliding=locked&&(!front||car.drift||car.wreck||car.brake||slip>.08)
      if(water){
        state.credit+=dt*water*scale*(i===0?128:38)*clamp(car.speed/27)
        while(state.credit>=1){
          spawn(tread,dir,patchAxis,car.speed,'splash',sign)
          state.credit--
        }
      }else if(sliding||landed||loose||exposed>0&&(rain||snow)){
        const kind=rain&&exposed?'spray':loose||snow&&exposed?'dust':'smoke'
        const spray=kind==='spray'
        const mistRate=i?32:62
        const rate=(sliding||loose?83:rain?mistRate:16)*scale*(i===0?1:.48)
        const amount=rate*dt*(sliding||loose?1:exposed)*clamp(car.speed/35)*intensity+(landed?3*scale:0)
        state.credit+=amount
        while(state.credit>=1){
          state.credit--
          // Distribute mist along the wheel path between rendered frames.
          // At 50 m/s a single slow frame can span several metres.
          const fraction=spray&&state.wet&&tread.distanceToSquared(state.last)<169?state.credit/amount:0
          const a=spawn(p.copy(tread).lerp(state.last,fraction),dir,patchAxis,car.speed,kind,sign,intensity)
          if(spray){
            a.delay=dt*(1-fraction)
            a.rear=rear
            a.side=sign
          }
        }
      }
      state.wet=rain&&!water&&exposed>0
      if(state.wet)state.last.copy(tread)
      if(!water&&sliding){
        const halfWidth=front?.121:.134
        outer.copy(tread).addScaledVector(patchAxis,halfWidth)
        inner.copy(tread).addScaledVector(patchAxis,-halfWidth)
        const dist=outer.distanceToSquared(state.a)
        if(state.valid&&dist<.69)continue
        if(state.valid&&dist<105){
          const m=bank.segments[bank.cursor]
          bank.cursor=(bank.cursor+1)%bank.segments.length
          bank.count=min(bank.count+1,bank.segments.length)
          m.a.copy(state.a);m.b.copy(state.b);m.c.copy(inner);m.d.copy(outer)
          m.strength=(rain?.61:snow?.72:.92)*(.59+.41*scrub)*intensity
          m.distance=car.distance%track.length
        }
        state.a.copy(outer);state.b.copy(inner);state.valid=true
      }else state.valid=false
    }
    for(const jet of outlets){
      if(!jet.visible)continue
      const state=jet.userData
      const {pressure,burst,tint,flash,bore}=state
      exhaustPoint(jet,p,.075)
      const glow=bore*(4.2+1.9*burst)
      billboard(glare,p,glow,glow*.82,0,ignition,.28*pressure+.36*burst)
      if(!i){
        for(let k=0;k<3;k++){
          const z=.105+k*.193
          exhaustPoint(jet,p,z)
          const r=bore*(1.5+k*.35+burst*.52)
          billboard(glare,p,r,r*.93,0,k===2?hotGas:k===1?white:ignition,pressure*(.31-.065*k))
        }
      }
      if(!car.jump){
        exhaustPoint(jet,p,.47)
        plumeLight.copy(tint).lerp(hotGas,.23*burst+.18*flash)
        spill(p,sample,plumeLight,(rain?.23:.125)*(pressure+.52*burst))
      }
      // Emit by integrated mass flow so lower frame rates still get
      // distinct pressure puffs. Limit waste on distant competitors.
      const rate=scale*(i?7:32)*(pressure+1.16*burst)
      state.vapor=min(3,(state.vapor||0)+dt*rate)
      while(state.vapor>=1){
        state.vapor--
        const distance=.68+.26*rand()
        exhaustPoint(jet,p,distance)
        const a=pool[particleHead++%pool.length]
        a.kind='exhaust';a.age=0;a.life=.135+.049*rand()+.042*burst
        a.p.copy(p)
        a.v.copy(dir).multiplyScalar(.81*car.speed-5-6*pressure)
          .addScaledVector(axle,rand()*.9-.45)
        a.v.y+=.5+rand()*1.12
        a.spin=rand()*PI;a.size=(.17+.095*rand()+.13*burst)*Math.sqrt(bore/.045)
        a.heat=.39*pressure+.61*burst
      }
    }
    if(car.nitro&&!car.jump&&!outlets.length){
      // Scatter at the road behind each jet, strongest on wet asphalt.
      for(const sign of [-1,1]){
        p.copy(sample.pos).addScaledVector(dir,-2.84).addScaledVector(axle,sign*.56)
        spill(p,sample,blue,(rain?.51:.31)*(.88+rand()*.22))
      }
    }
  }

  function wakes(dt,camera,player){
    const current=player.distance%track.length
    for(const bank of marks)for(let i=0;i<bank.count;i++){
      const m=bank.segments[i]
      const offset=abs(m.distance-current)
      if(min(offset,track.length-offset)>180)continue
      rubber.quad(m.a,m.b,m.c,m.d,soot,m.strength)
    }
    for(const a of pool){
      if(a.age>=a.life)continue
      const spark=a.kind==='spark',spray=a.kind==='spray',powder=a.kind==='dust'
      if(spray){
        // Integrate linear drag and gravity over the droplet's actual age.
        const step=dt-a.delay
        a.delay=0
        const decay=Math.exp(-3.8*step),travel=(1-decay)/3.8
        a.p.addScaledVector(a.v,travel)
        a.p.y-=(step-travel)*9.81/3.8
        a.v.multiplyScalar(decay)
        a.v.y-=9.81*travel
        a.age+=step
      }else{
        a.age+=dt
        a.p.addScaledVector(a.v,dt)
      }
      const u=clamp(a.age/a.life),opacity=(1-u)*(1-u)
      if(spark){
        a.v.y-=19*dt
        h.copy(a.v).addScaledVector(view,-player.speed).multiplyScalar(.006)
        w.crossVectors(view,h).normalize().multiplyScalar(.014*a.size)
        glare.card(a.p,w,h,fire,opacity)
        billboard(glare,a.p,.046,.046,0,fire,opacity*.72)
        billboard(glare,a.p,.015,.015,0,white,opacity)
      }else if(a.kind==='splash'){
        a.v.y-=9.81*dt
        const size=a.size*(.21+u*.86)
        billboard(fog,a.p,size,size*.62,a.spin+u,sprayColor,.29*opacity)
        h.copy(a.v).addScaledVector(view,-player.speed).multiplyScalar(.005)
        w.crossVectors(view,h).normalize().multiplyScalar(.018*a.size)
        glare.card(a.p,w,h,white,.56*opacity)
        // A fan of detached beads expands away from each sheet of spray.
        for(let j=1;j<=4;j++){
          const scatter=u*.92,angle=a.spin*19+j*2.4
          p.copy(a.p).addScaledVector(right,scatter*cos(angle)).addScaledVector(up,scatter*sin(angle))
          const radius=.007+.018*fract(angle)
          billboard(glare,p,radius,radius*1.75,angle,white,.73*(1-u))
        }
      }else if(a.kind==='exhaust'){
        a.v.multiplyScalar(Math.exp(-dt*3.1))
        a.v.y+=dt*5
        const size=a.size*(.38+u*1.81)
        const turn=a.spin+u*2.8
        billboard(fog,a.p,size,size*.88,turn,exhaustColor,(.41+.19*a.heat)*opacity)
        if(a.heat>.12&&u<.46){
          const light=a.heat*(1-u/.46)**2
          // Stretch cooling gas along its velocity relative to the chase camera.
          h.copy(a.v).addScaledVector(view,-player.speed).multiplyScalar(.015)
          w.crossVectors(view,h).normalize().multiplyScalar(size*.79)
          glare.card(a.p,w,h,hotGas,light*.32)
          billboard(glare,a.p,size*.67,size*.93,turn,hotGas,.33*light)
        }
      }else{
        if(spray||powder&&snow){
          if(!spray){
            a.v.multiplyScalar(Math.exp(-dt*5))
            a.v.y-=dt*1.2
          }
          const size=a.size*(spray?.31+u*2.1:.196+u*1.42)
          w.copy(right).multiplyScalar(size)
          // Keep the plume open below the chase camera. Tilting it toward
          // the lens at this angle collapses each puff into a bright line.
          h.copy(up).multiplyScalar(size*.58).addScaledVector(view,spray?size*.62:-size*1.85)
          if(spray){
            wetLight.copy(sprayColor)
            const lamp=a.rear?.lamps[a.side>0?1:0]
            if(lamp){
              const delta=v.subVectors(a.p,lamp.position)
              const cone=clamp(delta.dot(a.rear.backward)*2)
              wetLight.r+=a.rear.power.spill*cone/(1+delta.lengthSq())
            }
          }
          fog.card(a.p,w,h,spray?wetLight:fogColor,(spray?.176:.162)*opacity)
          if(spray&&u<.52){
            h.copy(a.v).addScaledVector(view,-player.speed).multiplyScalar(.0027)
            w.crossVectors(view,h).normalize().multiplyScalar(.009*a.size)
            glare.card(a.p,w,h,white,opacity*.29)
          }
        }else{
          a.v.y-=dt*.31
          const size=a.size*(.36+u*2.35)
          billboard(fog,a.p,size,size*.83,a.spin+u*1.4,powder?fogColor:white,(powder?.54:.64)*opacity)
        }
      }
    }
    surge+=((player.nitro?1:0)-surge)*(1-Math.exp(-dt*10))
    const speed=surge*.85+clamp((player.speed-64)/32)*.22
    if(speed<.025)return
    const angle=Math.tan(camera.fov*PI/360)
    // Needle highlights around the periphery, never across the apex.
    for(let i=0;i<60*scale;i++){
      const phase=fract(i*.613+streakTime*(2.5+fract(i*.74)))
      const a=i*2.4,r=.68+.3*fract(i*.3819)+phase*.19
      const x=r*cos(a),y=r*sin(a)
      eye.copy(camera.position).addScaledVector(view,3)
      p.copy(eye).addScaledVector(right,x*3*angle*camera.aspect).addScaledVector(up,y*3*angle)
      h.subVectors(p,eye).multiplyScalar(.05+phase*.23)
      w.crossVectors(view,h).normalize().multiplyScalar(.002+.003*phase)
      glare.card(p,w,h,i%3?blue:white,speed*.48*sin(PI*phase))
    }
  }
  return {update(dt,time,race,camera,vehicles,slow=0){
    const player=race.cars[0]
    if(race!==lastRace||race.time<lastTime){
      for(const a of pool)a.age=a.life
      for(const bank of marks){bank.count=0;bank.cursor=0}
      wrecks.reset();lastRace=race;particleHead=0
      for(const state of wheels){state.wet=state.valid=false;state.credit=0}
      lastHit.fill(0);lastLanding.fill(0);surge=0;streakTime=0
    }
    streakTime+=dt*(1-.8*slow)
    lastTime=race.time
    right.set(1,0,0).applyQuaternion(camera.quaternion)
    up.set(0,1,0).applyQuaternion(camera.quaternion)
    view.set(0,0,-1).applyQuaternion(camera.quaternion)
    const step=min(.1,max(0,dt))
    weather(time,camera,player)
    for(const car of race.cars)if(!car.retired)vehicle(car,step,player,vehicles[car.id],camera)
    wakes(step,camera,player)
    wrecks.update(step,race,camera)
    air.commit();fog.commit();rubber.commit();glare.commit()
  }}
}
