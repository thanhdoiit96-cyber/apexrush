import {campusFront,campusGround} from './quyHoa.js'
import {quyHoaBay} from './quyHoaBay.js'
import {aiValley} from './aiValley.js'
import {blossoms} from './blossoms.js'
import {woodland} from './woodland.js'
import {vergeKit} from './verge.js'
import {moorings} from './vessels.js'
import {vietnam} from './vietnam.js'
import {saigon,protectedView} from './saigon.js'
import {quays} from './tromso.js'
import {routeArt} from './routeArt.js'
import {routeInstances} from './routeInstances.js'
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
export function createWorld(scene,track,quality=1,ultra=false) {
  const {id,length,width}=track
  track.audioSites=[]
  const group=new T.Group()
  group.name='Scenery';scene.add(group)
  let seed=6918197+id*111
  function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const pick=a=>a[Math.floor(rnd()*a.length)]
  const groundMap=terrain(group,track,quality,rnd,ultra)
  const batches=new Map(), animated=[]
  const cube=new T.BoxGeometry(), pole=new T.CylinderGeometry(.5,.5,1,ultra?5:10)
  const cone=new T.CylinderGeometry(.04,.5,1,ultra?5:10)
  const drum=new T.CylinderGeometry(.455,.5,1,ultra?6:9)
  const globe=new T.SphereGeometry(.5,ultra?6:12,ultra?4:8)
  const cliffs=[1,2,6,7,8,9,10].includes(id)?geology(id,quality,groundMap.atlas):null
  const ring=new T.TorusGeometry(.5,.032,ultra?3:6,ultra?16:36)
  const fern=new T.IcosahedronGeometry(.5,0)
  const basic=ultra?new T.MeshLambertMaterial():weathered(groundMap.atlas,false,quality)
  const steel=ultra?basic:weathered(groundMap.atlas,true,quality),light=flat(0xffffff)
  const glass=solid(0x9eb5cf,.19,.57)
  const wall=[0,3,4,5,6].includes(id)?facade(id,rnd):null
  const highrise=id===6?facade(5,rnd):wall
  const adverts=id===0?[signage(),signage(true)]:[]
  const shops=id===0||id===6?shopWindow():null
  const base=new V(),baseQ=new T.Quaternion(),localQ=new T.Quaternion(),obj=new T.Object3D()
  let originD=0
  function frame(d,lateral,angle=0) {
    originD=d
    const s=track.sample(d,lateral)
    base.copy(s.pos)
    baseQ.setFromAxisAngle(up,Math.atan2(-s.right.z,s.right.x)+angle)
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
  const {tunnels}=track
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
    if(!clear(w*.74)||id===0&&protectedView(base.x,-base.z,w))return
    const ground=groundMap.ground(base.x,base.z)-base.y
    const bottom=Math.min(-2,ground-3)
    groundMap.contact(base,w*1.1,.57)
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
    // Setbacks, service cores and recessed mechanical floors break up
    // curtain walls. Keep the small fins and ducts in the close range.
    const style=Math.floor(d*.37)%4
    if(style===1||style===3){
      const z=wd*(style===1?-.22:.22)
      block(trim,side*wd*.32,h*.51,z,wd*.42,h*1.1,wd*.39,0,0,0,2)
      emit(cube,wall,tintColor,side*wd*.32,h*.51,z,wd*.43,h*1.09,wd*.34,0,0,0,2)
    }
    if(!far){
      for(let j=-1;j<=1;j++){
        block(0x5e666a,j*wd*.19,h+1.71,0,wd*.16,.61,wd*.32)
        for(let k=-1;k<=1;k++)emit(pole,steel,0x202731,j*wd*.19,h+2.06,k*wd*.1,wd*.086,.12,wd*.086)
      }
      for(let j=0;j<segments;j++){
        const y=bottom+(j+.72)*(h-bottom)/segments
        block(trim,0,y,0,wd+.4,1.1,wd*.94+.36)
        for(const offset of [-.38,0,.38])block(0x5f6a77,0,y+offset,0,wd+.48,.089,wd*.94+.46,0,0,0,0)
      }
    }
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
      const ad=Math.floor(rnd()*adverts[0].panels.length), c=tint[ad%tint.length]
      block(0x141b2a,front,3,0,.75,6.5,w*.95)
      if(ad%2===0){
        const x=front-side*1.16
        block(0x1b222f,x,4.74,0,2.17,.21,.81*w)
        for(let i=-3;i<=3;i++){
          const z=w*.108*i
          beam([x-side*.96,4.82,z],[x+side*.57,5.78,z],.055,0x8395aa,steel,0)
          neon(0xffce88,x,4.58,z,1.33,.061,.095,0,0,0,0)
          if(ad!==2&&ad!==7&&ad!==8)continue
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
      emit(adverts[1].panels[(ad+2)%adverts[1].panels.length],adverts[1].mat,0xffffff,x,y,z+.25,2.8,11.5,1)
      neon(c,x-side*1.46,y,z,.08,11.6,.42)
      if(h>22&&rnd()>.25){
        const panel=(ad+1)%adverts[0].panels.length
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
  // Narrow, deep riverfront lots. Reuse the glass, shop and balcony
  // materials across floors, with sun screens and planters only at near LOD.
  function riversideHotel(d,verge,w){
    frame(d,-verge-w*.65-5)
    if(!clear(w*.73))return
    const floors=5+Math.floor(rnd()**1.6*12),h=4.8+3.24*floors,x=w/2
    const trim=pick([0xf7efd9,0xe9e9e6,0xe4d4bf,0x454f55])
    const screen=pick([0x72533d,0xab714b,0xb7a082])
    const curved=rnd()<.53
    const bottom=Math.min(-2,groundMap.waterLine-base.y-1)
    block(0xb3ab9e,1,bottom/2,0,w+3,-bottom+.35,w+.3)
    emit(cube,highrise,pick([0xa6e3f8,0xa0cbda,0xd4e3eb,0x8ab0cc]),0,h/2,0,w,h,w,0,0,0,2)
    block(trim,0,h,0,w+.57,.49,w+.57,0,0,0,2)
    block(0x7a8892,-w*.15,h+1,0,w*.48,2.1,w*.63,0,0,0,2)
    for(const side of [-1,1]){
      block(trim,x,h/2,side*w*.49,1.48,h,.37)
      for(let j=0;j<3;j++)emit(cube,shops,0xffe9c8,x+.12,2,side*(j+.5)*w*.16,.15,3.9,w*.15,0,0,0,0)
      block(0x5c6a6d,x+1.82,2,side*w*.412,.21,4,.23)
    }
    block(screen,x+.9,4.19,0,2.6,.43,w)
    for(let i=0;i<floors;i++){
      const y=4.8+i*3.24,lip=curved?1.2+.42*Math.cos(i*.68):.88
      block(trim,x,y,0,2*lip,.28,w+.4)
      emit(cube,glass,0xc1e2ec,x+lip-.08,y+.57,0,.115,.86,w*.94)
      block(0x47555c,x+lip-.08,y+1.04,0,.099,.08,w*.96,0,0,0,0)
      for(const side of [-1,1]){
        block(trim,x+lip*.45,y+1.6,side*w*.31,lip,3.15,.17,0,0,0,0)
        block(0x243135,x+lip*.48,y-.19,side*w*.21,lip,.09,w*.35,0,0,0,0)
      }
      if(i%3!==1)continue
      const z=(i%2?1:-1)*w*.27
      block(0xaaa598,x+lip,y+.37,z,.43,.42,w*.33,0,0,0,0)
      for(let j=-3;j<=3;j++)emit(fern,basic,j%2?0x476a3c:0x698e36,x+lip,y+.76,z+j*w*.05,.68,.85,w*.079,0,j,0,0)
    }
    if(!curved)for(let k=0;k<6;k++)block(screen,x+1,(h+5)/2,(k-1)*.54,.44,h-4,.14,0,.3)
  }
  function villa(d,s,dist,w,h){
    frame(d,s*dist)
    if(!clear(w*.76))return
    const bottom=Math.min(groundMap.ground(base.x,base.z),groundMap.waterLine)-base.y-2
    const color=pick(id===3?[0xffb733,0xd98f24,0xffcc55,0xe9a43c,0xffdf86]:[0xf6f5f4,0xe6f4ff,0xfff8ee,0xffe4bf])
    block(0xa59586,0,bottom/2,0,w+.4,-bottom+1,w+.5)
    if(id===10){
      // One floor per row of windows, with shaded reveals in both the
      // gable facing the driver and the front looking out over the bay.
      const floors=Math.round(h/3.3)
      const trim=pick([0xece6da,0xe8cd9c,0xe6e2d7,0xcfdbdd])
      const shutter=pick([0x3a5656,0x725243,0x3d5c67])
      block(trim,0,h/2,0,w,h,w,0,0,0,2)
      block(0xb7a593,-s*3.35,bottom*.5-.16,0,w+6,-bottom+.2,w+1)
      for(let j=0;j<floors;j++){
        const y=(j+.51)*h/floors
        block(0xffeed2,0,y+h/floors*.47,0,w+.36,.18,w+.44)
        for(const k of [-1,0,1]){
          const u=k*w*.29,b=w*.164
          const face=w*.5+.062
          const door=!j&&!k
          emit(cube,glass,0x425c65,u,y,face,b,1.71,.114)
          emit(cube,glass,door?0x222222:0x486977,-s*face,y-(door?.36:0),u,.12,door?2.48:1.73,b)
          block(0xfbf6ec,u,y-.91,face,b+.35,.12,.56)
          block(0xfbf6ec,u,y+.95,face,b+.54,.15,.83)
          if(quality)for(const a of [-1,1]){
            block(shutter,u+a*(.51*b+.155),y,face,.29,1.8,.24,0,-a*.36,0,0)
            block(0xfff8e9,-s*face,y,u+a*b*.5,.18,1.89,.13,0,0,0,0)
          }
          block(0xa99879,u,y,face+.069,.05,1.75,.067,0,0,0,0)
        }
      }
      for(let i=0;i<7;i++)block(trim,0,h+.13*w*i/7,0,w*(1-i/7),w*.027,w-.035)
      if(rnd()<.47){
        emit(pole,steel,0x9faeb4,s*w*.25,h+1.09,0,1.16,2.1,1.16,Math.PI*.5)
        for(const v of [-.75,.75])emit(pole,steel,0x3b5f7f,s*w*.25,h+1.09,v,1.22,.11,1.22,Math.PI*.5)
      }
    }else emit(cube,wall,color,0,h/2,0,w,h,w)
    const roof=pick(roofs)
    const front=-s*(w*.5+.08)
    if((id===6||id===10)&&Math.sin(d*.789)>.04){
      // Corner bay with a shaded balcony, ventilation grille and drains.
      const top=h*.69
      block(0xefe4cc,front,top,0,2.1,.17,w*.87)
      for(const side of [-1,1]){
        block(0x33414b,front-s*.99,top+.57,w*.38*side,.085,.96,.1)
        block(0xc1b8a2,front-s*.29,h*.82,side*w*.41,.59,.81,1.32,0,0,0,0)
        for(let k=0;k<5;k++)block(0x526063,front-s*.60,h*.82-.21+.117*k,side*w*.41,.06,.055,1.1,0,0,0,0)
      }
      block(0x343d44,front-s*.99,top+1,0,.1,.072,w*.85)
      emit(cube,glass,0xa9c9dc,front-s*.99,top+.52,0,.04,.9,w*.84)
    }else if(id===3){
      for(let k=-4;k<=4;k++){
        const z=k*w*.107
        block(0x58321e,front-s*.37,h-.24,z,.91,.14,.16,0,0,.26*s,0)
        if(k%3===0){
          emit(globe,light,k?0xff4c21:0xffc64e,front-s*.69,h-.97,z,.56,.82,.56)
          block(0x90271c,front-s*.69,h-1.43,z,.089,.33,.1)
        }
      }
    }
    for(const i of [-1,1]){
      block(roof,i*w*.26,h+w*.063,0,w*.57,.35,w*1.08,0,0,-i*.275)
      if(quality){
        for(let k=0;k<8;k++){
          const f=(k+.5)/8
          block(roof,i*w*.53*f,h+w*(.134-.146*f)+.18,0,w*.069,.083,w*1.091,0,0,-i*.21,0)
        }
        for(let k=-4;k<=4;k++)block(0x5b3d31,i*w*.47,h-.31,k*w*.115,w*.162,.19,.15,0,0,-i*.24,0)
      }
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
      // Dark timber gallery framing and a low roof over the shop doors.
      const fascia=-s*(w*.5+1.28)
      block(0x5e3524,fascia,3.55,0,2.8,.18,w,0,0,s*.22)
      for(let j=-2;j<=2;j++){
        block(0x3c251d,fascia,1.7,w*j*.229,.19,3.52,.19)
        emit(globe,light,j%2?0xffc049:0xff4a21,fascia-s*.7,2.86,w*(j+.25)*.217,.53,.72,.53)
      }
      block(0xcebeaa,-s*w*.54,-.52,0,w*.42,1,w+.1)
      for(let i=-2;i<=2;i++){
        const z=i*w*.2
        emit(pole,basic,0x9b7451,-s*w*.75,bottom*.5,z,.3,-bottom+.9,.3)
        emit(pole,basic,0xf3ede1,-s*w*.75,.61,z,.32,.15,.32)
      }
    }
  }
  const grove=[0,3,4,5,6,7,8,9,10].includes(id)?woodland(id):null
  const kit=vergeKit(id,quality,groundMap.atlas,grove)
  function rosette(x,y,z,size,tint,turn){
    emit(kit.herb.geometry,kit.herb.material,tint,x,y,z,size,size,size,0,turn,0,0)
  }
  function rainTree(y,h,turn,leaf,spread){
    const tilt=.048*Math.cos(turn*5)
    const w=h*spread
    emit(kit.trunk.geometry,kit.trunk.material,0x968578,0,y,0,w,h,w,0,turn,tilt)
    emit(kit.crown.geometry,kit.crown.material,leaf,0,y,0,w,h,w,0,turn,tilt)
  }
  const palm=[0,4,5,6,10].includes(id)?makePalm():null
  const fir=id===6||id===7||id===9?makePine():null
  function tree(d,s,dist,pine=false){
    frame(d,s*dist)
    if(id===10&&(base.x>956||campusGround(base.x,base.z)))return
    const promenade=!pine&&dist<=edge(d,s)+4
    if(!clear(promenade?.74:1.7))return
    let y=groundMap.ground(base.x,base.z)-base.y
    if(id===3&&d>=66&&d<253)y=.46
    if(promenade&&id===6){
      if(s>0&&y+base.y<=groundMap.waterLine+.1)return
      block(0x827d71,0,Math.min(y,0)*.5,0,1.65,-Math.min(y,0)+.48,2.16)
      y=.24
    }
    if(y+base.y<=groundMap.waterLine+.1&&[2,3,6,10].includes(id))return
    if(id===10&&d>5550&&Math.abs(groundMap.ground(base.x+3,base.z)-base.y-y)>3.65)return
    const h=(pine?6:5)+rnd()*(pine?13:6)
    groundMap.contact(base,h*(pine?.37:.51),.46)
    const lean=(rnd()-.5)*h*.28
    const broad=!pine&&(id===10&&d>5550||id===9||id===3||id!==5&&Math.sin(d*1.76+s)>.07)
    if(id===7&&pine&&dist>(ultra?14:[23,32,46][quality])){
      // The outer stand needs a full silhouette but not 74 folded boughs
      // per tree. Keep the same random sequence for subsequent landmarks.
      const span=h*(.96+rnd()*.41)
      emit(grove.stand.geometry,grove.stand.material,pick([0x789352,0x708140,0x466849,0x849c67]),
        lean*.48,y-.48,0,span,h*1.08,span,0,rnd()*PI,lean*.27/h,1)
      return
    }
    if(id===0&&promenade)y=.72
    if(kit?.herb&&promenade&&id!==3){
      const span=id===0?1.03:.58
      for(const z of [-span,span]){
        rosette(.24*s,y,z,.94+.24*Math.sin(d+z),id===5?0x859654:0x759346,d+z)
        rosette(-.4*s,y,z*.62,.76,0x9cae53,d-z)
      }
    }
    if(broad&&kit?.trunk){
      rainTree(y,h,d,pick([0x648547,0x73943c,0x799e5a,0x84a34a]),.86+.17*Math.sin(d))
      return
    }
    const trunk=h*(pine?.76:broad?.61:1)
    emit(grove.bark,grove.material,pine?0x9e7957:broad?0x8b7664:0xddc4a0,
      lean*.5,y+trunk*.5-.39,0,.042*h,trunk+.9,.042*h,0,0,-lean/trunk)
    if(pine){
      const spread=Math.min(h*(.96+rnd()*.41),Math.max(5,(dist-edge(d,s))*1.52))
      emit(fir.geometry,fir.material,pick([0x789352,0x708140,0x466849,0x849c67]),lean*.74,y+h*.16,0,spread,h*.87,spread,0,rnd()*PI,lean*.27/h,1)
      if(quality&&dist<28)for(let j=0;j<6;j++){
        const angle=j*2.4+d,a=h*(.27+.061*j)
        beam([lean*.42,y+a,0],[lean*.6+Math.sin(angle)*h*.115,y+a-.26,Math.cos(angle)*h*.115],.088,0x59452f,basic,0)
      }
    }else if(broad){
      for(let j=0;j<6;j++){
        const a=d+2.4*j,r=h*(.21-.016*j)
        beam([lean*.67,y+h*(.32+.029*j),0],[lean+Math.cos(a)*r,y+h*.61,Math.sin(a)*r],.14,0x594532,grove.material,0)
      }
      const {geometry,material}=grove.leaves
      emit(geometry,material,pick([0x578743,0x598133,0x608145,0x83a744]),lean,y,0,h*.79,h,h*.83,0,d)
    }else{
      for(let k=0;k<5;k++)emit(fern,basic,0x8e7839,lean+Math.cos(k*1.25)*.23,y+h-.26,Math.sin(k*1.25)*.23,.2,.34,.22,0,k,.45,0)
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
    groundMap.contact(base,k*.82,.68)
    const shape=pick(cliffs.shapes)
    const height=h*(id===1?.62+.48*Math.sin(d*.009)**2:id===2?.94:id===9?1.12:.58)
    emit(shape,cliffs.surfaces,c,0,bottom,0,k,height,k*.94,0,yaw,roll,k>20?2:1)
    if(id===1&&k>13){
      // Broken shoulders at the foot of the larger mesas.
      emit(shape,cliffs.surfaces,c,-s*k*.18,bottom,k*.37,k*.72,height*.45,k*.89,0,-yaw,roll)
    }
  }
  const berths=[],boats=[]
  function yacht(d,s,dist) {
    frame(d,s*dist)
    const {x,z}=base,scale=.77+.32*rnd()
    if(!clear(12)||berths.some(b=>(b.x-x)**2+(b.z-z)**2<23**2))return
    const yaw=Math.atan2(track.sample(d).right.x,track.sample(d).right.z)+1.31+rnd()*.48
    // Keep the whole hull afloat even at the sloping edge of a bay.
    for(const step of [-9,-4,0,4,9])for(const side of [-2,2]){
      const X=x+scale*(step*Math.sin(yaw)+side*Math.cos(yaw))
      const Z=z+scale*(step*Math.cos(yaw)-side*Math.sin(yaw))
      if(groundMap.ground(X,Z)>groundMap.waterLine-.49)return
    }
    berths.push({x,y:groundMap.waterLine,z,yaw,scale})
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
  routeArt({track,glass,cube,frame,emit,block,beam,neon,basic,steel,light,cone,drum,pole,globe,ring,wall,cliffs,clear,groundMap,base,inTunnel})
  const scenery={group,track,frame,emit,block,beam,neon,globe,light,cube,pole,basic,steel,glass,base,baseQ,groundMap,cliffs,clear,kit,quality,rnd,ring,drum,edge,animated}
  if(id===8)blossoms(scenery)
  if(id===10){
    aiValley(scenery)
    quyHoaBay(scenery)
    // Plant low clipped borders along Science Avenue, leaving sight lines
    // from the road to the four campus entrances.
    for(const [start,end] of [[10,212],[1144,1610],[2260,2600],[5210,5430]]){
      for(let d=start;d<end;d+=6)for(const s of [1,-1]){
        if(campusFront(d,s)||edge(d,s)>10||track.railAt(d,s))continue
        frame(d,s*16)
        if(!clear(1.5))continue
        block(0xb1ac99,0,-.67,0,1.98,1.56,5.94)
        for(let j=-2;j<=2;j++){
          emit(grove.leaves.geometry,grove.leaves.material,j%2?0x81a44d:0x628c37,0,-.34,j*1.18,2.12,1.41,2.45,0,d+j)
          if(kit?.herb)rosette(-s*.67,.05,j*1.18,.87,0x9cab4c,d+j)
        }
      }
    }
    const sites=[-694,-595,-538,-449,-334,-290,-167,-84].map((z,i)=>({
      z,x:1090+45*Math.sin(i*3.34),yaw:.16+i*1.43,y:groundMap.waterLine,scale:.84+.24*Math.cos(i)
    }))
    boats.push(moorings(group,'yacht',sites))
  }
  if(id===9){
    const sites=[-29,-97,-215,-426,-688,-1056,-1464].map((z,i)=>{
      const x=groundMap.riverX(z)+14*Math.sin(i*2.3)
      return {x,z,y:groundMap.waterLine,yaw:Math.atan((groundMap.riverX(z+5)-groundMap.riverX(z-5))*.1),scale:.56}
    })
    boats.push(moorings(group,'waterbus',sites))
    // Broken limestone outcrops and low scrub follow both banks below the road.
    for(let z=108;z>-2000;z-=6){
      const axis=groundMap.riverX(z)
      for(const sign of [-1,1]){
        const x=axis+sign*(59+rnd()*12)
        const d=Math.max(0,-z)*1.16
        frame(d,0)
        baseQ.identity()
        base.set(x,groundMap.ground(x,z),z)
        if(base.y<groundMap.waterLine-3||!clear(9))continue
        const h=(sign>0?6:2)+rnd()**2*(sign>0?19:6)
        emit(cliffs.bank,cliffs.surfaces,pick([0x7c7a6b,0x817d70,0x595956]),0,-h*.27,0,h*.91,h,h,0,rnd()*6,sign*.12,2)
        for(let k=0;k<3;k++){
          const u=sign*(4+12*rnd()),v=rnd()*7-3
          const ground=groundMap.ground(x+u,z+v)
          if(ground<groundMap.waterLine)continue
          const w=4+rnd()*7
          emit(grove.leaves.geometry,grove.leaves.material,pick([0x40592b,0x496136,0x627539]),u,ground-base.y-w*.39,v,w*1.24,w,w,0,rnd()*5,0,2)
        }
      }
    }
  }
  const soundSites={
    8:[[133,-17],[855,19],[2020,-16],[3860,27],[5440,-18],[6980,21]],
    9:[[160,35],[770,44],[1660,30],[3230,-26],[5670,38],[7880,25]],
    10:[[176,31],[5450,-44],[5770,-40],[6130,-42]]
  }
  for(const [distance,offset] of soundSites[id]||[]){
    track.audioSites.push({distance,offset,position:track.sample(distance,offset).pos})
  }
  vietnam({track,frame,emit,block,beam,neon,globe,light,cube,pole,basic,steel,base,groundMap,cliffs,wall:highrise,group,quality,animated})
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
  if(id===0)saigon({group,track,route:pointList,wall,steel,basic,light,frame,emit,block,neon,beam,cube,pole,globe,animated})
  function viaduct(d,rail){
    if(track.fords.some(f=>d>f.start-72&&d<f.end+72))return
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
      if(track.rails.some(r=>r.side===s&&d>r.start-18&&d<r.end+42)){d+=9;continue}
      if(id===0){
        if(d<520){d=520;continue}
        if(d>3750&&d<4610){d=4610;continue}
      }
      if(id===3&&d>65&&d<228){d=228;continue}
      if(id===5&&d>174&&d<286){d=286;continue}
      if(id===7&&d>122&&d<323){d=323;continue}
      if(id===6&&d>90&&d<380){d=380;continue}
      if(track.fords.some(f=>d>f.start-20&&d<f.end+15)){d+=6;continue}
      const verge=edge(d,s)
      if(!inTunnel(d)){
        if(id===9){
          const rim=d<2550
          if(!rim||s<0){
            const pack=Math.sin(d*.011+s*2)
            if(rim||pack>.48){
              const k=7+rnd()*18
              rock(d,s,verge+k*.9+4+rnd()*6,k)
              if(rnd()<.64)rock(d+3,s,verge+6,4+rnd()*3)
            }
            if(rnd()<.58)tree(d,s,verge+5+rnd()*15,rnd()<.42)
          }
        }
        if(id===10&&!campusFront(d,s)){
          const shore=d>3350&&d<3870&&s<0
          const village=d>2890&&d<3270||d>3490&&d<3790&&s>0||d>3970&&d<4310
          if(shore){
            if(rnd()<.34)tree(d,s,verge+5+rnd()*3)
          }else if(village){
            // Narrow terracotta gables on the inland side of the promenade.
            const w=7+rnd()*5
            if(rnd()>.15)villa(d,s,verge+9+w*.62,w,6.6+(rnd()<.35?3.3:0))
            tree(d-5,s,verge+4+rnd()*2)
            d+=w+5+rnd()*7;continue
          }else{
            tree(d,s,verge+4+rnd()*2)
            for(let j=0;j<3;j++)tree(d+rnd()*14,s,verge+11+rnd()*31)
            if(d>5760&&d<7150&&s<0){
              if(rnd()<.74)rock(d,s,verge+21,8+rnd()*14)
              if(rnd()<.57)rock(d,s,verge+39,17+rnd()*14)
            }
          }
        }
        if(id===0||id===5){
          const w=12+15*rnd()+(id===5?7:0)
          const dist=verge+w*.66+(id===5?7:4)+rnd()*4
          tower(d,s,dist,w,(id===5?43:20)+rnd()**2*(id===5?132:78))
          if(rnd()<.8)tower(d,s,dist+34+rnd()*45,19+rnd()*22,55+rnd()*117,true)
          if(id===5)tree(d,s,verge+3.4)
          d+=w+1+rnd()*4;continue
        }
        if(id===6&&track.sample(d).pos.y>16){
          if(s<0)rock(d,s,verge+12+rnd()*7,12+rnd()*17)
          if(s<0||rnd()>.66)tree(d,s,verge+5+rnd()*12,true)
          d+=9+rnd()*11;continue
        }
        if(id===3||id===6){
          const w=8+rnd()*9
          if(id===6&&s===-1&&w>10&&Math.sin(d*.031)>-.62){
            riversideHotel(d,verge,w)
          }else if(id===3||s===-1){
            const canal=id===3&&(Math.sin(d*.015+.55)*s>0)
            villa(d,s,verge+(id===3?6:4)+w*.72+(canal?15:0),w,id===3?6+rnd()*5:9+rnd()*11)
          }else if(rnd()<.24)yacht(d,s,verge+45+rnd()*47)
          if(id===6&&d>395)tree(d,s,verge+3.4)
          d+=w+1+rnd()*3;continue
        }
        if(id===2&&quays.some(q=>d>q-27&&d<q+214)){d+=18;continue}
        if(id===1||id===2||id===7){
          const k=8+rnd()*27
          if(rnd()>.22)rock(d,s,verge+k*.84+rnd()*12,id===7?k*.56:k)
          if(rnd()>.44)rock(d,s,verge+6,3+rnd()*2)
          if(id===7){
            for(let j=0;j<10;j++)tree(d+rnd()*16,s,verge+4+rnd()*42,true)
          }
        }
        if(id===4){
          if(s===-1&&[181,length*.28,length*.59,length*.91].some(q=>d>q-55&&d<q+215)){d+=13;continue}
          if(d>320||s<0)for(let j=0;j<3;j++)tree(d+rnd()*13,s,verge+5+rnd()*29)
          if(d%2100>1340){d+=13;continue}
          // Allow for the full length of the pipe on a widening fork.
          frame(d,s*(Math.max(verge,edge(d-8,s),edge(d+8,s))+6))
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
  if(id===6){
    for(const [d,x] of [[148,42],[196,-38],[243,58],[296,33]])yacht(d,Math.sign(x),Math.abs(x))
  }
  if(id===0){
    boats.push(moorings(group,'waterbus',[-83,68,501].map((x,i)=>({x,y:-5,z:-380+i*25,yaw:i%2?1.56:-1.53,scale:1}))))
    for(const [x,z] of [[-47,-220],[53,-315],[157,-275]])berths.push({x,y:-5,z,yaw:1.15,scale:.95})
  }
  // Staggered copses follow the contour, with lighter patches in clearings.
  if(grove?.stand){
    let seed=7417
    const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const {geometry,material}=grove.stand
    for(let d=0;d<length;d+=12){
      if(id===6&&track.sample(d).pos.y<13)continue
      for(const s of [-1,1]){
        const plaza=id===7&&d>86&&d<340
        const offset=plaza?111+rand()*49:56+rand()*88
        const density=.63+.26*Math.sin(d*.037+s)+.23*Math.cos(d*.011)
        for(let k=0;k<Math.floor(density*(ultra?4:[9,16,25][quality]));k++){
          frame(d+rand()*37,s*(offset+(rand()-.5)*48))
          if(!clear(3))continue
          const {x,z}=base,y=groundMap.ground(x,z)
          if(y<=groundMap.waterLine+.28&&[6,9,10].includes(id))continue
          if(id===10&&(x>904||campusGround(x,z)))continue
          if(id===9&&(x>0||rand()<.76))continue
          if(id===8&&d<245&&Math.abs(x)<46)continue
          const slope=Math.hypot(y-groundMap.ground(x+3,z),y-groundMap.ground(x,z+3))
          if(slope>(id===10?4.4:5.2))continue
          const h=6+rand()*14,desired=h*(.84+.81*rand())
          // A tall stand on a switchback may overhang the next leg.
          const span=clear(desired*.51)?desired:Math.min(desired,6)
          groundMap.contact(base,span*.36,.34)
          emit(geometry,material,[0x547046,0x698545,0x698545,0x52755c][Math.floor(rand()*4)],
            0,y-base.y-1.05,0,span,h,span,0,rand()*PI,0,2)
        }
      }
    }
  }
  if(berths.length)boats.push(moorings(group,'yacht',berths))
  if(id===4){
    launchSite(154,1,32);launchSite(length*.5,-1,36)
  }else{
    const landmarks=id===7?track.fords.map(f=>(f.start+f.end)*.5):id===6?[793,1230]:id>=8||id===0||id===3?[]:[83,length*.31,length*.55,length*.82]
    landmarks.forEach((d,i)=>{
      const s=id===7?-1:id===6||i%2?1:-1
      for(let j=0;j<12;j++)if(landmark(d+j*13,s,id===3?39:id===7?28:54))break
    })
  }
  if(id===3){
    // Back the quay with a second row of low shophouses across the canal.
    for(let d=66;d<253;d+=12)for(const s of [-1,1]){
      villa(d,s,s<0?58:63,11.9,6+rnd()*5)
      if(d%36===6)tree(d,s,s<0?48:53)
      frame(d,s*(s<0?49:54))
      if(clear(8))block(0x877365,0,-2.1,0,9,4.7,14.2)
    }
    // Carved masonry pedestrian bridges span the central causeway.
    const arch=new T.Shape()
    arch.moveTo(-15,-7);arch.lineTo(-10,-7);arch.lineTo(-10,2.3)
    arch.bezierCurveTo(-10,10.3,10,10.3,10,2.3)
    arch.lineTo(10,-7);arch.lineTo(15,-7);arch.lineTo(15,8)
    arch.quadraticCurveTo(0,11.6,-15,8);arch.closePath()
    const span=new T.ExtrudeGeometry(arch,{depth:3.3,bevelSegments:3,bevelSize:.09,bevelThickness:.11,curveSegments:24})
    for(let d=386;d<length;d+=1220){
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
    const riverboats=[]
    for(let d=23;d<length;d+=51){
      if(d>133&&d<213)continue
      const s=Math.sign(Math.sin(d*.015+.55))
      frame(d,s*(edge(d,s)+10))
      if(!clear(5)||groundMap.ground(base.x,base.z)>groundMap.waterLine-.25)continue
      base.y=groundMap.waterLine
      const angle=new T.Euler().setFromQuaternion(baseQ,'YXZ').y
      riverboats.push({...base,yaw:angle+.12*Math.sin(d),scale:.87+.16*Math.cos(d*.11)})
      for(const j of [-1,1]){
        const x=-s*1.37,z=3.45*j
        emit(pole,basic,0x674336,x,.23,z,.21,3,.21)
        emit(pole,steel,0x916f4c,x,1.73,z,.224,.15,.224)
        for(let k=0;k<4;k++)emit(pole,basic,0xc6a370,x,1.1+k*.049,z,.26,.04,.26)
        beam([x,1.14,z],[x*.81,.73,z*.89],.038,0xa98763,basic,0)
        beam([x*.81,.73,z*.89],[x*.39,.64,z*.71],.038,0xa98763,basic,0)
      }
    }
    if(riverboats.length)boats.push(moorings(group,'sampan',riverboats))
  }
  if(id===0){
    for(const d of [1920,3860,4578,5500,6100])viaduct(d,false)
    // Tree-lined embankment and approach to the market square.
    for(const [a,b] of [[516,882],[1360,1750],[2500,3110],[3130,3480],[4610,4890],[6230,6810]]){
      for(let d=a;d<b;d+=13)for(const s of [-1,1]){
        if(track.railAt(d,s))continue
        const x=edge(d,s)+3.25
        tree(d,s,x)
        frame(d,s*x)
        block(0x343c43,0,.3,0,1.8,.55,3.4)
        block(kit?0x453124:0x40582b,0,.61,0,1.67,.29,3.28)
        if(d%2)neon(0xffbb75,-s*.92,.34,0,.035,.056,3)
      }
    }
  }
  if([1,4,5,7].includes(id)){
    for(let d=id===1?532:id===4?606:id===5?680:169;d<length;d+=421)viaduct(d,id===1||id===7)
  }
  // Timber quays and individual planted bays break up long rows of shop
  // houses. Keep clear of bridges, lantern strings, and the open canal.
  if(id===3&&kit){
    for(let d=294;d<length-59;d+=19){
      if(inTunnel(d)||Math.abs(track.curvature(d))>.017||track.forks.some(f=>d>f.start-12&&d<f.end+12))continue
      const s=Math.sin(.015*d+.55)>0?-1:1
      if(track.rails.some(r=>r.side===s&&d>r.start-18&&d<r.end+42))continue
      frame(d,s*(edge(d,s)+3.55))
      if(!clear(1.49))continue
      const floor=groundMap.waterLine-base.y-1.3
      for(const x of [-1.41,1.41])for(const z of [-2.07,2.07]){
        emit(pole,basic,0x594433,x,floor*.5,z,.36,-floor+1.06,.36)
        emit(pole,steel,0x584840,x,.41,z,.376,.103,.376,0,0,0,0)
      }
      block(0x916d47,0,.01,0,4.61,.26,5.1)
      for(let j=-10;j<=10;j++)block(j%3?0xa97d52:0x996744,0,.161,j*.24,4.55,.066,.225,0,0,0,0)
      block(0x8e4025,0,.48,0,1.83,.59,2.8)
      block(0xc07c51,0,.78,0,1.94,.107,2.92)
      block(0x463123,0,.841,0,1.76,.037,2.71)
      rainTree(.8,5.32+1.72*Math.sin(d*.51),d,0x8eaa49,.93)
      for(const z of [-.85,.89])rosette(-.27*s,.851,z,.95,0x7cae52,z+d)
    }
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
      if(id===10&&(d<2830||d>3040&&d<5580)||inTunnel(d)||track.railAt(d)||track.waterAt(d)||id===7&&d>=136&&d<322)continue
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
          const shard=kit&&r>.53?kit.scree:null
          emit(shard?.geometry??stone,shard?.material??basic,pick(rubble),x,floor+r*.089,z,r*1.12,r*(id===2?1.47:.71),r*.91,.25*rnd(),rnd()*3,rnd()*.6,0)
        }
        if(id===2||rnd()<.33)continue
        for(let j=0;j<8;j++){
          const a=j*PI*.25,h=.32+.66*rnd()
          const col=id===1?pick([0xa0763d,0xc4a269,0x63583d]):pick([0x2d461e,0x5b7831,0x8c8c4a])
          if(kit){
            if(j%3===0){
              const x=Math.sin(a)*.74,z=Math.cos(a)*.74
              const p=new V(x,0,z).applyQuaternion(baseQ).add(base)
              rosette(x,groundMap.ground(p.x,p.z)-base.y,z,.49+h*1.17,col,d+a)
            }
          }else emit(fern,basic,col,Math.sin(a)*.44,y+h*.19,Math.cos(a)*.44,.26,h,.3,.9*Math.cos(a),0,-.8*Math.sin(a),0)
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
    const pine=b.shape===fir?.geometry
    const detail=b.shape===kit?.herb?.geometry||b.shape===kit?.scree?.geometry
    const local=pine||id===9&&b.material===cliffs?.surfaces||b.material.userData.blossom||b.shape===kit?.trunk?.geometry||b.shape===kit?.crown?.geometry
    // Keep distant landmarks longer than foliage and roadside detail.
    const range=detail?(ultra?68:[130,170,238][quality]):ultra?135:pine?[200,250,327][quality]:[200,325,460][quality]
    const behind=detail?32:ultra?48:local?66:120
    const far=detail||pine?range:ultra?340:[480,680,840][quality]
    const {mesh,update}=routeInstances(group,b.shape,b.material,b.items,length,range,behind,far,local&&quality>0)
    b.update=update
    mesh.name='Scenery instances'
    if(b.shape===cube||b.shape===pole||b.shape===cone||b.material===cliffs?.surfaces||
       quality===2&&(b.material.userData.blossom||b.shape===fir?.geometry||b.shape===palm?.geometry||b.shape===grove?.leaves.geometry||
        b.shape===kit?.trunk?.geometry||b.shape===kit?.crown?.geometry))mesh.layers.enable(2)
    mesh.frustumCulled=false
    mesh.receiveShadow=b.material!==light
    mesh.castShadow=quality>0&&b.shape!==cliffs?.bank&&b.material!==light&&(b.material.userData.blossom===true||b.shape===cube||b.shape===cone||b.material===cliffs?.surfaces||b.material===fir?.material||b.material===grove?.leaves.material||
      b.material===kit?.trunk?.material||b.material===kit?.crown?.material)
  }
  let last=-Infinity
  function stream(d){
    d=(d%length+length)%length
    if(Math.abs(d-last)<19)return
    last=d
    for(const b of batches.values())b.update(d)
  }
  stream(0)
  return {inTunnel,group,update(dt,time,d,camera,raceTime=0){
    stream(d)
    kit?.update(time)
    groundMap.update(time,camera)
    for(const move of boats)move(time,camera)
    for(const move of animated)move(time,d,raceTime)
    if(id===0){
      adverts[1].mat.color.setScalar(.9+.1*Math.sin(time*3.1))
    }
  }}
}
