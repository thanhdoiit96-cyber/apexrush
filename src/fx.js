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
  [185,-2.3,6.8,0xcbe1e1]
]

export function createFX(scene,track,quality=1,inTunnel=()=>0){
  const root=new T.Group()
  root.name='Weather and tyre effects'
  scene.add(root)
  const [density,wind,fall,tint,type=track.precipitation]=profiles[track.id]
  const scale=[.46,.74,1][quality]
  const rain=type==='rain',dust=type==='sand',snow=type==='snow',leaf=type==='leaf'
  const soft=mask('soft'),vapor=mask('vapor')
  const count=Math.round(density*scale)
  const air=layer(root,'Weather',count,leaf?mask('leaf'):soft,rain||snow)
  const fog=layer(root,'Turbulent wakes',Math.ceil(330*scale)+24,vapor)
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
      }else if(leaf){
        billboard(air,p,.061*radius*(.2+abs(sin(phase*3))),.077*radius,phase*2,fogColor,opacity*.89)
      }else {
        const size=radius*(snow?.04:dust?.032:.019)
        billboard(air,p,size,size*(snow?1.15:1.4),phase,snow?wetLight:fogColor,opacity*(snow?.69:.53))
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

  const pool=Array.from({length:Math.ceil(250*scale)},()=>({
    p:new V(),v:new V(),age:0,life:0
  }))
  const marks=markCapacity.map(capacity=>({cursor:0,count:0,segments:Array.from({length:capacity},()=>({
    a:new V(),b:new V(),c:new V(),d:new V(),strength:0,distance:0
  }))}))
  const wheels=Array.from({length:12},()=>({a:new V(),b:new V(),valid:false,credit:0}))
  const lastHit=new Float32Array(6),lastLanding=new Float32Array(6)
  let particleHead=0,surge=0,streakTime=0,lastTime=0,lastRace
  function spawn(start,forward,side,speed,kind,sign){
    const a=pool[particleHead++%pool.length]
    const spark=kind==='spark',spray=kind==='spray'
    a.kind=kind;a.age=0
    a.life=spark?.21+rand()*.25:spray?.32+rand()*.39:.84+rand()*.72
    a.p.copy(start);a.p.y+=spark?.27:.1
    a.v.copy(forward).multiplyScalar(spark?speed*(.2+.48*rand())-9*rand():speed*(.19+.13*rand()))
    a.v.addScaledVector(side,(spark?rand()*15-6:rand()*2.8+.55)*sign)
    a.v.y+=spark?rand()*8+.15:spray?rand()*3.3+1:rand()*1.2+.5
    a.spin=rand()*PI;a.size=.58+rand()*.6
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
  }
  const tread=new V(),axle=new V(),dir=new V(),outer=new V(),inner=new V()
  const exhaustColor=new T.Color(0x898fa1)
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
    if(min(delta,track.length-delta)>95){
      wheels[i*2].valid=wheels[i*2+1].valid=false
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
    for(let j=0;j<2;j++){
      const sign=j===0?-1:1
      const state=wheels[2*i+j],bank=marks[i]
      tread.copy(sample.pos).addScaledVector(dir,-1.36).addScaledVector(axle,.824*sign)
      tread.y+=.036
      if(struck&&sign===(car.impactSide||Math.sign(car.offset)||1)){
        p.copy(sample.pos).addScaledVector(axle,sign*.96)
        if(car.contact)p.addScaledVector(dir,1.86)
        p.y+=car.height
        for(let k=0;k<Math.ceil((14+car.hit*20)*scale);k++)spawn(p,dir,axle,car.speed,'spark',sign)
      }
      if(contact&&(track.fords.length||track.puddles.length)){
        for(const axleOffset of [-1.36,1.36]){
          const water=track.waterAt(car.distance+axleOffset,car.offset+.824*sign)
          if(!water)continue
          p.copy(tread).addScaledVector(dir,axleOffset+1.36)
          state.credit+=dt*water*scale*(i===0?128:38)*clamp(car.speed/27)
          while(state.credit>=1){
            spawn(p,dir,axle,car.speed,'splash',sign)
            state.credit--
          }
        }
      }
      if(contact&&!car.water&&(locked||landed||loose||exposed>0&&(rain||snow))){
        const kind=rain&&exposed?'spray':loose||snow&&exposed?'dust':'smoke'
        const rate=(locked||loose?83:rain?42:16)*scale*(i===0?1:.48)
        state.credit+=rate*dt*(locked||loose?1:exposed)*clamp(car.speed/35)+(landed?4*scale:0)
        while(state.credit>=1){
          spawn(tread,dir,axle,car.speed,kind,sign)
          state.credit--
        }
      }
      if(contact&&!car.water&&locked){
        outer.copy(tread).addScaledVector(axle,.134)
        inner.copy(tread).addScaledVector(axle,-.134)
        const dist=outer.distanceToSquared(state.a)
        if(state.valid&&dist<.69)continue
        if(state.valid&&dist<105){
          const m=bank.segments[bank.cursor]
          bank.cursor=(bank.cursor+1)%bank.segments.length
          bank.count=min(bank.count+1,bank.segments.length)
          m.a.copy(state.a);m.b.copy(state.b);m.c.copy(inner);m.d.copy(outer)
          m.strength=(rain?.61:snow?.72:.92)*(.59+.41*scrub)
          m.distance=car.distance%track.length
        }
        state.a.copy(outer);state.b.copy(inner);state.valid=true
      }else state.valid=false
    }
    for(const jet of outlets){
      if(!jet.visible)continue
      const {power,tint,flash,bore,bend}=jet.userData
      exhaustPoint(jet,p,.095)
      const glow=bore*(4.4+2.1*flash)
      billboard(glare,p,glow,glow*.82,0,tint,.29*power+.31*flash)
      if(!car.jump){
        exhaustPoint(jet,p,.41)
        spill(p,sample,tint,(rain?.19:.12)*(power+.35*flash))
      }
      // Leave vapor in world space so a turn bends the trail.
      if(rand()<dt*scale*(i?8:20)*(power+.6*flash)){
        const distance=.42+.31*rand()
        exhaustPoint(jet,p,distance)
        const a=pool[particleHead++%pool.length]
        a.kind='exhaust';a.age=0;a.life=.15+.15*rand()
        a.p.copy(p)
        a.v.copy(dir).multiplyScalar(.64*car.speed-3).addScaledVector(axle,6*bend*distance+rand()*1.9-.95)
        a.v.y+=.6+rand()
        a.spin=rand()*PI;a.size=.19+.15*rand()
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
      a.age+=dt
      const u=clamp(a.age/a.life),opacity=(1-u)*(1-u)
      const spark=a.kind==='spark',spray=a.kind==='spray',powder=a.kind==='dust'
      a.p.addScaledVector(a.v,dt)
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
        billboard(fog,a.p,size,size*.74,a.spin+u,white,.49*opacity)
        h.copy(a.v).addScaledVector(view,-player.speed).multiplyScalar(.005)
        w.crossVectors(view,h).normalize().multiplyScalar(.018*a.size)
        glare.card(a.p,w,h,white,.81*opacity)
        // A fan of detached beads expands away from each sheet of spray.
        for(let j=1;j<=4;j++){
          const scatter=u*.92,angle=a.spin*19+j*2.4
          p.copy(a.p).addScaledVector(right,scatter*cos(angle)).addScaledVector(up,scatter*sin(angle))
          const radius=.011+.023*fract(angle)
          billboard(glare,p,radius,radius*2,angle,white,.92*(1-u))
        }
      }else if(a.kind==='exhaust'){
        const size=a.size*(.35+u*1.65)
        billboard(fog,a.p,size,size*.88,a.spin+u*2,exhaustColor,.23*opacity)
      }else{
        if(spray||powder&&snow){
          a.v.multiplyScalar(Math.exp(-dt*(spray?3.8:5)))
          a.v.y-=dt*(spray?4.6:1.2)
          const size=a.size*(.196+u*1.42)
          w.copy(right).multiplyScalar(size)
          h.copy(up).multiplyScalar(size*.58).addScaledVector(view,-size*1.85)
          fog.card(a.p,w,h,spray?sprayColor:fogColor,(spray?.21:.162)*opacity)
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
      for(const state of wheels){state.valid=false;state.credit=0}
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
