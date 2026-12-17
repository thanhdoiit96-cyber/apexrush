import * as T from 'three/webgpu'
import {pass,uniform,vec2,vec3,vec4,uv,mix,float} from 'three/tsl'
import {bloom} from 'three/addons/tsl/display/BloomNode.js'
import {ao} from 'three/addons/tsl/display/GTAONode.js'
import {events} from './lighting.js'

// All light transport is accumulated in scene-linear HDR before the renderer's ACES transform.
export function cinema(renderer,scene,camera,id,quality){
 if(!quality)return {draw:()=>renderer.render(scene,camera),dispose(){}}
 const studio=id<0,night=id===0||id===2
 const pipe=new T.RenderPipeline(renderer)
 const layer=pass(scene,camera,{samples:4})
 const color=layer.getTextureNode('output')
 const depth=layer.getTextureNode('depth')
 const bloomPass=bloom(color.min(4),studio?.16:night?.27:.14,.39,.83)
 const ambient=ao(depth,null,camera)
 ambient.resolutionScale=studio||quality===2?.75:.5
 ambient.samples.value=quality===2?15:9
 ambient.radius.value=studio?.34:.83
 ambient.thickness.value=studio?.42:1.5
 const occ=ambient.getTextureNode().r
 const vel=uniform(0),basis=uniform(new T.Matrix3()),lens=uniform(new T.Vector2())
 const tail=[uniform(new T.Vector2()),uniform(new T.Vector2())],heat=uniform(0),pulse=uniform(0),aspect=uniform(1)
 const projected=new T.Vector3()
 const sun=uniform(new T.Vector3()),altitude=uniform(0),power=uniform(1)
 const off=uv().sub(vec2(.5,.52))
 const r2=off.dot(off)
 let image=color.rgb
 if(!studio){
  // Narrow radial shutter. The dashboard and center of the road stay sharp.
  const step=off.mul(r2.smoothstep(.027,.32)).mul(vel)
  // Project the exhausts every frame so the refraction follows steering, flight and all three cameras.
  const envelope=node=>uv().sub(node).mul(vec2(aspect,.72)).length().smoothstep(.006,.058).oneMinus()
  const shimmer=uv().y.mul(234).sub(pulse.mul(21)).sin().mul(uv().x.mul(263).add(pulse.mul(9)).cos())
  let shift=envelope(tail[0]).add(envelope(tail[1])).mul(heat)
  if(id===1||id===5){
   const air=layer.getViewZNode().negate().smoothstep(34,138)
   shift=shift.add(air.mul(uv().y.sub(.46).abs().smoothstep(.03,.15).oneMinus()).mul(.0016))
  }
  const refract=vec2(shimmer,shimmer.mul(.66)).mul(shift)
  image=color.sample(uv().add(refract)).rgb.mul(.52).add(color.sample(uv().sub(step.mul(.33))).rgb.mul(.2))
   .add(color.sample(uv().sub(step.mul(.68))).rgb.mul(.16)).add(color.sample(uv().sub(step)).rgb.mul(.12))
 }
 image=image.mul(mix(float(studio?.34:.41),float(1),occ))
 if(!studio){
  const ray=basis.mul(vec3(uv().sub(.5).mul(lens),-1))
  const dist=layer.getViewZNode().negate().min(240)
  // Integrate an exponential aerosol layer along each visible camera ray, stopping at geometry.
  let sum=float(0)
  for(let k=0;k<6;k++){
   const height=altitude.add(ray.y.mul(dist).mul((k+.5)/6))
   sum=sum.add(height.max(0).mul(-.053).exp())
  }
  const optical=sum.mul(dist).mul(ray.length()).mul(events[id][6]*.072).mul(power)
  const trans=optical.negate().exp()
  const facing=ray.normalize().dot(sun).max(0)
  const haze=uniform(new T.Color(events[id][4])).mul(.57)
  const scatter=uniform(new T.Color(events[id][5])).mul(facing.pow(12).mul(.46).add(facing.pow(75).mul(1.5)))
  image=image.mul(trans).add(haze.add(scatter).mul(trans.oneMinus()))
 }
 const hdr=image.add(bloomPass.rgb)
 const lum=hdr.dot(vec3(.2126,.7152,.0722))
 const grade=mix(vec3(.88,.98,1.065),vec3(1.06,1.022,.986),lum.smoothstep(.019,.55))
 const film=mix(vec3(lum),hdr,studio?.96:.92).mul(grade).mul(r2.mul(-.52).add(1))
 pipe.outputNode=vec4(film,1)
 const key=scene.children.find(n=>n.isDirectionalLight)
 return {
  draw(p,tunnel,ground,outlets,tick){
   if(!studio){
    camera.updateMatrixWorld()
    pulse.value=tick;aspect.value=camera.aspect
    heat.value=outlets.length?(p.nitro?.006:.0022*p.throttle):0
    for(let i=0;i<2&&outlets.length;i++){
     const jet=outlets[i*(outlets.length-1)]
     jet.localToWorld(projected.set(0,.035,.26)).project(camera)
     tail[i].value.set(.5+.5*projected.x,.5-.5*projected.y)
    }
    basis.value.setFromMatrix4(camera.matrixWorld)
    lens.value.set(2/camera.projectionMatrix.elements[0],-2/camera.projectionMatrix.elements[5])
    altitude.value=camera.position.y-ground
    sun.value.subVectors(key.position,key.target.position).normalize()
    power.value=(1-.82*tunnel)*(night?1.24:.86)
    vel.value=Math.min(.048,(p.speed/106)**3*.018+(p.nitro?.026:0)+p.hit*.016)
   }
   pipe.render()
  },
  dispose(){pipe.dispose();ambient.dispose();bloomPass.dispose();layer.dispose()}
 }
}

// Screen-space lens deposit, triggered once on a severe collision.
export function collisionLens(canvas){
 let age=4,prev=0
 const ctx=canvas.getContext('2d'),rand=Math.random
 function splash(side){
  const w=canvas.width,h=canvas.height
  ctx.clearRect(0,0,w,h)
  ctx.save()
  ctx.translate(side>0?w:0,h*(.2+.55*rand()));ctx.scale(side>0?-1:1,1)
  for(let i=0;i<380;i++){
   const angle=(rand()-.5)*2.96,d=rand()**2*480
   const x=Math.cos(angle)*d-17,y=Math.sin(angle)*d
   const r=(.9+rand()**5*38)*Math.exp(-d/112)+rand()*2
   ctx.save();ctx.translate(x,y);ctx.rotate(angle)
   ctx.scale(1+d/350,.42+rand()*.48)
   const m=ctx.createRadialGradient(0,0,0,0,0,r*1.2)
   m.addColorStop(0,'#640005bf');m.addColorStop(.74,'#4a0004cc');m.addColorStop(1,'#35010665')
   ctx.fillStyle=m;ctx.beginPath()
   for(let k=0;k<24;k++){
    const a=k*Math.PI/12,R=r*(.76+.32*rand()+.27*Math.cos(a))
    ctx.lineTo(R*Math.cos(a),R*Math.sin(a))
   }
   ctx.closePath();ctx.fill()
   if(r>8){ctx.fillStyle='#ffa78b45';ctx.fillRect(-r*.46,-r*.22,r*.17,.9)}
   ctx.restore()
  }
  ctx.restore()
 }
 return (dt,p,on)=>{
  if(!on||!p){canvas.hidden=true;age=4;prev=0;return}
  if(p.hit>prev && (p.impactSpeed>11||p.hit>.84)){
   age=0;splash(p.impactSide||1);canvas.hidden=false
  }
  prev=p.hit
  if(age<3){
   age+=dt;canvas.style.opacity=Math.max(0,1-(age/3)**1.5)
   canvas.style.transform='translateY('+age*age*1.7+'px)'
  }else canvas.hidden=true
 }
}
