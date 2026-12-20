import * as T from 'three'

const {sin,cos,PI,abs,min,max,pow}=Math
const V=T.Vector3, clamp=v=>max(0,min(v,1))

// Turbulent, tapered flame and soot silhouettes. Several octaves of advected
// noise break up the outline of a rising plume without a movie or sprite sheet.
function plumeMap(soot){
  const n=128, data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(x+.5)/n*2-1,v=(y+.5)/n
    let a=u,b=v,d=0
    for(let i=0;i<5;i++){
      d+=sin(5*a+sin(8*b))*cos(7*b+sin(7*a))*pow(.54,i)
      const t=1.78*a+1.15*b
      b=b*1.78-1.15*a;a=t
    }
    const w=u+.16*v*sin(v*11+d*1.5)
    const r=soot?u*u+(2*v-1)**2:w*w*1.13/(1.12-v)+(2*v-1)**2
    const f=clamp(1-r+.23*d)*clamp(6*v)*clamp(5*(1-v))*clamp((1-abs(u))*6)
    const grain=clamp(.77+.21*d-.31*f)
    const i=(y*n+x)*4
    data[i]=soot?grain*243:255
    data[i+1]=soot?grain*247:91+136*f
    data[i+2]=soot?grain*255:28+163*f**3
    data[i+3]=255*f**(soot?1.2:.65)
  }
  const tex=new T.DataTexture(data,n,n)
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
  tex.generateMipmaps=true;tex.needsUpdate=true
  return tex
}

function fragment(root,name,count,panel){
  const geom=new T.BufferGeometry()
  // Bent pressed sheet with an irregular torn outer edge or a cracked prism.
  const points=panel?[-1,.18,-.64,-.15,.22,-.78,.97,.04,-.62,.66,.38,.22,.37,-.2,.82,-.94,.09,.57,-.3,.04,.1]
    :[-.94,.03,-.33,.95,.04,-.4,.24,-.1,.79,-.24,.21,.26]
  geom.setAttribute('position',new T.Float32BufferAttribute(points,3))
  geom.setIndex(panel?[0,6,1,1,6,2,2,6,3,3,6,4,4,6,5,5,6,0]:[0,1,3,3,1,2,2,0,3,0,2,1])
  geom.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({side:T.DoubleSide,metalness:panel?.67:.38,roughness:panel?.29:.16,flatShading:true})
  const mesh=new T.InstancedMesh(geom,mat,count)
  mesh.name=name;mesh.count=0;mesh.visible=false;mesh.frustumCulled=false
  mesh.userData.standby=true
  mesh.setColorAt(0,new T.Color())
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh)
  return mesh
}

export function wreckEffects(root,track,scale,layer,billboard,soft){
  const flame=layer(root,'Fuel tongues',Math.ceil(310*scale),plumeMap(false))
  const smoke=layer(root,'Oil smoke',Math.ceil(260*scale),plumeMap(true))
  const flash=layer(root,'Incandescent ejecta',Math.ceil(800*scale),soft,true)
  const shards=fragment(root,'Safety glass shards',Math.ceil(110*scale),false)
  const panels=fragment(root,'Torn bodywork',Math.ceil(48*scale),true)
  const colors=[0xa6d3eb,0x72949a,0xc5e5ff,0x253149,0x202630,0xda4e0e,0x545b65,0x9dacc3].map(x=>new T.Color(x))
  const ember=new T.Color(0xff922c),hot=new T.Color(0xffebb7),red=new T.Color(0xfc3e08)
  const shade=new T.Color(),burn=new T.Color(0x342e2a),ash=new T.Color(0x94999e)
  const eye=new V(),object=new T.Object3D(),p=new V(),q=new V(),axis=new V(),view=new V(),streak=new V()
  const rigs=[]
  let seed=102046+track.id
  function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const particles={}
  for(const [kind,count] of Object.entries({sparks:250,glass:110,metal:48,smoke:260,fire:310})){
    particles[kind]={head:0,items:Array.from({length:Math.ceil(count*scale)},()=>({
      age:1,life:0,p:new V(),v:new V(),rot:new V(),spin:new V(),floor:new V(),normal:new V()
    }))}
  }
  function seedPiece(kind,s,c,power,side,burst){
    const bank=particles[kind],a=bank.items[bank.head++%bank.items.length]
    const smoke=kind==='smoke',flame=kind==='fire',spark=kind==='sparks',large=kind==='metal'
    const gas=smoke||flame,rate=burst?1:.25
    const yaw=c.yaw+(c.spin||0)
    const longitudinal=burst?(rand()-.5)*1.64:-1.22+(rand()-.5)*1.4
    const lateral=burst?(rand()-.5)*1.26+side*.38:(rand()-.5)*1.1
    a.p.copy(s.pos).addScaledVector(s.forward,cos(yaw)*longitudinal-sin(yaw)*lateral)
      .addScaledVector(s.right,sin(yaw)*longitudinal+cos(yaw)*lateral)
    a.p.y+=c.height+.36+rand()*.56
    a.floor.copy(s.pos)
    a.normal.crossVectors(s.right,s.forward).normalize()
    a.age=0;a.energy=power
    a.life=smoke?1.23+rand()*1.4:flame?.29+.54*rand():spark?.3+rand()*.86:1.1+rand()*1.48
    a.size=(smoke?1.06:flame?.66:spark?.025:large?.31:.085)*(.46+rand()*.94)*(.69+.31*power)
    a.phase=rand()*PI*2
    const velocity=gas?(burst?7:1.7):spark?20:large?6.4:11
    const spread=velocity*(.45+.55*rand())*power
    a.v.copy(s.forward).multiplyScalar(c.speed*(gas?.39:.62)+spread*cos(a.phase))
    a.v.addScaledVector(s.right,spread*sin(a.phase)-side*rate*1.4)
    a.v.y+=gas?(smoke?4:2.4)+rand()*2.45:(spark?1:2)+rand()*(large?5:10)*power
    a.rot.set(rand()*6,rand()*6,rand()*6)
    a.spin.set(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(large?17:38)
    a.color=colors[(large?4:0)+Math.floor(rand()*4)]
    a.bounces=0
  }
  function emit(c,dt,camera,index=c.id){
    const wreck=c.wreck,rig=rigs[index]??={}
    if(!wreck){rig.event=null;rig.credit=0;return}
    const s=track.sample(c.distance,c.offset)
    if(s.pos.distanceToSquared(camera.position)>170**2)return
    const age=wreck.age,power=clamp(wreck.severity??.86),side=wreck.side||1
    if(rig.count!==c.wreckCount||!rig.event){
      rig.event=wreck;rig.count=c.wreckCount;rig.credit=0
      if(age<.45){
        for(const [kind,n] of [['glass',46],['metal',16],['sparks',104],['fire',31],['smoke',14]]){
          for(let j=0;j<n*scale*power;j++)seedPiece(kind,s,c,power,side,true)
        }
      }
    }
    const energy=clamp(1-age/.38)
    if(energy>0){
      p.copy(s.pos);p.y+=c.height+.94
      const size=.52+2.9*(1-energy)
      billboard(flash,p,size*1.65,size,0,ember,energy*.91)
      billboard(flash,p,size,size*.79,0,hot,energy)
      billboard(flash,p,size*2.5,.18,0,hot,energy*.8)
    }
    rig.credit+=dt*79*scale
    while(rig.credit>=1){
      rig.credit--
      seedPiece('fire',s,c,power,side,false)
      if(rand()<.56)seedPiece('smoke',s,c,power,side,false)
      if(rand()<.67)seedPiece('sparks',s,c,power,side,false)
    }
  }
  function integrate(a,dt,kind){
    const gas=kind==='fire'||kind==='smoke'
    a.age+=dt
    if(gas){
      const sway=3*sin(a.phase+a.age*6)
      a.v.x+=dt*(sway+.61);a.v.z+=dt*1.1*cos(a.phase+a.age*4)
      a.v.y+=dt*(kind==='fire'?6:2.8)
      a.v.multiplyScalar(Math.exp(-dt*1.52))
    }else{
      a.v.y-=dt*16
      a.v.multiplyScalar(Math.exp(-dt*(kind==='sparks'?.97:.24)))
    }
    a.p.addScaledVector(a.v,dt)
    if(!gas){
      const height=q.subVectors(a.p,a.floor).dot(a.normal)
      if(height<.028){
        a.p.addScaledVector(a.normal,.028-height)
        a.v.reflect(a.normal).multiplyScalar(.48)
        a.spin.multiplyScalar(.51);a.bounces++
        if(a.bounces>4)a.life=min(a.age+.31,a.life)
      }
    }
  }
  function reset(){
    for(const bank of Object.values(particles)){
      bank.head=0
      for(const a of bank.items)a.age=a.life
    }
    rigs.length=0
  }
  function update(dt,race,camera){
    view.set(0,0,-1).applyQuaternion(camera.quaternion)
    panels.count=shards.count=0
    for(const c of race.cars)emit(c,dt,camera)
    for(const [i,c] of race.traffic.entries())if(c.wreck||rigs[i+6])emit(c,dt,camera,i+6)
    for(const [kind,bank] of Object.entries(particles)){
      for(const a of bank.items){
        if(a.age>=a.life)continue
        integrate(a,dt,kind)
        const u=clamp(a.age/a.life),fade=1-u
        const size=a.size
        if(kind==='fire'){
          const width=size*(.67+.39*sin(u*PI)),height=size*(.88+u*.51)
          const alpha=clamp(3.5*fade)*clamp(.37+15*u)
          shade.copy(hot).lerp(red,pow(u,.65))
          billboard(flame,a.p,width,height,.28*sin(a.phase+u*6),shade,alpha*.91)
          billboard(flash,a.p,width*1.75,height*1.18,0,ember,.22*alpha*fade)
        }else if(kind==='smoke'){
          const width=size*(.49+u*1.67)
          shade.copy(burn).lerp(ash,u)
          billboard(smoke,a.p,width,width*1.23,a.phase+u*.95,shade,.86*clamp(u*5)*clamp(fade*2))
        }else if(kind==='sparks'){
          streak.copy(a.v).multiplyScalar(.018)
          axis.crossVectors(view,streak).normalize().multiplyScalar(size)
          shade.copy(hot).lerp(red,u)
          flash.card(a.p,axis,streak,shade,fade)
          billboard(flash,a.p,size*3.5,size*3.5,0,ember,fade*.8)
        }else{
          const mesh=kind==='glass'?shards:panels,k=mesh.count++
          a.rot.addScaledVector(a.spin,dt)
          object.position.copy(a.p);object.rotation.set(a.rot.x,a.rot.y,a.rot.z)
          const factor=size*clamp(fade*4)
          object.scale.set(factor,.56*factor,factor*.77)
          object.updateMatrix();mesh.setMatrixAt(k,object.matrix);mesh.setColorAt(k,a.color)
          if(kind==='metal'&&u<.43){
            eye.copy(a.p).addScaledVector(a.normal,.046)
            billboard(flash,eye,size*1.32,size,.15,ember,.74*clamp(1-u*2.33))
          }
        }
      }
    }
    for(const m of [panels,shards]){
      m.visible=m.count>0
      if(m.count)m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true
    }
    smoke.commit();flame.commit();flash.commit()
  }
  return {reset,update}
}
