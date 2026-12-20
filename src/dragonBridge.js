import * as T from 'three'

const V=T.Vector3
const yellow=0xffb700,amber=0xe68100,edge=0xffda46,bronze=0x9c4808
const up=new V(0,1,0)

// Bake the welded pieces into one indexed mesh per material. Preserve hard
// normals on cut edges and smooth normals on the tubes and rolled lips.
function assembly(){
 const positions=[],normals=[],colors=[],indices=[],c=new T.Color()
 function add(g,tint){
  const {position,normal}=g.attributes,base=positions.length/3
  c.set(tint)
  for(let i=0;i<position.count;i++){
   positions.push(position.getX(i),position.getY(i),position.getZ(i))
   normals.push(normal.getX(i),normal.getY(i),normal.getZ(i))
   colors.push(c.r,c.g,c.b)
  }
  if(g.index)for(const i of g.index.array)indices.push(base+i)
  else for(let i=0;i<position.count;i++)indices.push(base+i)
 }
 function pipe(points,r,color,steps=points.length*2,sides=10){
  const path=new T.CatmullRomCurve3(points)
  add(new T.TubeGeometry(path,steps,r,sides,false),color)
 }
 function rod(a,b,r,color){
  const dir=b.clone().sub(a),mid=a.clone().lerp(b,.5)
  const g=new T.CylinderGeometry(r,r,dir.length(),8)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
  add(g.translate(mid.x,mid.y,mid.z),color)
 }
 function mesh(name,material){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  const o=new T.Mesh(g,material)
  o.name=name
  return o
 }
 return {add,pipe,rod,mesh}
}

// Survey every section on the same centreline used by the suspension.
// The pavement belongs to road.js. Even at the summit the deck top stays
// 18 cm below it and the pier caps sit entirely under the box girder.
function bridgeDeck(track,waterLine){
 const concrete=assembly(),half=track.width/2
 const start=74,end=366
 const section=[[-half-2.6,-.18],[half+5.6,-.18],[half+5.6,-.91],[half+2,-1.15],
  [half+.6,-2.18],[-half+.6,-2.18],[-half-.5,-1.15],[-half-2.6,-.91]]
 const tones=[0xb4b1a8,0xc8c7bf,0x68737b,0x959fa4,0x656b71,0x959fa4,0x68737b,0xc8c7bf]
 function ring(d){
  const {pos,right}=track.sample(d)
  return section.map(([x,y])=>pos.clone().addScaledVector(right,x).addScaledVector(up,y))
 }
 let previous=ring(start)
 for(let d=start+2;d<=end;d+=2){
  const next=ring(d)
  for(let i=0;i<next.length;i++){
   const j=(i+1)%next.length
   const face=new T.BufferGeometry().setFromPoints([previous[i],previous[j],next[i],next[j]])
   face.setIndex([0,1,2,2,1,3])
   face.computeVertexNormals()
   concrete.add(face,tones[i])
  }
  previous=next
 }
 for(const d of [97,157,221,285,346]){
  const {pos,right}=track.sample(d)
  const yaw=Math.atan2(-right.z,right.x)
  const height=pos.y-3.6-(waterLine-2)
  function box(x,y,w,h,l,tint){
   const center=pos.clone().addScaledVector(right,x)
   concrete.add(new T.BoxGeometry(w,h,l).rotateY(yaw).translate(center.x,center.y+y,center.z),tint)
  }
  box(0,-2.89,21,1.58,4.7,0x969895)
  for(const side of [-1,1])box(side*6,-3.6-height*.5,3.8,height,3.6,0xadb1ae)
 }
 return concrete.mesh('Dragon Bridge deck',new T.MeshStandardMaterial({vertexColors:true,roughness:.84}))
}

function backbone(track,quality,metal){
 const truss=assembly(),lane=track.width/2+3.25
 const at=(d,x,h)=>track.sample(d,lane+x).pos.addScaledVector(up,h)
 // The pitch relative to the deck is zero at every saddle.
 const height=d=>2.07+12.8*Math.sin((d-158)*Math.PI/64)**2
 const path=(d,x,y)=>at(d,x,height(d)+y)
 const spans=quality===0?108:184
 for(let k=0;k<6;k++){
  const a=k*Math.PI/3,x=1.24*Math.sin(a),y=1.24*Math.cos(a)
  const p=[at(149,x,9.8+y),at(151,x,9.25+y),at(153.7,x,6.3+y),at(156,x,2.75+y)]
  for(let d=158;d<=350;d+=2)p.push(path(d,x,y))
  p.push(at(353,x,2.58+y),at(357,x,4.42+y),at(360,x,5.15+y))
  truss.pipe(p,.65,k===3?amber:k%2?yellow:0xffc421,spans,quality===2?14:9)
 }
 for(let d=158;d<=350;d+=4){
  const h=height(d)
  if(h<2.7){
   truss.add(new T.BoxGeometry(3.84,.72,3.6).translate(...at(d,0,.18).toArray()),bronze)
  }else for(const s of [-1,1]){
   truss.rod(at(d,s*1.41,-.18),path(d,s*1.41,-.42),.057,0xb29963)
   truss.rod(at(d,s*1.41,-.18),at(d,s*1.41,.39),.134,bronze)
   truss.rod(path(d,s*1.41,-.8),path(d,s*1.41,.79),.14,amber)
  }
  // Rolled steel collars and staggered side scales break up each long tube.
  const collar=[]
  for(let j=0;j<=16;j++){
   const a=j*Math.PI/8
   collar.push(path(d,1.81*Math.cos(a),1.89*Math.sin(a)))
  }
  truss.pipe(collar,.095,amber,16,6)
  // Folded, shingled plates, with the outer edges turned outwards.
  for(const s of [-1,1]){
   const scale=new T.BufferGeometry().setFromPoints([
    path(d,s*1.73,.83),path(d,s*1.79,-.74),path(d+1.97,s*2.12,-.28),
    path(d+3.86,s*2.01,1.03),path(d+1.6,s*1.82,1.36)
   ])
   scale.setIndex([0,1,2,0,2,4,4,2,3])
   scale.computeVertexNormals()
   truss.add(scale,d%8===2?0xffbf11:0xffaa00)
   truss.rod(path(d+1.97,s*2.12,-.28),path(d+3.86,s*2.01,1.03),.064,edge)
   const g=new T.BufferGeometry().setFromPoints([
    path(d,s*.16,1.54),path(d,s*1.65,.65),path(d+2,s*1.98,1.39),
    path(d+3.93,s*1.3,1.49),path(d+3.93,s*.22,2.58),path(d+2,s*.88,1.96)
   ])
   g.setIndex([0,1,5,1,2,5,2,3,5,3,4,5,4,0,5])
   g.computeVertexNormals()
   truss.add(g,d%8===2?0xffc317:yellow)
   truss.rod(path(d+3.93,s*1.3,1.49),path(d+3.93,s*.22,2.58),.063,edge)
  }
 }
 // Taper the five flukes into swept points at the far abutment.
 for(let j=-2;j<=2;j++){
  const fluke=new T.BufferGeometry(),vertices=[],faces=[]
  for(let i=0;i<=14;i++){
   const u=i/14,r=(1-u**3)*.81+.025
   const d=355+8*u-1.8*u**3,x=j*(.54+1.21*u)
   for(let k=0;k<10;k++){
    const a=k*Math.PI/5
    const point=at(d+1.95*r*Math.cos(a),x+r*Math.sin(a),3.78+u*(6.8-Math.abs(j))-.89*Math.sin(u*3.14))
    vertices.push(...point.toArray())
    const a0=i*10+k,b0=i*10+(k+1)%10
    if(i)faces.push(a0,b0,b0-10,a0,b0-10,a0-10)
   }
  }
  fluke.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  fluke.setIndex(faces)
  fluke.computeVertexNormals()
  truss.add(fluke,j%2?amber:yellow)
 }
 return truss.mesh('Dragon Bridge steel arches',metal)
}

// Local +Z looks up the approach. Each outline is drawn in side elevation
// (longitudinal, vertical) then cut from plate stock across the width.
function dragonHead(track,quality,metal){
 const head=new T.Group(),shell=assembly(),lamps=assembly()
 head.name='Cầu Rồng'
 head.position.copy(track.sample(149,track.width/2+3.25).pos)
 head.position.y+=9.8
 // Present the decorated flank on the downhill side of the approach.
 head.rotation.set(.145,.31,0,'YXZ')
 function plate(x,depth,color,outline,bevel=.055,flare=0){
  const shape=new T.Shape()
  shape.moveTo(...outline[0])
  for(const step of outline.slice(1)){
   if(step.length===2)shape.lineTo(...step)
   else shape.bezierCurveTo(...step)
  }
  shape.closePath()
  const cut=new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,
   bevelSegments:quality===2?3:1,curveSegments:quality===0?5:9})
  cut.rotateY(-Math.PI/2).translate(x+depth/2,0,0)
  if(flare){
   const p=cut.attributes.position
   for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)+Math.max(0,-p.getZ(i)-1.8)*flare)
   cut.computeVertexNormals()
  }
  shell.add(cut,color)
 }
 function lens(x,y,z,rx,ry,rz,yaw,tint,batch=shell){
  const detail=rx<.2?8:quality===2?24:16
  batch.add(new T.SphereGeometry(1,detail,Math.ceil(detail*.6)).scale(rx,ry,rz).rotateY(yaw).translate(x,y,z),tint)
 }
 // Continuous forehead, raised nasal bridge and hooked upper lip.
 const crown=[[-5,-1.4],[-5,2.2,-2.8,4.35,-.5,4.07],[1.64,3.95,2.35,2.54,3.26,1.97],
  [4.11,3.36,5.43,3.48,6.13,2.7],[6.98,2.09,6.57,1.27,7.53,.8],
  [7.38,.18,6.91,-.08,6.11,.22],[4.94,.51,4.48,1.04,3.46,.82],
  [2.39,.67,1.71,-.51,1.03,-1.88],[-1.6,-2.75]]
 plate(0,4.25,yellow,crown,.24)
 const jaw=[[-3.86,-1.46],[.39,-1.93],[2.64,-2.37,5.48,-2.41,7.19,-1.24],
  [6.85,-2.69,5.61,-3.47,4.05,-3.66],[.81,-4.33,-1.12,-4.17,-3.71,-2.61]]
 plate(0,3.56,0xf5a500,jaw,.29)
 shell.pipe([new V(-1.94,-2.27,5.16),new V(-1.85,-1.44,7.03),new V(-1.22,-1.29,7.41),
  new V(0,-1.43,7.52),new V(1.22,-1.29,7.41),new V(1.85,-1.44,7.03),new V(1.94,-2.27,5.16)],.19,edge,30)
 shell.pipe([new V(-2.28,.56,5.4),new V(-2.13,.41,7.12),new V(0,.21,7.37),
  new V(2.13,.41,7.12),new V(2.28,.56,5.4)],.13,amber,26)
 plate(0,3.05,0x652609,[[.18,-1.5],[2.09,.69],[3.74,.74],[3.14,-1.91]],.06)
 plate(0,3.46,0xb63f0b,[[1.57,-1.33],[4.1,-1.62,5.16,-1.96,6.65,-1.23],
  [6.34,-1.74,4.36,-2.3,2.55,-2.3]],.055)
 // Recessed fire outlet with concentric bronze bezels.
 for(const [z,r,color] of [[4.05,.93,bronze],[4.16,.8,edge],[4.21,.71,0x301a14],[4.26,.42,0x0e1015]]){
  shell.add(new T.CylinderGeometry(r,r,.16,32).rotateX(Math.PI/2).translate(0,-.32,z),color)
 }
 const cheek=[[-5.58,1.12],[-4.56,3.8,-2.56,4.24,-.95,3.74],[.5,3.34,1.91,2.5,2.49,1.22],
  [3.34,-.09,3.2,-1.5,5.8,-1.22],[5.11,-2.66,4.22,-2.78,3.76,-2.69],
  [3.9,-2.16],[2.03,-3.61],[2.03,-2.49],[.3,-3.92],[.43,-2.89],
  [-1.28,-3.83],[-1.11,-2.55],[-3.8,-2.7],[-5.7,-1.86]]
 const mane=[[-1.2,2.9],[-3.26,4.95,-5.11,3.11,-7.62,4.42],
  [-7.97,3.84,-8.04,3.37,-8.09,2.96],[-5.65,3.63,-5.37,2.35,-4.19,2.41],
  [-6.49,2.15,-8.41,.61,-8.66,1.86],[-8.86,2.93,-10.34,2.41,-10.05,1.1],
  [-9.52,-1.39,-6.6,1.07,-4.32,.42],[-6.17,-.1,-6.93,-1.29,-9.19,-.57],
  [-8.67,-2.31,-6.18,-1.38,-4.58,-1.1],[-6.3,-2.4,-7.27,-2.49,-8.46,-2.69],
  [-6.32,-4.02,-4.12,-2.17,-2.34,-2.24]]
 const brow=[[2.37,1.12],[1.97,2.1,.94,2.46,.37,2.53],[-1.37,2.66,-1.52,1.83,-3.53,2.46],
  [-2.91,3.38,-1.71,3.11,-1.89,3.97],[-2.12,5.29,.26,5.09,.52,3.33],
  [2.04,3.06,2.24,2.01,2.37,1.12]]
 for(const s of [-1,1]){
  plate(s*2.26,.24,0xffa800,mane,.05,s*.29)
  plate(s*2.54,.22,yellow,cheek)
  plate(s*2.93,.27,edge,brow)
  // Rolled rims and swept tips stand clear of the cut plates.
  const sweep=(points,r,color)=>shell.pipe(points.map(([x,y,z])=>new V(s*x,y,z)),r,color,18)
  sweep([[2.47,2.45,-1],[2.94,3.19,-3.12],[3.56,3.62,-5.58],[3.91,4.45,-7.13]],.2,yellow)
  sweep([[2.16,.94,5.1],[2.89,.59,5.98],[3.83,-.24,4.9],[4.25,-.81,2.25],
   [4.33,-.87,.11],[4.27,-.29,-2.53],[4.29,.44,-3.18],[4.23,.39,-2.61]],.14,edge)
  sweep([[1.83,-2.44,5.65],[2.24,-2.84,4.44],[2.45,-3.12,2.32],[2.52,-3.48,1.94]],.18,amber)
  sweep([[1.98,-2.29,6.22],[2.35,-3.22,4.73],[2.36,-3.77,2.55],[2.16,-3.37,.34]],.1,edge)
  for(let i=0;i<4;i++){
   const z=2.94+i*.89
   plate(s*1.79,.28,0xffda74,[[z,.74],[z+.57,.67],[z+.36,-.32,z+.08,-.58,z-.12,-.7]],.03)
  }
  // Elliptical eye and socket on a splayed face, readable at road height.
  const a=s*1.17
  function eye(offset,rx,ry,rz,color,batch){
   lens(s*2.65+Math.sin(a)*offset,1.21,1+Math.cos(a)*offset,rx,ry,rz,a,color,batch)
  }
  eye(0,1.55,1.25,.63,bronze)
  eye(.19,1.4,1.09,.59,edge)
  eye(.42,1.19,.94,.48,0x47190c)
  eye(.65,1.02,.81,.32,0xff6512,lamps)
  eye(.82,.56,.64,.23,0x35170e)
  lens(s*3.56,1.53,1.63,.16,.18,.13,a,0xffefac,lamps)
  // Raised nostril flanges and riveted scalloped cheek plates.
  lens(s*1.27,1.96,6.21,1.17,.98,.88,s*.31,0xffbc0b)
  lens(s*1.47,1.84,6.84,.67,.52,.32,s*.31,amber)
  lens(s*1.53,1.85,6.99,.51,.36,.23,s*.31,0x60250a)
  for(let j=0;j<2;j++)for(let k=0;k<4;k++){
   const z=1.24-1.58*k-.65*j,y=-.27-j*1.09+.16*k
   sweep([[2.72,y,z-.51],[2.72,y-.32,z-.21],[2.72,y-.36,z+.13],[2.72,y,z+.54]],.048,amber)
   lens(s*2.73,y,z,.066,.09,.09,0,edge)
  }
 }
 // Transverse seams follow the rolled underside of the jaw.
 for(let i=0;i<5;i++){
  const z=1.7+i*.92,y=-4.22+.075*(z-1.9)**2
  shell.pipe([new V(-2.03,y+.38,z),new V(-1.7,y,z+.2),new V(0,y-.03,z+.35),
   new V(1.7,y,z+.2),new V(2.03,y+.38,z)],.105,amber,10,6)
 }
 head.add(shell.mesh('Dragon head • cut steel',metal),
  lamps.mesh('Dragon eyes',new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})))
 return head
}

export function dragonBridge(track,waterLine,quality){
 const bridge=new T.Group()
 bridge.name='Dragon Bridge'
 const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.32,metalness:.32,
  emissive:0x7a3700,emissiveIntensity:.16,side:T.DoubleSide})
 bridge.add(bridgeDeck(track,waterLine),backbone(track,quality,metal),dragonHead(track,quality,metal))
 bridge.traverse(o=>{
  if(!o.isMesh)return
  o.layers.enable(2)
  o.receiveShadow=!o.material.isMeshBasicMaterial
  o.castShadow=quality>0&&o.material===metal
 })
 return bridge
}
