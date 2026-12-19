import * as T from 'three/webgpu'
import {texture,positionWorld,bumpMap,float,vec2,uniform,uv} from 'three/tsl'
import {facade,signage,shopWindow} from './worldArt.js'
import {terrain} from './worldTerrain.js'
import {geology} from './geology.js'
import {makePine,makePalm} from './trees.js'
import {lineTunnels} from './tunnel.js'

const V=T.Vector3, PI=Math.PI, up=new V(0,1,0)
const solid=(color,roughness=.74,metalness=.08)=>new T.MeshStandardMaterial({color,roughness,metalness})
const flat=color=>new T.MeshBasicMaterial({color,toneMapped:false})

// Keep the grain at metre scale even across stretched or rotated instances.
// The two oblique projections avoid long streaks on horizontal surfaces.
function weathered(atlas,metal,quality){
  if(!quality)return solid(0xffffff,metal?.38:.78,metal?.68:.04)
  const mat=new T.MeshStandardNodeMaterial({metalness:metal?.64:.04})
  const {x,y,z}=positionWorld
  const grime=texture(atlas,vec2(x.add(z.mul(.87)),y.add(z.mul(.21))).mul(vec2(.17,.064))).r
  const grain=texture(atlas,vec2(z.sub(x.mul(.7)),y.add(x.mul(.64))).mul(metal?1.47:.52)).r
  const patina=grime.smoothstep(.24,.73)
  mat.colorNode=patina.mul(metal?.19:.32).add(metal?.76:.64).add(grain.sub(.5).mul(.29)).xxx
  mat.roughnessNode=patina.mul(-.19).add(metal?.42:.77).add(grain.mul(.17))
  if(quality===2)mat.normalNode=bumpMap(grain,float(metal?.013:.075))
  return mat
}

// Map v to travel time along a ballistic sheet so foam accelerates as it falls.
function waterfall(atlas,side){
  const geometry=new T.PlaneGeometry(1,1,32,24)
  const {position,uv:coords}=geometry.attributes
  for(let i=0;i<position.count;i++){
    const u=coords.getX(i),t=1-coords.getY(i)
    const lip=Math.sin(u*21)*.29+Math.sin(u*54)*.16
    position.setXYZ(i,-side*(5.4+9*t+lip),24-27*t*t+lip*.55,(u-.5)*(7.6+2*t))
  }
  geometry.computeVertexNormals()
  const clock=uniform(0),u=uv().x,v=uv().y
  const stream=texture(atlas,vec2(u.mul(1.6),v.mul(.39).add(clock.mul(.21)))).r
  const mist=texture(atlas,vec2(u.mul(3.8),v.mul(.93).add(clock.mul(.48)))).r
  const fade=u.mul(u.oneMinus()).smoothstep(0,.093).mul(v.smoothstep(.02,.18))
  const mat=new T.MeshStandardNodeMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,roughness:.36})
  mat.colorNode=stream.mul(.64).add(.41).mul(uniform(new T.Color(0xcde9ef)))
  mat.opacityNode=stream.mul(.68).add(mist.mul(.32)).smoothstep(.32,.84).mul(fade)
  const mesh=new T.Mesh(geometry,mat)
  return {mesh,update(t){clock.value=t}}
}

/**
 * Group all static props by shared mesh and material. Far silhouettes stay
 * resident. The packed near-detail instance buffers slide with the player.
 */
export function createWorld(scene,track,quality=1) {
  const {id,length,width}=track
  track.audioSites=[]
  const group=new T.Group()
  group.name='Scenery';scene.add(group)
  let seed=6918197+id*111
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const pick=a=>a[Math.floor(rnd()*a.length)]
  const groundMap=terrain(group,track,quality,rnd)
  const batches=new Map(), animated=[]
  const cube=new T.BoxGeometry(), pole=new T.CylinderGeometry(.5,.5,1,10)
  const cone=new T.CylinderGeometry(.04,.5,1,10)
  const drum=new T.CylinderGeometry(.455,.5,1,9)
  const globe=new T.SphereGeometry(.5,12,8)
  const cliffs=[1,2,7].includes(id)?geology(id,quality,groundMap.atlas):null
  const ring=new T.TorusGeometry(.5,.032,6,36)
  const fern=new T.IcosahedronGeometry(.5,0)
  const basic=weathered(groundMap.atlas,false,quality),steel=weathered(groundMap.atlas,true,quality),light=flat(0xffffff)
  const glass=solid(0x9eb5cf,.19,.57)
  const wall=[0,3,4,5,6].includes(id)?facade(id,rnd):null
  const adverts=id===0?[signage(),signage(true)]:[]
  const shops=id===0?shopWindow():null
  const base=new V(),baseQ=new T.Quaternion(),localQ=new T.Quaternion(),obj=new T.Object3D()
  let originD=0
  function frame(d,lateral) {
    originD=d
    const s=track.sample(d,lateral)
    base.copy(s.pos)
    baseQ.setFromAxisAngle(up,Math.atan2(-s.right.z,s.right.x))
  }
  function emit(shape,material,tint,x,y,z,w,h,depth,rx=0,ry=0,rz=0,lod=1) {
    const k=shape.id+'|'+material.id
    if(!batches.has(k))batches.set(k,{shape,material,items:[]})
    obj.position.set(x,y,z).applyQuaternion(baseQ).add(base)
    obj.scale.set(w,h,depth)
    if(rx?.isQuaternion)obj.quaternion.copy(baseQ).multiply(rx)
    else obj.quaternion.copy(baseQ).multiply(localQ.setFromEuler(new T.Euler(rx,ry,rz,'YXZ')))
    obj.updateMatrix()
    batches.get(k).items.push({m:obj.matrix.clone(),c:new T.Color(tint),d:originD,lod})
  }
  const block=(color,...args)=>emit(cube,basic,color,...args)
  const neon=(color,...args)=>emit(cube,light,color,...args)
  const beam=(a,b,r,color,mat=steel,lod=1)=>{
    const p=new V(...a),q=new V(...b),dir=q.clone().sub(p)
    p.lerp(q,.5)
    const h=dir.length()
    emit(pole,mat,color,p.x,p.y,p.z,r,h,r,new T.Quaternion().setFromUnitVectors(up,dir.normalize()),0,0,lod)
  }
  const tint=[0x1dbbff,0xff1b76,0x38fff7,0xfc5343,0x845bff,0xdaf6ff]
  const roofs=[0x9f4a2d,0xc8613f,0xc77653,0xa54226]
  const pointList=[]
  for(let d=0;d<length;d+=8) {
    pointList.push(track.sample(d).pos)
    for(const f of track.forks)if(d>=f.start&&d<=f.end)pointList.push(track.sample(d,f.offset(d)).pos)
  }
  function clear(radius){
    const r=radius+width*.5+1.9
    for(const p of pointList)if((base.x-p.x)**2+(base.z-p.z)**2<r*r)return false
    return true
  }
  function edge(d,s) {
    let b=width*.5
    for(const f of track.forks)if(d>=f.start&&d<=f.end&&s===f.side)b=Math.max(b,Math.abs(f.offset(d))+f.width*.5)
    return b
  }
  const tunnels=[]
  const marks=({0:[[.295,.35],[.78,.82]],2:[[.435,.47]],6:[[.56,.615]],7:[[.695,.74]]})[id]||[]
  for(let [a,b] of marks){
    const span=(b-a)*length
    let start=a*length
    for(let tries=0;tries<80;tries++,start=(start+17)%(length-span)){
      if(start<90||tunnels.some(([a,b])=>start<b+60&&start+span>a-60))continue
      if([...track.forks,...track.ramps].some(f=>f.start<start+span+25&&f.end>start-130))continue
      tunnels.push([start,start+span]);break
    }
  }
  function inTunnel(d) {
    d=(d%length+length)%length
    for(const [a,b] of tunnels)if(d>=a&&d<=b){
      const u=Math.min(1,(d-a)/14,(b-d)/14)
      return u*u*(3-2*u)
    }
    return 0
  }
  function tower(d,side,depth,w,h,far=false){
    frame(d,side*depth)
    if(!clear(w*.74))return
    const ground=groundMap.ground(base.x,base.z)-base.y
    const bottom=Math.min(-2,ground-3)
    const tintColor=pick(id===0?[0xadbfea,0xbbdbff,0xe4eeff,0xd6cfe5,0xffe5dd]:[0x98bddb,0xffe5bf,0x9bd0ee,0xd5e6ee])
    const trim=id===0?0x192136:0xbccdd7
    const crown=pick(tint)
    const segments=Math.min(6,Math.max(1,Math.round(h/(w*1.8))))
    let wd=w
    for(let j=0;j<segments;j++){
      const hh=(h-bottom)/segments,y=bottom+hh*(j+.5)
      if(j>0&&rnd()<.5)wd*=.88
      emit(cube,wall,tintColor,0,y,0,wd,hh,wd*.94,0,0,0,2)
      block(trim,0,y+hh/2,0,wd+.25,.65,wd*.94+.25,0,0,0,2)
      if(!far){
        for(const e of [-1,1]){
          block(trim,-side*wd*.5,y,e*wd*.463,.43,hh,.5)
          if(id===0&&e===1&&rnd()<.64)neon(crown,-side*(wd*.5+.23),y,e*wd*.463,.12,hh,.2)
        }
      }
    }
    block(trim,0,h+.7,0,wd*.7,1.45,wd*.72,0,0,0,2)
    if(rnd()>.47){
      emit(pole,steel,trim,0,h+w*.36,0,.4,w*.72,.4,0,0,0,2)
      emit(globe,light,0xff3021,0,h+w*.72,0,.6,.6,.6,0,0,0,2)
    }
    if(id===5&&rnd()>.45) {
      emit(cone,steel,0xf5e0bf,0,h+w*.68,0,wd*.82,w*1.36,wd*.82,0,0,0,2)
    }
    if(far)return
    const front=-side*(w*.5+.35)
    if(id===0){
      // Illuminated shopfronts and an outward-facing blade sign.
      const ad=Math.floor(rnd()*6), c=tint[ad]
      block(0x141b2a,front,3,0,.75,6.5,w*.95)
      if(ad%2===0){
        const x=front-side*1.16
        block(0x1b222f,x,4.74,0,2.17,.21,.81*w)
        for(let i=-3;i<=3;i++){
          const z=w*.108*i
          beam([x-side*.96,4.82,z],[x+side*.57,5.78,z],.055,0x8395aa,steel,0)
          neon(0xffce88,x,4.58,z,1.33,.061,.095,0,0,0,0)
          if(ad!==2)continue
          emit(globe,light,0xe8402a,x-side*.89,4.08,z,.6,.8,.6,0,0,0,0)
          emit(pole,steel,0x2d2124,x-side*.89,4.11,z,.33,1,.33,0,0,0,0)
        }
      }
      for(const sign of [-1,1]){
        const z=w*sign*.405
        for(let j=0;j<3;j++)beam([front,6.48,z+j*.17],[front,h-.37,z+j*.17],.097,0x527085,steel,0)
        for(let j=0;j<3;j++)block(0x232c38,front-side*.22,7.5+2.6*j,z,.69,.88,1.15,0,0,0,0)
      }
      neon(c,front-side*.41,5.95,0,.15,.18,w*.95)
      for(let j=0;j<5;j++){
        const z=w*(j-2)*.18
        emit(cube,shops,[0xeeefff,0xffd1bc,0x9bd8ff][(j+ad)%3],front-side*.4,2.7,z,.2,4.9,.165*w,0,0,0,0)
        block(0x162137,front-side*.51,2.7,z+.086*w,.24,5.1,.18)
        if(j===2||j===4)neon(c,front-side*.67,2.92,z+.087*w,.058,4.5,.065)
      }
      const sw=Math.min(12,w*.81),sh=sw*.375
      emit(adverts[0].panels[ad],adverts[0].mat,0xffffff,front-side*.16,6.7+sh/2,0,sw,sh,1,0,-side*PI/2,0)
      const x=front-side*1.44,y=Math.min(h-5,12+rnd()*8),z=.39*w
      block(0x12162a,x,y,z,2.9,11.6,.48)
      emit(adverts[1].panels[(ad+2)%6],adverts[1].mat,0xffffff,x,y,z+.25,2.8,11.5,1)
      neon(c,x-side*1.46,y,z,.08,11.6,.42)
      if(h>22&&rnd()>.25){
        const panel=(ad+1)%6
        emit(adverts[0].panels[panel],adverts[0].mat,0xffffff,0,h*.68,w*.47+.04,w*.95,w*.355,1)
      }
    }else{
      for(let j=-2;j<=2;j++)emit(pole,steel,0xb69e74,front,3,j*w*.18,.55,7,.55,0,0,0,0)
      block(0xded4bf,front,6.5,0,2,.65,w)
      const gold=0xe1bf80
      for(let i=-3;i<=3;i++){
        if(Math.sin(d)<0){
          emit(cube,steel,gold,front,6.8+h*.31,w*i*.14,.65,h*.62,.32,0,.45,0,1)
        }else for(let j=0;j<3;j++){
          const y=7+j*6, z=i*w*.14
          beam([front,y,z],[front,y+6,z+(j%2?-1:1)*w*.13],.23,gold,steel)
        }
      }
      for(let i=1;i<=3;i++)block(0xffefbf,front-side*.23,6.8+i*6,0,1.18,.18,w*.95)
    }
  }
  function villa(d,s,dist,w,h){
    frame(d,s*dist)
    if(!clear(w*.76))return
    const bottom=Math.min(groundMap.ground(base.x,base.z),groundMap.waterLine)-base.y-2
    const color=pick(id===3?[0xf6dba7,0xffb898,0xffdfc9,0xf2cd84,0xffede6]:[0xf6f5f4,0xe6f4ff,0xfff8ee,0xffe4bf])
    block(0xa59586,0,bottom/2,0,w+.4,-bottom+1,w+.5)
    emit(cube,wall,color,0,h/2,0,w,h,w)
    const roof=pick(roofs)
    for(const i of [-1,1]){
      block(roof,i*w*.26,h+w*.063,0,w*.57,.35,w*1.08,0,0,-i*.275)
      block(0xeee0c7,-s*(w*.5+.08),h*.35,i*w*.24,1.15,.23,w*.32,0,0,0,0)
      for(let j=-2;j<=2;j++)block(0x453e3c,-s*(w*.5+.59),h*.35+.5,i*w*.24+j*w*.07,.07,1,.07,0,0,0,0)
      block(0x493f38,-s*(w*.5+.59),h*.35+1,i*w*.24,.08,.09,w*.34,0,0,0,0)
    }
    block(0xf5dcc1,0,h-.1,0,w*1.06,.45,w*1.06)
    block(0xc27c61,w*.28,h+.96,w*.27,.74,2.7,.84)
    // Downpipes, quoins, exposed ridge tiles and canvas shop awnings.
    for(const j of [-1,1]){
      const x=-s*(w*.5+.085)
      beam([x,bottom,w*.47*j],[x,h,w*.47*j],.16,0x5e4940)
      for(let k=0;k<12;k++)block(0xf4dec6,x,(k+.5)*.45,w*.484*j,.22,.412,k%2?.37:.56,0,0,0,0)
    }
    for(let z=-w*.5;z<w*.5;z+=.64)emit(pole,basic,roof,0,h+w*.148,z,.36,.655,.36,PI/2,0,0,0)
    const dye=id===3?[0x983532,0x48674d,0x9b643c]:[0x246095,0x1f8a86,0xe0a437]
    const canvas=dye[Math.abs(Math.floor(d/8))%3]
    if(Math.sin(d*1.17)>-.37){
      for(let j=-8;j<=8;j++){
        const x=-s*(w*.5+.96),z=w*j*.045,shade=j%2?canvas:0xffecd1
        block(shade,x,3.33,z,2,.062,w*.0452,0,0,s*.26,0)
        block(shade,x-s*.954,2.975,z,.058,.25,w*.0452,0,0,0,0)
      }
      for(let j=-2;j<=2;j++)beam([-s*(w*.5+.1),2.44,w*.18*j],[-s*(w*.5+1.9),3.07,w*.18*j],.062,0x48372d,steel,0)
    }
    for(let i=-1;i<=1;i+=2){
      const x=-s*(w*.5+.45),z=i*w*.24,y=h*.35+.78
      block(0x723f30,x,y,z,.4,.31,1.89,0,0,0,0)
      for(let j=-4;j<=4;j++){
        emit(fern,basic,j%3?0x465c2e:0x729342,x,y+.23,z+j*.195,.54,.48+.15*Math.sin(d+j),.57,0,j,0,0)
        emit(fern,basic,id===3?0xd93149:0xf591db,x-s*.22,y+.32+.089*Math.cos(j),z+j*.19,.18,.15,.17,0,j,0,0)
      }
    }
    if(id===3){
      // Arcaded quay, with alternating stone lintels.
      block(0xcebeaa,-s*w*.54,-.52,0,w*.42,1,w+.1)
      for(let i=-2;i<=2;i++){
        const z=i*w*.2
        emit(pole,basic,0x9b7451,-s*w*.75,bottom*.5,z,.3,-bottom+.9,.3)
        emit(pole,basic,0xf3ede1,-s*w*.75,.61,z,.32,.15,.32)
      }
    }
  }
  const palm=[4,5,6].includes(id)?makePalm():null
  const fir=id===7?makePine():null
  function tree(d,s,dist,pine=false){
    frame(d,s*dist)
    if(!clear(1.7))return
    const y=groundMap.ground(base.x,base.z)-base.y
    if(y+base.y<=groundMap.waterLine+.1&&[2,3,6].includes(id))return
    const h=(pine?6:5)+rnd()*(pine?13:6)
    const lean=(rnd()-.5)*h*.28
    if(pine){
      emit(drum,basic,0x554330,0,y+h*.26-1,0,h*.025,h*.67+2,h*.025,0,0,0,1)
      const spread=h*(.77+rnd()*.23)
      emit(fir.geometry,fir.material,pick([0x465f47,0x626f47,0x374e3f,0x738258]),0,y+h*.09,0,spread,h*.91,spread,0,rnd()*PI,lean*.27/h,1)
    }else{
      beam([0,y-1,0],[lean,y+h,0],.32,0x9c7451,basic)
      for(let j=0;j<12;j++){
        const k=(.28+rnd()*.16)*h
        emit(palm.geometry,palm.material,pick([0x427343,0x599844,0x8db44a,0x67a04d]),lean,y+h,0,k,k,k,0,j*2.4,rnd()-.14)
      }
    }
  }
  function rock(d,s,dist,k) {
    frame(d,s*dist)
    if(!clear(k*.72))return
    let bottom=groundMap.ground(base.x,base.z)-base.y
    const h=k*(.7+rnd()*1.25)
    const c=pick(id===1?[0xd4784d,0xb55e42,0xe58d5b,0xc7744d]:id===2?[0x9bcbde,0xb5deef,0xd8eff8,0x414858]:[0x968b7e,0x695e52,0x807e78,0x9c9484])
    const yaw=rnd()*PI,roll=(rnd()-.5)*.21
    const shape=pick(cliffs.shapes)
    const height=h*(id===1?.62+.48*Math.sin(d*.009)**2:1.22)
    emit(shape,cliffs.surfaces,c,0,bottom,0,k,height,k*.94,0,yaw,roll,k>20?2:1)
    if(id===1&&k>13){
      // Broken shoulders at the foot of the larger mesas.
      emit(shape,cliffs.surfaces,c,-s*k*.18,bottom,k*.37,k*.72,height*.45,k*.89,0,-yaw,roll)
    }
  }
  function yacht(d,s,dist) {
    frame(d,s*dist)
    if(!clear(8)||groundMap.ground(base.x,base.z)>groundMap.waterLine)return
    base.y=groundMap.waterLine
    const size=.75+rnd()*.5
    baseQ.multiply(localQ.setFromAxisAngle(up,rnd()*4))
    emit(globe,basic,0xe9eaef,0,0,0,4.8*size,2.7,15*size)
    block(0xf7f3e1,0,1,0,3.8*size,.7,10*size)
    block(0x344858,0,1.8,0,3.1*size,.95,5.4*size)
    block(0xffffff,0,2.35,0,3.4*size,.21,6*size)
    beam([0,2,0],[0,11*size,0],.1,0xe4e1dc)
    beam([0,1,-5*size],[0,11*size,0],.034,0xd5d5de)
    beam([0,1,5*size],[0,11*size,0],.034,0xd5d5de)
    neon(0xff5148,0,10.4*size,0,.13,.38,1.42)
  }
  function launchSite(d,s,dist) {
    frame(d,s*dist)
    if(!clear(16))return
    base.y=groundMap.ground(base.x,base.z)
    track.audioSites.push({distance:d,offset:s*dist,position:base.clone()})
    block(0x858e92,0,-1,0,23,6,21,0,0,0,2)
    const rocket=new T.Group(),plumes=[]
    rocket.position.copy(base);rocket.quaternion.copy(baseQ);group.add(rocket)
    const hull=solid(0xdbe3ea,.32,.34),ink=solid(0x17202f,.38,.42),infra=solid(0xe94713)
    const exhaust=new T.MeshBasicMaterial({color:new T.Color(4,1.2,.15),transparent:true,opacity:.76,blending:T.AdditiveBlending})
    const launchY=base.y
    function shell(mesh,mat,x,y,r,len){
      const o=new T.Mesh(mesh,mat)
      o.position.set(x,y,0);o.scale.set(r,len,r);rocket.add(o)
      return o
    }
    const nose=new T.LatheGeometry(Array.from({length:17},(_,i)=>new T.Vector2(.5*Math.cos(i/16*PI/2),.85*Math.sin(i/16*PI/2))),28)
    for(const side of [-1,0,1]){
      const r=side===0?5.4:2.6,h=side===0?47:30,x=side*4.15
      shell(pole,hull,x,4+h*.5,r,h)
      shell(nose,hull,x,4+h,r,1.9*r)
      shell(pole,ink,x,4+h*.83,r*1.018,r)
      shell(pole,infra,x,4+h*.23,r*1.012,r*.36)
      shell(drum,ink,x,3,r*.7,3)
      const jet=shell(cone,exhaust,x,0,r*.66,1)
      jet.rotation.z=PI;plumes.push(jet)
    }
    for(let k=0;k<10;k++){
      const y=2+5*k
      block(0xb94925,8,y,0,5,.46,5,0,0,0,2)
      for(const i of [-1,1]){
        beam([8+i*2,y,-2],[8+i*2,y+5,2],.39,0xcd673a,steel,2)
        beam([8+i*2,y,-2],[8+i*2,y+5,-2],.4,0xe1e3da,steel,2)
        beam([6,y,i*2],[10,y+5,i*2],.38,0xf2ded2,steel,2)
      }
    }
    const arm=new T.Group()
    arm.position.set(8,41,0).applyQuaternion(baseQ).add(base)
    const armMesh=new T.Mesh(new T.BoxGeometry(6,.78,1.65),solid(0xe4a43c))
    armMesh.position.x=-3;arm.add(armMesh);group.add(arm)
    animated.push(t=>{arm.rotation.y=2*Math.sin(t*.31)+.7})
    const steam=new T.InstancedMesh(globe,new T.MeshBasicMaterial({color:0xe9f7ff,transparent:true,opacity:.15,depthWrite:false}),18)
    steam.position.copy(base)
    group.add(steam);steam.frustumCulled=false
    let ignition=null
    animated.push((t,distance,raceTime)=>{
      if(raceTime===0)ignition=null
      if(raceTime>0&&ignition===null&&distance>d-158)ignition=raceTime
      const elapsed=ignition===null?0:Math.max(0,raceTime-ignition)
      rocket.position.y=launchY+elapsed*elapsed*2.6
      rocket.visible=elapsed<14
      for(const jet of plumes){
        jet.visible=elapsed>0
        jet.scale.y=Math.min(17,elapsed*17)*(1+.13*Math.sin(t*39))
        jet.position.y=1.5-jet.scale.y*.5
      }
      for(let j=0;j<18;j++){
        const a=(t*.28+j/18)%1
        obj.position.set(Math.cos(j*52)*4+a*a*18,3+a*17,Math.sin(j*634)*3)
        obj.scale.setScalar((5+a*14)*Math.sin(a*PI));obj.updateMatrix()
        steam.setMatrixAt(j,obj.matrix)
      }
      steam.instanceMatrix.needsUpdate=true
    })
  }
  function landmark(d,s,dist) {
    frame(d,s*dist)
    if(!clear(14))return false
    base.y=groundMap.ground(base.x,base.z)
    track.audioSites.push({distance:d,offset:s*dist,position:base.clone()})
    if(id===0){
      // Tapered lattice observation mast with twin decks.
      for(let i=0;i<12;i++){
        const y=i*9,r=10*(1-i/12)**2+.45,n=10*(1-(i+1)/12)**2+.45
        const col=i%3===2?0xffdccb:0xff562d
        for(const side of [-1,1]){
          for(const j of [-1,1]){
            beam([r*side,y,r*j],[n*side,y+9,n*j],.77,col,light,2)
            beam([r*side,y,r*j],[-n*side,y+9,n*j],.25,col,light,2)
            beam([r*side,y,r*j],[n*side,y+9,-n*j],.25,col,light,2)
          }
        }
        if(i===4||i===7){
          const w=i===4?18:10
          block(0x102030,0,y,0,w,5,w,0,0,0,2)
          neon(0xffc05a,0,y,0,w+.2,1.2,w+.2,0,0,0,2)
        }
      }
    }
    if(id===3){
      const y=groundMap.waterLine-base.y
      block(0x9f6349,0,y*.5,0,13,y+5,13,0,0,0,2)
      emit(cube,wall,0xffb98e,0,y+21,0,10,44,10,0,0,0,2)
      block(0xfef3d6,0,y+44,0,11.4,2,11.4,0,0,0,2)
      emit(cone,basic,0x487275,0,y+54,0,12,19,12,0,0,0,2)
      emit(globe,steel,0xe9c165,0,y+64,0,1.8,1.8,1.8,0,0,0,2)
    }
    if(id===1||id===2){
      const sand=id===1
      emit(drum,steel,0xd6d8dc,0,17,0,1.55,38,1.55,0,0,0,2)
      block(0xd1d7d9,0,36,0,2.4,2.3,5,0,0,0,2)
      const rotor=new T.Group()
      rotor.position.set(0,36,2.8).applyQuaternion(baseQ).add(base)
      rotor.quaternion.copy(baseQ);group.add(rotor)
      const mat=solid(sand?0xd9b896:0xf8faf9)
      for(let j=0;j<3;j++){
        const a=j*2*PI/3,blade=new T.Mesh(new T.CylinderGeometry(.1,1,17,5),mat)
        blade.rotation.z=a;blade.scale.z=.26;blade.position.set(-Math.sin(a)*8.5,Math.cos(a)*8.5,0);rotor.add(blade)
      }
      animated.push(t=>{rotor.rotation.z=t*.85})
    }
    if(id===5) {
      for(let j=0;j<9;j++){
        const w=24-2*j,y=16+j*30
        emit(drum,glass,0xb1d7e8,0,y,0,w,31,w*.8,0,j*.23,0,2)
        for(let k=0;k<5;k++)emit(pole,steel,0xf0d7b6,0,y+6*k-12,0,w+.24,.65,w*.82,0,j*.23,0,2)
      }
      emit(cone,steel,0xc5dce8,0,292,0,6,57,6,0,0,0,2)
    }
    if(id===6){
      const y=groundMap.waterLine-base.y
      emit(drum,basic,0x817268,0,y*.5,0,16,Math.max(4,y+6),16,0,0,0,2)
      for(let i=0;i<6;i++)emit(drum,basic,i%2?0xfefff4:0xd34032,0,y+4*i+2,0,6-i*.4,4.05,6-i*.4,0,0,0,2)
      emit(pole,steel,0x374956,0,y+24,0,5.5,.7,5.5,0,0,0,2)
      emit(pole,light,0xffecaa,0,y+25.6,0,3.3,2.7,3.3,0,0,0,2)
      emit(cone,basic,0xad2721,0,y+28,0,5,2.6,5,0,0,0,2)
    }
    if(id===7){
      emit(cliffs.shapes[0],cliffs.surfaces,0x8e8882,0,0,0,26,43,26,0,0,0,2)
      const {mesh:falls,update}=waterfall(groundMap.atlas,s)
      falls.position.copy(base);falls.quaternion.copy(baseQ);group.add(falls);falls.frustumCulled=false
      animated.push(update)
    }
    return true
  }
  lineTunnels(group,track,tunnels)
  for(const [start,end] of tunnels){
    for(let d=start;d<end;d+=3.8){
      frame(d,0)
      const roof=8.6,half=width*.5+1.65
      const cladding=id===0?0x273444:0x777b79
      block(cladding,0,roof,0,half*2+1,1.1,5.6)
      for(const s of [-1,1]){
        block(cladding,s*half,3,0,1,11.25,5.4)
        const x=s*(half-1)
        const k=Math.round((d-start)/3.8)
        block(0x293642,s*width*.26,7.49,0,.62,.19,3.25)
        neon(new T.Color(3.7,4.7,5.1),s*width*.26,7.36,0,.32,.08,2.6)
        if(k%3===0){
          block(0x617583,x,3.16,0,.22,4.58,.34)
          block(0x65707b,x-s*1.18,6.42,0,.23,3.22,.34,0,0,s*.814)
          block(0x434b58,x*.376,7.44,0,(half-3.19),.23,.33)
          neon(0xff9e37,x-s*.12,2.83,0,.045,.58,.17)
        }
        if(k%7===2){
          block(0x25303a,x,2.19,0,.26,2.89,1.62)
          block(0xa1392a,x-s*.13,2.15,0,.094,2.36,1.29)
          neon(0x33f7a0,x-s*.23,3.56,0,.11,.25,1.33)
          for(const a of [-1,1])block(0xabbaba,x-s*.21,2.13,a*.09,.074,.57,.048)
        }
        if(d===start||d+3.8>=end){
          block(0x63717c,s*(half+1),3.8,0,2.5,11,3.8)
          neon(0xffb52e,s*(half-.35),3.8,0,.17,8,3.88)
        }
      }
    }
  }
  function viaduct(d,rail){
    if(inTunnel(d)||track.ramps.some(r=>Math.abs(r.end-d)<105))return
    const left=edge(d,-1)+4,right=edge(d,1)+4,deck=12
    frame(d,0)
    block(0x626e7a,0,deck,0,106,1.15,rail?5:10)
    for(const s of [-1,1]){
      const x=s*(s===1?right:left)
      block(0x757e89,x,3,0,2,17,4)
      block(0x909ba4,x,10.6,0,4,.95,8)
      if(rail){
        for(let k=-5;k<=5;k++){
          beam([k*9,deck+.5,s*2.36],[k*9+4.5,deck+5.3,s*2.36],.39,0x813c26)
          beam([k*9+4.5,deck+5.3,s*2.36],[k*9+9,deck+.5,s*2.36],.39,0x813c26)
        }
        block(0x993e2b,0,deck+5.3,s*2.36,106,.5,.47)
      }else{
        block(0x33485b,0,deck+.83,s*4.7,106,1.2,.48)
        neon(id===0?0x5edaff:0xffdb9c,0,deck+.94,s*4.96,106,.12,.08)
        block(0x384350,0,deck-.91,s*3,106,.94,.67)
      }
    }
  }
  for(const s of [-1,1]){
    for(let d=0;d<length;){
      const verge=edge(d,s)
      if(!inTunnel(d)){
        if(id===0||id===5){
          const w=12+15*rnd()+(id===5?7:0)
          const dist=verge+w*.66+(id===5?7:4)+rnd()*4
          tower(d,s,dist,w,(id===5?43:20)+rnd()**2*(id===5?132:78))
          if(rnd()<.8)tower(d,s,dist+34+rnd()*45,19+rnd()*22,55+rnd()*117,true)
          if(id===5)tree(d,s,verge+3.4)
          d+=w+1+rnd()*4;continue
        }
        if(id===3||id===6){
          const w=8+rnd()*9
          if(id===3||s===-1){
            const canal=id===3&&(Math.sin(d*.015+.55)*s>0)
            villa(d,s,verge+(id===3?6:4)+w*.72+(canal?15:0),w,9+rnd()*11)
          }else if(rnd()<.6)yacht(d,s,verge+45+rnd()*47)
          if(id===6)tree(d,s,verge+3)
          d+=w+1+rnd()*3;continue
        }
        if(id===1||id===2||id===7){
          const k=8+rnd()*27
          if(rnd()>.22)rock(d,s,verge+k*.84+rnd()*12,k)
          if(rnd()>.44)rock(d,s,verge+6,3+rnd()*2)
          if(id===7){
            for(let j=0;j<7;j++)tree(d+rnd()*16,s,verge+4+rnd()*37,true)
          }
        }
        if(id===4){
          for(let j=0;j<6;j++)tree(d+rnd()*13,s,verge+4+rnd()*29)
          frame(d,s*(verge+6))
          emit(pole,steel,0xb9c4d2,0,1.6,0,1.2,14.25,1.2,PI/2)
          block(0x494f52,0,.25,0,1.7,2.4,.68)
          for(const z of [-4.5,4.5]){
            emit(pole,steel,0x384755,0,1.6,z,1.42,.22,1.42,PI/2,0,0,0)
            emit(pole,basic,0xd98546,0,1.6,z+.24,1.217,.23,1.217,PI/2,0,0,0)
            for(let j=0;j<8;j++){
              const a=j*PI/4
              emit(pole,steel,0x9dabb7,.66*Math.cos(a),1.6+.66*Math.sin(a),z,.07,.31,.07,PI/2,0,0,0)
            }
          }
          for(let j=0;j<3;j++)emit(pole,steel,j?0x848992:0xb64623,-s*.77,1.1+j*.26,0,.17,14.25,.17,PI/2)
          emit(ring,steel,0xf55c31,-s*1.15,1.65,0,.84,.84,.84,0,PI/2,0,0)
          beam([-s*1.22,1.65,0],[0,1.65,0],.13,0x4a5664,steel,0)
          for(let j=0;j<3;j++)beam([-s*1.15,1.65,0],[-s*1.15,1.65+.4*Math.cos(j*2.094),.4*Math.sin(j*2.094)],.045,0xd43320,steel,0)
          if(rnd()<.26&&Math.abs(d-154)>42&&Math.abs(d-length*.5)>45){
            frame(d,s*(verge+33))
            if(clear(20)){
              emit(cube,wall,0xb7ccdc,0,6,0,24,18,30)
              block(0xeeeeed,0,15,0,25,.9,31)
              block(0x3a4757,-s*12.02,4,0,.25,9,18)
              neon(0xff6622,-s*12.23,9.2,0,.19,.46,19)
            }
          }
        }
      }
      d+=id===4?13:15
    }
  }
  if(id===4){
    launchSite(154,1,32);launchSite(length*.5,-1,36)
  }else{
    const landmarks=id===0?[124,length*.63]:[83,length*.31,length*.55,length*.82]
    landmarks.forEach((d,i)=>{
      const s=i%2?1:-1
      for(let j=0;j<12;j++)if(landmark(d+j*13,s,id===3?39:id===7?24:54))break
    })
  }
  if(id===3){
    // Carved masonry pedestrian bridges span the central causeway.
    const arch=new T.Shape()
    arch.moveTo(-15,-7);arch.lineTo(-10,-7);arch.lineTo(-10,2.3)
    arch.bezierCurveTo(-10,10.3,10,10.3,10,2.3)
    arch.lineTo(10,-7);arch.lineTo(15,-7);arch.lineTo(15,8)
    arch.quadraticCurveTo(0,11.6,-15,8);arch.closePath()
    const span=new T.ExtrudeGeometry(arch,{depth:3.3,bevelSegments:3,bevelSize:.09,bevelThickness:.11,curveSegments:24})
    for(let d=102;d<length;d+=402){
      if(track.forks.some(f=>f.start-30<d&&f.end+30>d)||track.ramps.some(r=>Math.abs(r.end-d)<120))continue
      frame(d,0)
      emit(span,basic,0xb78057,0,0,-1.65,1,1,1)
      for(let k=-20;k<=20;k++){
        const x=k*.72, y=9.8-.008*x*x
        block(0xffe1b6,x,y,1.83,.72,.28,.26,0,0,-.016*x)
        block(0xeed3af,x,y+.55,1.8,.12,1.02,.15)
        block(0xf0d0ae,x,y+1.06,1.8,.75,.2,.32,0,0,-.016*x)
      }
      for(let k=-14;k<=14;k++){
        const a=k*PI/29
        block(0xffdbad,10.2*Math.sin(a),2.3+6.21*Math.cos(a),1.8,1.02,.41,.32,0,0,-Math.atan(.6*Math.tan(a)))
      }
    }
    const hull=new T.BufferGeometry(),vv=[],faces=[],lines=[]
    const profile=[[-1,.45],[-.72,.06],[0,-.13],[.72,.06],[1,.45],[.94,.49],[.78,.22],[0,.14],[-.78,.22],[-.94,.49],[-1,.45]]
    for(let i=0;i<=36;i++){
      const t=i/18-1, w=.68*(1-.97*t*t), y=.66*t**6
      for(let j=0;j<profile.length;j++){
        const [x,h]=profile[j],n=vv.length/3,a=n-profile.length
        vv.push(x*w,y+h,t*4.56)
        if(i&&j)faces.push(a-1,n-1,n,a-1,n,a)
      }
      lines.push(new V(w,y+.475,t*4.56))
    }
    hull.setAttribute('position',new T.Float32BufferAttribute(vv,3));hull.setIndex(faces);hull.computeVertexNormals()
    const hullMat=solid(0x1d1e26,.31,.28);hullMat.side=T.DoubleSide
    const rail=new T.TubeGeometry(new T.CatmullRomCurve3(lines),36,.037,6)
    for(let d=23;d<length;d+=51){
      const s=Math.sign(Math.sin(d*.015+.55))
      frame(d,s*(edge(d,s)+10))
      if(!clear(4))continue
      base.y=groundMap.waterLine
      emit(hull,hullMat,0xffffff,0,0,0,1,1,1)
      for(const rot of [0,PI])emit(rail,steel,0xe9ab56,0,0,0,1,1,1,0,rot)
      for(const z of [-1.7,-.45,1.6])block(0x933932,0,.59,z,.95,.38,.28)
      beam([-.5,.54,1.5],[-2.5,.05,3.9],.065,0xb4916e)
      for(const j of [-1,1]){
        for(let k=0;k<11;k++)emit(pole,basic,k%2?0xe6dfc7:0x963332,-s*1.25,.34*k-.32,3.5*j,.32,.345,.32)
        emit(globe,steel,0xc9a269,-s*1.25,3.38,3.5*j,.38,.43,.38)
      }
    }
  }
  if([0,1,4,5,7].includes(id)){
    for(let d=id===0?78:169;d<length;d+=id===0?242:421)viaduct(d,id===1||id===7)
  }
  if(cliffs){
    // Fractured blocks at the foot of each cliff and tufts on the warmer verges.
    const stone=new T.DodecahedronGeometry(.5,0)
    const corners=stone.attributes.position
    for(let i=0;i<corners.count;i++){
      const x=corners.getX(i),y=corners.getY(i),z=corners.getZ(i)
      const r=.93+.17*Math.sin(14*x+z*5+y*8)
      corners.setXYZ(i,r*x,r*y,r*z)
    }
    stone.computeVertexNormals()
    const rubble=id===1?[0x87422c,0x965439,0xc48050,0xca9664]:id===2?[0x234052,0x70929d,0xbce6e8,0xdef7ff]:[0x6e6c68,0xa39884,0x8f8779,0x63584a]
    for(let d=13;d<length;d+=5.8){
      if(inTunnel(d))continue
      for(const s of [-1,1]){
        const offset=edge(d,s)+2.9+rnd()*9
        frame(d,s*offset)
        if(!clear(.72))continue
        const y=groundMap.ground(base.x,base.z)-base.y
        if(id===2&&base.y+y<groundMap.waterLine)continue
        const size=.25+2.36*rnd()**2
        for(let j=0;j<5;j++){
          const r=j===0?size:size*(.13+rnd()*.42)
          const x=(rnd()-.5)*2,z=(rnd()-.5)*2.6
          const pt=new V(x,0,z).applyQuaternion(baseQ).add(base)
          const floor=groundMap.ground(pt.x,pt.z)-base.y
          emit(stone,basic,pick(rubble),x,floor+r*.089,z,r*1.12,r*(id===2?1.47:.71),r*.91,.25*rnd(),rnd()*3,rnd()*.6,0)
        }
        if(id===2||rnd()<.33)continue
        for(let j=0;j<8;j++){
          const a=j*PI*.25,h=.32+.66*rnd()
          const col=id===1?pick([0xa0763d,0xc4a269,0x63583d]):pick([0x2d461e,0x5b7831,0x8c8c4a])
          emit(fern,basic,col,Math.sin(a)*.44,y+h*.19,Math.cos(a)*.44,.26,h,.3,.9*Math.cos(a),0,-.8*Math.sin(a),0)
        }
      }
    }
  }
  if(id===1)for(let d=62;d<length;d+=624){
    const s=d%1248===62?-1:1
    frame(d,s*(edge(d,s)+13))
    if(!clear(8))continue
    base.y=groundMap.ground(base.x,base.z)
    const rust=0x663626
    // Old ore hoppers with a cantilevered inspection walk and crossing braces.
    for(const j of [-1,1]){
      const z=j*3.1
      emit(pole,steel,0x994c2c,0,7,z,4.76,6.6,4.76)
      emit(cone,steel,0x64352a,0,3,z,4.8,1.96,4.8,PI)
      emit(cone,steel,0xb18969,0,10.9,z,4.94,1.28,4.94)
      for(let k=0;k<6;k++)emit(pole,steel,rust,0,4.21+k*1.16,z,4.87,.114,4.87)
      for(const a of [-1,1]){
        for(const b of [-1,1]){
          block(rust,2*a,1.82,z+2*b,.28,6.7,.28)
          beam([2*a,0,z+2*b],[2*a,4,z-2*b],.16,rust)
        }
      }
    }
    block(rust,-s*2.87,6.12,0,1.3,.17,12)
    for(let j=-6;j<=6;j++)block(0xd09036,-s*3.42,6.67,j,.073,1.1,.073)
    block(0xcd8f31,-s*3.42,7.2,0,.084,.085,12.1)
    for(let j=0;j<21;j++)block(0x463125,-s*3.45,.3*j,5.51,.087,.061,.71)
    for(const z of [5.17,5.85])block(rust,-s*3.45,3.12,z,.08,6.53,.08)
  }
  for(const b of batches.values()){
    const mesh=new T.InstancedMesh(b.shape,b.material,b.items.length)
    mesh.name='Scenery instances'
    if(b.shape===cube||b.shape===pole||b.shape===cone||b.material===cliffs?.surfaces||
       quality===2&&(b.shape===fir?.geometry||b.shape===palm?.geometry))mesh.layers.enable(2)
    mesh.frustumCulled=false
    mesh.receiveShadow=b.material!==light
    mesh.castShadow=quality>0&&b.material!==light&&(b.shape===cube||b.shape===cone||b.material===cliffs?.surfaces||b.material===fir?.material)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    b.mesh=mesh;group.add(mesh)
    b.items.sort((a,b)=>b.lod-a.lod)
    b.items.forEach((it,i)=>{mesh.setMatrixAt(i,it.m);mesh.setColorAt(i,it.c)})
    b.fixed=b.items.filter(it=>it.lod===2).length
  }
  let last=-Infinity
  function stream(d){
    d=(d%length+length)%length
    if(Math.abs(d-last)<19)return
    last=d
    const range=[180,295,420][quality]
    for(const b of batches.values()){
      const mesh=b.mesh
      if(b.fixed===b.items.length)continue
      let n=b.fixed
      for(let i=b.fixed;i<b.items.length;i++){
        const it=b.items[i]
        const v=(it.d-d+length)%length
        if(v>(it.lod?range:range*.55)&&v<length-92)continue
        mesh.setMatrixAt(n,it.m);mesh.setColorAt(n,it.c);n++
      }
      mesh.count=n;mesh.visible=n>0
      mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    }
  }
  stream(0)
  return {inTunnel,group,update(dt,time,d,camera,raceTime=0){
    stream(d)
    groundMap.update(time,camera)
    for(const move of animated)move(time,d,raceTime)
    if(id===0){
      adverts[0].mat.map.offset.x=(Math.floor(time*.33)%6)/6
      adverts[1].mat.color.setScalar(.9+.1*Math.sin(time*3.1))
    }
  }}
}
