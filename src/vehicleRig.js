import * as T from 'three'
import {dent} from './dents.js'

const {sin,cos,sqrt,atan2,hypot,min,max,abs,PI}=Math
const clamp=(v,a,b)=>min(b,max(a,v))
const vec=(...a)=>new T.Vector3(...a)
const UP=vec(0,1,0)

function spinMap(n){
  const data=new Uint8Array(256*256*4)
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    const a=atan2(y-127.5,x-127.5),r=hypot(y-127.5,x-127.5)/128
    const f=sin(a*n-r*2)+.27*sin(a*n*3-r*6)+.12*sin(a*n*7-r*5)
    const opacity=clamp((r-.19)*9,0,1)*clamp((1-r)*19,0,1)*(.51+.194*f+.08*sin(204*r))
    data.set([255,255,255,opacity*255],(x+256*y)*4)
  }
  const tex=new T.DataTexture(data,256,256)
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

// Each suspension corner is a four-bar linkage in the transverse plane.
// Intersect the upright's arc with the upper wishbone's to find camber.
export function suspension(root,body,wheels,R,low,finish,spokes){
  const tracks=wheels.map(w=>abs(w.hub.position.x))
  const travel=[0,0,0,0],halfTrack=tracks.reduce((a,b)=>a+b,0)*.25
  const wheelbase=wheels.find(w=>!w.frontWheel).z-wheels.find(w=>w.frontWheel).z
  const p=new T.Object3D(),axis=vec(),lower=vec(),upper=vec(),ball=vec(),top=vec(),spring=vec()
  const base=vec(),tip=vec(),strap=vec()
  let links,boots,blurMat
  if(!low){
    const cylinder=new T.CylinderGeometry(1,1,1,9)
    links=new T.InstancedMesh(cylinder,new T.MeshStandardMaterial({color:0x808690,metalness:.81,roughness:.31}),24)
    links.name='Double wishbones and damper pistons'
    const helix=new T.CatmullRomCurve3(Array.from({length:85},(_,i)=>
      vec(.043*cos(i*PI/6),i/84-.5,.043*sin(i*PI/6))))
    boots=new T.InstancedMesh(new T.TubeGeometry(helix,84,.007,5),new T.MeshStandardMaterial({color:0xc13a12,metalness:.54,roughness:.26}),4)
    boots.name='Coilover springs'
    for(const m of [links,boots]){
      m.frustumCulled=false;m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      root.add(m)
    }
    blurMat=new T.MeshStandardMaterial({
      color:finish.color,metalness:.75,roughness:.29,transparent:true,opacity:0,
      map:spinMap(spokes),depthWrite:false,side:T.DoubleSide
    })
    blurMat.name='Rotational exposure'
    const disk=new T.CircleGeometry(R*.756,60)
    for(const w of wheels){
      const blur=new T.Mesh(disk,blurMat)
      blur.name='Spoke speed envelope'
      blur.userData.standby=true
      blur.position.x=w.side*(w.blurOffset??.166)
      blur.scale.setScalar((w.radius??R)/R)
      blur.rotation.y=Math.PI/2
      w.spin.add(blur)
      w.blur=blur
    }
  }
  function link(mesh,i,a,b,r){
    p.position.copy(a).lerp(b,.5)
    axis.subVectors(b,a)
    p.scale.set(r,axis.length(),r)
    p.quaternion.setFromUnitVectors(UP,axis.normalize())
    p.updateMatrix()
    mesh.setMatrixAt(i,p.matrix)
  }
  function solve(dt,state){
    const {steer=0,speed=0,drift=false,suspension,landing=0,jump=false,brake=false,slip=0}=state
    for(let i=0;i<4;i++){
      const fallback=jump?-.066:.064*landing+(i<2?1:-1)*(brake&&speed>2?.022:0)+(i%2?-1:1)*steer*.016
      travel[i]=clamp(suspension?.[i]??fallback,-.09,.112)
    }
    const [fl,fr,rl,rr]=travel
    const compression=(fl+fr+rl+rr)*.25
    body.position.y=-compression
    body.rotation.x=clamp((rl+rr-fl-fr)*.5/wheelbase,-.055,.055)
    body.rotation.z=clamp((fl+rl-fr-rr)*.25/halfTrack,-.057,.057)
    body.updateMatrix()
    const wheelSpeed=speed*(state.wheelRate??1)
    // Ackermann geometry. All four wheels orbit the same instantaneous
    // centre on the rear axle. Work in ratios so driving straight is finite.
    const tangent=Math.tan(state.tireAngle??steer*(drift?-.27:.31))
    const curvature=tangent/wheelbase
    const wheelBlur=clamp((wheelSpeed-4)/18,0,1)
    if(blurMat)blurMat.opacity=wheelBlur*.9
    wheels.forEach((w,i)=>{
      const {hub,spin,frontWheel:front,side:s}=w
      const z=w.z,track=tracks[i],radius=w.radius??R
      const current=travel[(front?0:2)+(s===1?1:0)]
      const longitudinal=1-s*track*curvature
      const rotating=front?-atan2(tangent,longitudinal):0
      const axleRate=front?hypot(longitudinal,tangent):longitudinal*(1+slip*.22)
      spin.rotation.x=(spin.rotation.x-wheelSpeed*dt*axleRate/radius)%(2*PI)
      if(w.blur)w.blur.visible=wheelBlur>.005
      // Inboard rear wheels on the Streamliner use short concealed arms.
      const pivot=track<.55?track*.4:.335,offset=track<.55?track*.24:.19
      lower.set(s*pivot,radius-.11,z).applyMatrix4(body.matrix)
      upper.set(s*(pivot+.086),radius+.12,z).applyMatrix4(body.matrix)
      // Keep the contact patch on the road. In flight, free rebound is
      // measured relative to the lifted sprung mass instead.
      const y=radius-.11+(jump?current-compression:0)
      const arm=track-offset-pivot
      const x=lower.x+s*sqrt(max(0,arm*arm-(y-lower.y)**2))
      ball.set(x,y,z)
      const dx=upper.x-x,dy=upper.y-y,d=max(.001,hypot(dx,dy))
      const upperLen=arm-.086
      const along=(.23*.23-upperLen*upperLen+d*d)/(2*d)
      const h=sqrt(max(0,.23*.23-along*along))
      top.set(x+(along*dx+s*h*dy)/d,y+(along*dy-s*h*dx)/d,z)
      const camber=clamp(atan2(ball.x-top.x,top.y-ball.y),-.125,.125)
      hub.position.set(ball.x+s*offset-.11*sin(camber),y+.11,z)
      hub.rotation.set(0,rotating,camber,'YXZ')
      if(!links)return
      let j=i*6
      for(const sign of [-1,1]){
        base.copy(lower);base.z+=sign*.186
        link(links,j++,base,ball,.017)
        base.copy(upper);base.z+=sign*.157
        link(links,j++,base,top,.012)
      }
      spring.set(s*min(.495,track*.78),.615,z).applyMatrix4(body.matrix)
      strap.copy(lower).lerp(ball,.74)
      tip.copy(strap).lerp(spring,.49)
      link(links,j++,strap,spring,.012)
      link(links,j,strap,tip,.027)
      link(boots,i,strap,spring,1)
    })
    if(links)links.instanceMatrix.needsUpdate=boots.instanceMatrix.needsUpdate=true
  }
  solve(0,{})
  return solve
}

function scour(){
  const data=new Uint8Array(256*128*4)
  let seed=812
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<44;i++){
    const ox=rand()*184,oy=rand()*80+15,len=(256-ox)*(.28+rand()*.71),tilt=(rand()-.3)*.19
    for(let j=0;j<len;j++){
      const x=Math.floor(ox+j),y=Math.floor(oy+j*tilt+sin(j*.15+i)*.65+rand()*.8)
      if(y<0||y>125||rand()<.1)continue
      const f=((y*256)+x)*4
      data.set([21,17,18,192],f+1024)
      data.set([187,191,197,135+rand()*117],f)
    }
  }
  const map=new T.DataTexture(data,256,128)
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return new T.MeshStandardMaterial({name:'Abraded clear coat',map,transparent:true,depthWrite:false,
    metalness:.56,roughness:.49,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,side:T.DoubleSide})
}

// Calculate dents in body-local coordinates. Trim receives the same
// displacement as the skin so attached lights and vents follow it.
export function createDamage(body,length,width,contactY=.398,background=false){
  const panels=body.children.filter(o=>o.isMesh&&o.name!=='Inspection canopy'&&!o.userData.standby)
  const coat=panels.findIndex(m=>m.name==='Coachwork')
  if(coat<0)return ()=>{}
  const rest=panels.map(o=>{
    const {position,normal}=o.geometry.attributes
    return {positions:position.array.slice(),normals:normal?.array.slice(),dirty:false}
  })
  const scars=[]
  const wear=scour()
  const sample=new T.Mesh(new T.PlaneGeometry(.01,.01).toNonIndexed(),wear)
  sample.userData.standby=true;sample.visible=false;body.add(sample)
  let previous=0,worker,generation=0
  const pending=[]
  function addMark(geo){
    const mark=new T.Mesh(geo,wear)
    mark.name='Contact scrape';mark.renderOrder=1;body.add(mark);scars.push(mark)
  }
  function local(hit){
    const parts=[...panels,...scars].map(m=>m.geometry)
    const {changed,mark}=dent(parts,coat,scars.length,hit)
    for(const i of changed)if(i<panels.length)rest[i].dirty=true
    if(mark)addMark(mark)
  }
  function apply({data}){
    if(data.generation!==generation)return
    pending.shift()
    for(const {i,p,n,uv} of data.changes){
      if(uv){
        const geo=new T.BufferGeometry()
        geo.setAttribute('position',new T.BufferAttribute(p,3))
        geo.setAttribute('normal',new T.BufferAttribute(n,3))
        geo.setAttribute('uv',new T.BufferAttribute(uv,2))
        addMark(geo)
      }else{
        const part=i<panels.length?panels[i]:scars[i-panels.length]
        const {position,normal}=part.geometry.attributes
        position.array.set(p);normal.array.set(n)
        position.needsUpdate=normal.needsUpdate=true
        if(i<panels.length)rest[i].dirty=true
      }
    }
  }
  function stop(){
    worker?.terminate()
    worker=null
  }
  // Snapshot the player's mesh once. Only damaged panels come back.
  const supported=a=>a?.array instanceof Float32Array&&!a.isInterleavedBufferAttribute&&a.itemSize===3
  if(background&&typeof Worker!=='undefined'&&panels.every(({geometry:{attributes:a}})=>supported(a.position)&&supported(a.normal))){
    try{
      worker=new Worker(new URL('./dents-worker.js',import.meta.url),{type:'module'})
      worker.onmessage=apply
      worker.onerror=e=>{
        e.preventDefault();stop()
        for(const hit of pending.splice(0))local(hit)
      }
      worker.postMessage({coat,base:rest.map((part,i)=>({...part,index:panels[i].geometry.index?.array}))})
      sample.geometry.addEventListener('dispose',stop)
    }catch{stop()}
  }
  function reset(){
    generation++
    pending.length=0
    worker?.postMessage({reset:true})
    panels.forEach((m,i)=>{
      const snapshot=rest[i]
      if(!snapshot.dirty)return
      const {position,normal}=m.geometry.attributes
      position.array.set(snapshot.positions);position.needsUpdate=true
      if(snapshot.normals){normal.array.set(snapshot.normals);normal.needsUpdate=true}
      snapshot.dirty=false
    })
    for(const m of scars){body.remove(m);m.geometry.dispose()}
    scars.length=0
  }
  return state=>{
    const {damage=0,impactSide=0,hit=0,impactSpeed=0}=state
    if(damage<previous)reset()
    const change=damage-previous
    previous=damage
    if(change<.00001)return
    const event={side:impactSide,power:clamp(.26+hit*.38+impactSpeed*.013,.29,1),length,width,contactY}
    if(worker){
      pending.push(event)
      worker.postMessage({generation,hit:event})
    }else local(event)
  }
}
