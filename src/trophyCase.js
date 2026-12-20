import * as T from 'three/webgpu'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {achievements,finishes,shelfSize} from './achievements.js'
import {paths} from './milestones.js'

// One metre per bay. All the metalwork for a prize shares one draw call.
export function trophyCase(scene,bank){
 const rack=new T.Group()
 rack.name='World Series • trophy case'
 rack.rotation.y=-Math.PI/2
 rack.position.set(8.38,1.62,2.12)
 scene.add(rack)
 const steel=new T.MeshStandardMaterial({vertexColors:true,metalness:.51,roughness:.32})
 const polished=finishes.map(color=>new T.MeshStandardMaterial({color,vertexColors:true,metalness:.78,roughness:.21}))
 const ghost=new T.MeshStandardMaterial({color:0x293443,metalness:.25,roughness:.49})
 const led=new T.MeshBasicMaterial({vertexColors:true})
 const parts=[]
 function part(geo,color,x,y,z,rz=0,rx=0){
  geo.rotateX(rx).rotateZ(rz).translate(x,y,z)
  const n=geo.attributes.position.count,c=new T.Color(color),colors=new Float32Array(n*3)
  for(let i=0;i<n;i++)c.toArray(colors,i*3)
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  parts.push(geo.index?geo.toNonIndexed():geo)
 }
 const box=(color,x,y,z,w,h,d,a)=>part(new T.BoxGeometry(w,h,d),color,x,y,z,a)
 function cast(material,parent=rack){
  const mesh=new T.Mesh(mergeGeometries(parts),material)
  parts.length=0
  parent.add(mesh)
  return mesh
 }
 const black=0x101824,brass=0xc38741
 box(0x142030,0,0,-.33,4.14,3.14,.12)
 for(let i=0;i<5;i++)box(0x27313e,i-2,0,0,.045,3.1,.65)
 for(let j=0;j<4;j++){
  box(black,0,j-1.5,0,4.12,.095,.68)
  box(brass,0,j-1.49,.345,4.1,.013,.01)
 }
 cast(steel)
 let all=achievements(bank),page=0
 const slots=all.slice(0,shelfSize).map(({id},i)=>{
  const x=i%4-1.5,y=1-Math.floor(i/4)
  box(new T.Color(2.8,2.37,1.71),x,y+.441,.21,.83,.013,.037)
  return {id,x,y}
 })
 cast(led)
 const glow=new T.PointLight(0xffdfae,5.8,4.6)
 glow.position.set(0,1.15,1.55);rack.add(glow)
 for(const [i,bay] of slots.entries()){
  const {x,y,id}=bay,group=new T.Group()
  group.position.set(x,y-.448,0);rack.add(group)
  const metal=0xffffff
  const accent=[0x13bcbb,0xcb3446,0x2685e6,0x7c51d1][i%4]
  const cup=['star','cup','speed','crown'].includes(id)
  const medal=['flag','air','drift','impact'].includes(id)
  const disk=(color,r,h,z,depth=.04,n=48)=>part(new T.CylinderGeometry(r,r,depth,n),color,0,h,z,0,Math.PI/2)
  box(black,0,.075,0,.54,.145,.36)
  box(metal,0,.147,0,.56,.024,.38)
  box(metal,0,.081,.182,.34,.067,.008)
  for(let j=-1;j<=1;j++)box(black,j*.048,.08,.19,.023,.04,.008,-.36)
  if(cup){
   const r=id==='crown'?.245:id==='speed'?.16:.21
   const points=[[0,.16],[.174,.16],[.165,.19],[.076,.224],[.045,.27],[.052,.35],
    [.12,.39],[r*.86,.48],[r,.68],[r+.013,.70],[r+.013,.722],[r-.012,.722],[r-.023,.68],[.08,.44],[0,.42]]
   part(new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),48),metal,0,0,0)
   for(const side of [-1,1]){
    const handle=new T.CatmullRomCurve3([[r*.84,.65],[.345,.662],[.34,.56],[.274,.465],[.115,.42]].map(([x,y])=>new T.Vector3(x*side,y,0)))
    part(new T.TubeGeometry(handle,24,.022,9,false),metal,0,0,0)
   }
   if(id==='crown'){
    part(new T.SphereGeometry(.213,32,12,0,Math.PI*2,0,Math.PI/2),metal,0,.718,0)
    parts.at(-1).scale(1,.48,1).translate(0,.373,0)
    part(new T.OctahedronGeometry(.046),0xff6640,0,.853,0)
   }
   part(new T.CylinderGeometry(.065,.065,.054,32),accent,0,.3,0)
   disk(black,.097,.555,r-.009)
  }else if(medal){
   for(const side of [-1,1]){
    box(accent,side*.099,.65,-.01,.108,.376,.028,-side*.51)
    box(metal,side*.125,.65,.006,.014,.374,.008,-side*.51)
   }
   disk(metal,.217,.379,.04,.078)
   part(new T.TorusGeometry(.19,.012,7,48),metal,0,.379,.087)
   disk(black,.167,.379,.078,.02)
  }else{
   box(metal,0,.235,0,.16,.17,.12)
   disk(metal,.318,.499,0,.12,6)
   disk(accent,.293,.499,.063,.016,6)
   disk(black,.273,.499,.075,.026,6)
   for(const side of [-1,1])for(let j=0;j<4;j++)box(metal,side*(.16+j*.018),.386+j*.047,.1,.056,.02,.018,side*.67)
  }
  bay.model=cast(ghost,group)
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128
  const ctx=canvas.getContext('2d')
  ctx.scale(128/24,128/24)
  ctx.strokeStyle='white';ctx.lineWidth=1.9;ctx.lineJoin=ctx.lineCap='round'
  bay.ctx=ctx
  const art=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,color:metal})
  const scale=cup?.152:.255
  bay.emblem=new T.Mesh(new T.PlaneGeometry(scale,scale),art)
  bay.emblem.position.set(0,cup?.555:medal?.379:.5,cup?(id==='crown'?.26:id==='speed'?.175:.225):.103)
  group.add(bay.emblem)
 }
 function display(){
  for(const [i,slot] of slots.entries()){
   const {id,level}=all[i+page*shelfSize]
   slot.model.material=level?polished[level-1]:ghost
   const art=slot.emblem.material
   art.color.set(level?finishes[level-1]:'#b8c9db')
   art.opacity=level?1:.27
   if(slot.drawn!==id){
    slot.ctx.clearRect(0,0,24,24)
    slot.ctx.stroke(new Path2D(paths[id]))
    art.map.needsUpdate=true
    slot.drawn=id
   }
  }
 }
 return {
  refresh(bank){
   all=achievements(bank)
   display()
  },
  frame(camera,grid){
   const selected=Number(grid.dataset.shelf)||0
   if(selected!==page){page=selected;display()}
   const rect=grid.getBoundingClientRect()
   if(!rect.height)return
   const distance=4.55,scale=rect.width/4
   camera.clearViewOffset()
   camera.position.copy(rack.position);camera.position.x-=distance
   camera.lookAt(rack.position)
   camera.fov=2*Math.atan(innerHeight/(2*distance*scale))*180/Math.PI
   camera.setViewOffset(innerWidth,innerHeight,(innerWidth-rect.width)/2-rect.left,
    (innerHeight-rect.height)/2-rect.top,innerWidth,innerHeight)
  }
 }
}
