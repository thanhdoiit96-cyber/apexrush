import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import designs from './fleet.json' with {type:'json'}

export const fleet=designs.map(spec=>({
  ...spec,axles:[0,spec.base].map(d=>(spec.nose+d)*2/spec.length-1)
}))

// Cache source meshes, never the deformable chassis or per-car finishes.
const library=new Map(),sources=new Map()
const asset=(spec,low)=>'/fleet/'+spec.key+(low?'-low':'')+'.glb'

// Both detail levels use the same source images. Keep maps shared between
// instances, while each driver owns their paint and brake materials.
const images=new Map()
async function loadMaps(scene){
  if(typeof document==='undefined')return
  const pending=[]
  scene.traverse(mesh=>{
    const file=mesh.userData.texture
    if(!mesh.isMesh||!file)return
    if(!images.has(file)){
      const request=new T.TextureLoader().loadAsync('/fleet/'+file).then(map=>{
        map.flipY=false
        map.colorSpace=T.SRGBColorSpace
        map.wrapS=map.wrapT=T.RepeatWrapping
        map.anisotropy=8
        return map
      }).catch(error=>{images.delete(file);throw error})
      images.set(file,request)
    }
    pending.push(images.get(file).then(map=>{mesh.material.map=map}))
  })
  await Promise.all(pending)
}
export async function prepareCar(spec,low=false,read){
  if(!spec?.key)return
  const url=asset(spec,low)
  if(!library.has(url)){
    const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const load=read?read(url).then(data=>loader.parseAsync(data,'')):loader.loadAsync(url)
    library.set(url,load.then(async g=>{
      await loadMaps(g.scene)
      sources.set(url,g.scene)
      return g.scene
    }).catch(error=>{library.delete(url);throw error}))
  }
  return library.get(url)
}

export function assemble(template,spec,root,body,low,options,materials,rivalWheel=null){
  const wheels=[]
  const wing=new T.Group()
  const hinge=spec.key==='p1gtr'?.965:1.014
  wing.position.set(0,hinge,spec.key==='p1gtr'?1.987:spec.length/2-.19)
  wing.name='Rear aerofoil'
  const {key,tires,tracks,axles}=spec
  const active=key==='p1gtr'
  wing.visible=active||!!options.spoiler
  body.add(wing)
  const supports=new T.Group()
  supports.visible=wing.visible
  supports.position.y=.79
  body.add(supports)
  const cover=new T.Group()
  if(key==='sto'&&!low){
    cover.name='Inspection canopy'
    body.add(cover)
  }
  const doors={}
  if(key==='p1gtr')for(const side of [-1,1]){
    const door=new T.Group()
    door.position.set(.684*side,.729,-.819)
    door.name=side<0?'Butterfly L':'Butterfly R'
    doors[side<0?'L':'R']=door
    body.add(door)
  }
  // Keep cockpit geometry rigid during exterior impact deformation.
  const cabin=new T.Group(),handwheel=new T.Group()
  if(spec.suv&&!low){
    cabin.name='Passenger cell'
    // Move the driver, instruments and seats together to clear the VF 9's high cowl.
    if(key==='vf9')cabin.position.y=.127
    handwheel.name='Steering wheel'
    handwheel.position.set(-.405,.949,-.443)
    handwheel.rotation.order='XYZ'
    handwheel.rotation.x=-Math.atan(.342)
    body.add(cabin)
    cabin.add(handwheel)
  }
  const hubs={}
  for(const side of [-1,1])for(const [i,axle] of axles.entries()){
    const hub=new T.Group(),spin=new T.Group(),z=axle*spec.length/2
    const radius=tires[i][1]
    hub.position.set(side*tracks[i]/2,radius,z)
    hub.name=i?'Rear carrier':'Steering knuckle'
    hub.add(spin)
    rivalWheel?.(spin,side,radius,tires[i][0])
    root.add(hub)
    const corner={hub,spin,z,radius,frontWheel:!i,side,blurOffset:spec.imported?tires[i][0]/2+.002:undefined}
    hubs[i+(side<0?'L':'R')]=corner
    wheels.push(corner)
  }
  template.traverse(mesh=>{
    if(!mesh.isMesh)return
    const {part,finish}=mesh.userData
    // The M graphics are painted directly onto the rear quarter panels.
    // Removing those triangles would leave holes around the wheel arches.
    const solid=finish==='StripeM'&&!options.livery
    if(finish.startsWith('Stripe')&&!options.livery&&!solid)return
    if(part==='Flares'&&options.kit===false)return
    const wheel=hubs[part.slice(-2)]
    if(wheel&&rivalWheel)return
    const geo=mesh.geometry.clone()
    let parent=part==='Cover'&&!low?cover:body
    if(wheel){
      parent=part.startsWith('Wheel')?wheel.spin:wheel.hub
      const p=wheel.hub.position
      geo.translate(-p.x,-p.y,-p.z)
    }else if(part==='Cabin'||part==='Handwheel'){
      parent=part==='Cabin'?cabin:handwheel
      if(parent===handwheel){
        const p=handwheel.position
        geo.translate(-p.x,-p.y,-p.z).rotateX(-handwheel.rotation.x)
      }
    }else if(part==='Wing'||part==='Support'||part.startsWith('Door')){
      parent=part==='Wing'?wing:part==='Support'?supports:doors[part.at(-1)]
      const p=parent.position
      geo.translate(-p.x,-p.y,-p.z)
    }
    const mat=solid?materials.Paint:materials[finish]??(materials[finish]=mesh.material.clone())
    if(solid){
      const {position:p,uv}=geo.attributes
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
        uv.setXY(i,x+.63*z,y-.59*z+.17*x)
      }
    }else if(mesh.userData.texture&&mesh.material.map)mat.map=mesh.material.map
    if(mesh.userData.texture&&(finish==='White'||finish==='Red'))mat.emissiveMap=mat.map
    const lens=finish==='Lens'||finish==='TailLens'
    if(lens){
      mat.depthWrite=false
      mat.forceSinglePass=true
    }
    if(spec.imported||spec.suv)mat.side=T.DoubleSide
    const piece=new T.Mesh(geo,mat)
    piece.name=part==='Wing'?'Aerofoil '+finish:part==='Support'||part.startsWith('Door')?part+' '+finish:mat.name
    piece.castShadow=finish!=='Glass'&&!lens
    piece.receiveShadow=true
    parent.add(piece)
  })
  function openDoors(amount){
    for(const [side,door] of Object.entries(doors)){
      const sign=side==='L'?-1:1
      door.rotation.set(-amount*1.04,sign*amount*.58,sign*amount*.32,'YXZ')
      door.position.x=sign*(.684+.115*amount)
    }
  }
  return {wheels,openDoors:key==='p1gtr'?openDoors:null,actuate(dt,state){
    if(handwheel.parent){
      const angle=state.tireAngle??(state.steer||0)*(state.drift?-.27:.31)
      handwheel.rotation.z=-angle*7.5
    }
    if(!active)return
    const lift=T.MathUtils.smoothstep(state.speed||0,28,62)
    const deploy=Math.max(lift,state.brake?1:0)
    wing.position.y=T.MathUtils.damp(wing.position.y,hinge+(key==='p1gtr'?0:deploy*.053),9,dt)
    supports.scale.y=1+(wing.position.y-hinge)/.238
    wing.rotation.x=T.MathUtils.damp(wing.rotation.x,-deploy*(state.brake?.36:.13),9,dt)
  }}
}

export function templateFor(spec,low){
  return sources.get(asset(spec,low))
}
