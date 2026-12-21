import * as T from 'three/webgpu'

// Keep layer 0 for the race camera and layer 2 for the paint probe.
// Keep the same light set in both planar passes. Switching
// the river to the paint probe's light set stalls WebGL on every frame.
const indirect=3,river=4
const mirrors=new WeakMap()
export function cityMirror(mirror,water=false){
 mirrors.set(mirror.target,{reflector:mirror.reflector,layer:water?river:indirect})
}

// Called after the environment is complete, before the full-detail cars join it.
export function prepareCityPasses(scene,camera){
 // All cameras render the same pose. Update transforms once in drawRace.
 scene.matrixWorldAutoUpdate=false
 scene.traverse(o=>{
  const mirror=mirrors.get(o)
  if(mirror)mirror.reflector.getVirtualCamera(camera).layers.set(mirror.layer)
  if(o.isDirectionalLight)o.shadow.camera.layers.set(indirect)
  if(o.layers.isEnabled(0)&&(o.isLight||o.castShadow||!o.material?.transparent||o.userData.reflectInCity)){
   o.layers.enable(indirect)
   // The river sees the bridge, sky, boats and coarse buildings from the
   // paint probe. Omit small road hardware but keep the full light set.
   if(o.isLight||o.layers.isEnabled(2))o.layers.enable(river)
  }
 })
}

// Streaming leaves many batches empty at the grid. Compile one example
// per material and mesh type inside the actual film and mirror passes.
export function primeCity(world,road,draw){
 const keys=new Set(),restore=[]
 try{
  for(const group of [world,road])group.traverse(o=>{
   if(!o.isMesh||!o.layers.isEnabled(0))return
   const key=o.material.id+' '+o.type+' '+o.layers.mask
   if(keys.has(key))return
   keys.add(key)
   restore.push([o,o.visible,o.frustumCulled,o.count])
   o.visible=true
   o.frustumCulled=false
   if(o.isInstancedMesh)o.count=1
  })
  draw()
 }finally{
  for(const [o,visible,cull,count] of restore){
   o.visible=visible
   o.frustumCulled=cull
   if(o.isInstancedMesh)o.count=count
  }
 }
}

// A single closed hull with four tyres. The blurred asphalt reflection mostly
// sees the floor, sills and lamps. Keep the actual lamps for braking and tunnels.
export function cityCar(root,spec,paint){
 const {roof,length,tracks,axles,tires}=spec
 const w=(spec.shellWidth??spec.width)*.5,l=length*.5, tall=roof/length>.32
 const positions=[],colors=[],faces=[]
 const tint=new T.Color(paint??spec.color).multiplyScalar(.36)
 const black=new T.Color(0x101218),glass=new T.Color(0x243344)
 function point(x,y,z,c){
  colors.push(c.r,c.g,c.b)
  return positions.push(x,y,z)/3-1
 }
 function join(a,b,n){
  for(let i=0;i<n;i++){
   const j=(i+1)%n
   faces.push(a+i,a+j,b+j, a+i,b+j,b+i)
  }
 }
 function cap(a,n,reverse){
  for(let i=1;i<n-1;i++)faces.push(a,a+(reverse?i+1:i),a+(reverse?i:i+1))
 }
 const sections=[
  [-.96,.79,.44],[-.78,.96,.56],[-.43,1,.64],[-.07,.98,.97],
  [.24,.98,1],[.56,1,tall?.98:.86],[.81,.98,tall?.93:.68],[.95,.85,tall?.7:.59]
 ]
 for(const [depth,width,height] of sections){
  const z=depth*l,x=w*width,y=roof*height,belt=Math.min(y*.88,roof*.59)
  const a=point(-x*.86,.14,z,black)
  point(-x,belt*.63,z,tint)
  point(-x*.96,belt,z,tint)
  point(-x*.73,y,z,height>.7?glass:tint)
  point(x*.73,y,z,height>.7?glass:tint)
  point(x*.96,belt,z,tint)
  point(x,belt*.63,z,tint)
  point(x*.86,.14,z,black)
  if(a)join(a-8,a,8)
  else cap(0,8,true)
 }
 cap(positions.length/3-8,8,false)
 for(const [i,axle] of axles.entries())for(const side of [-1,1]){
  const [width,radius]=tires[i],a=positions.length/3
  for(const edge of [-1,1])for(let j=0;j<12;j++){
   const angle=j*Math.PI/6
   point((side*tracks[i]+edge*width)*.5,radius*(1-Math.cos(angle)),l*axle+radius*Math.sin(angle),black)
  }
  join(a,a+12,12)
  cap(a,12,true)
  cap(a+12,12,false)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setIndex(faces)
 const hull=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 hull.name='Wet road silhouette'
 hull.layers.set(indirect)
 hull.castShadow=true
 root.traverse(o=>{
  if(o.material?.name==='Tail LEDs'||o.material?.name==='Headlamps'){
   o.layers.enable(indirect)
   o.castShadow=false
  }
 })
 root.getObjectByName('Sprung chassis').add(hull)
}
