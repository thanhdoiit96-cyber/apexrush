import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Local +Z points to the bow. Loft the chines, sheer and gunwales along
// the same stations so that the rail and the deck follow the hull.
function build(kind){
 const skiff=kind==='sampan',ferry=kind==='waterbus'
 const length=skiff?8.5:ferry?29:18.4,beam=skiff?1.68:ferry?6.2:4.9
 const deck=skiff?.55:ferry?1.16:1.32
 const parts=[[],[],[],[]],white=0xf2efe6,chrome=0xc6d0d7,teak=0xaa653b,wood=0x632b18
 const ink=0x162633,paint=skiff?0x88331b:ferry?0xffa61a:white
 function put(geometry,color,surface=0){
  const g=geometry.index?geometry.toNonIndexed():geometry
  if(g!==geometry)geometry.dispose()
  g.deleteAttribute('uv')
  if(!g.attributes.normal)g.computeVertexNormals()
  const n=g.attributes.position.count,c=new T.Color(color)
  const attr=new T.Float32BufferAttribute(new Float32Array(n*3),3)
  for(let i=0;i<n;i++)attr.setXYZ(i,c.r,c.g,c.b)
  g.setAttribute('color',attr)
  parts[surface].push(g)
 }
 function box(c,x,y,z,w,h,d,m=0,r=0){
  const geo=r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)
  put(geo.translate(x,y,z),c,m)
 }
 function rod(a,b,r,c=chrome,m=1){
  const v=new T.Vector3(...a),u=new T.Vector3(...b).sub(v)
  const cylinder=new T.CylinderGeometry(r,r,u.length(),6)
  cylinder.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),u.clone().normalize()))
  v.addScaledVector(u,.5)
  put(cylinder.translate(v.x,v.y,v.z),c,m)
 }
 function oval(c,x,y,z,w,h,d,m=0){
  put(new T.SphereGeometry(1,10,6).scale(w,h,d).translate(x,y,z),c,m)
 }
 const station=t=>{
  const bow=Math.max(0,t),stern=Math.max(0,-t)
  const x=beam*.5*(skiff?1-.97*t*t:.997-.14*stern**4-(ferry?.5:.94)*bow**3)
  return {x,y:deck+(skiff?.53*t**4:.58*bow**3),z:t*length*.5}
 }
 function band(a,b,c,d,color,m=0){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c,...c,...b,...d],3))
  put(g,color,m)
 }
 function section(t,s){
  const {x,y,z}=station(t)
  return [[0,-.68,z*.95],[s*x*.82,-.13,z*.98],[s*x*.91,.09,z*.991],
    [s*x*.95,y*.57,z*.996],[s*x,y-.095,z],[s*x,y,z],[s*x*.9,y,z],
    [s*x*.85,skiff?.19:y-.04,z],[0,skiff?.19:y-.04,z]]
 }
 const boards=[0x34262a,0xa13827,skiff?wood:ferry?0x314863:0x172b40,paint,ink,teak,wood,teak]
 for(const s of [-1,1]){
  let prev=section(-1,s),last
  for(let i=0;i<=24;i++){
   const t=i/12-1,row=section(t,s),{x,y,z}=station(t)
   if(i)for(let j=0;j<boards.length;j++)band(prev[j],prev[j+1],row[j],row[j+1],boards[j])
   if(i===0||i===24)for(let j=0;j<5;j++){
    const opp=section(t,-s)
    if(s>0)band(opp[j],opp[j+1],row[j],row[j+1],boards[j])
   }
   const rail=[s*x*.98,y+(skiff?.04:.69),z]
   if(last){
    rod(prev[4],row[4],skiff?.024:.047,skiff?0xd49145:chrome)
    rod(last,rail,skiff?.041:.032,skiff?wood:chrome)
   }
   if(!skiff&&i%2===0)rod(row[5],rail,.031)
   last=rail;prev=row
  }
 }
 if(skiff){
  for(let i=-7;i<=7;i++){
   const {x,z}=station(i/10)
   box(i%2?0x935831:0x744023,0,.21,z,x*1.63,.044,.39)
   if(i%3===0)box(0xb57549,0,.49,z,x*1.84,.092,.27)
  }
  rod([-.54,.67,-2],[.55,1.27,-3.4],.035,wood)
  rod([.55,1.27,-3.4],[1.21,.02,-5.1],.046,teak)
  oval(wood,1.2,.03,-5.1,.14,.063,.42)
  for(let i=-2;i<=2;i++){
   for(const side of [-1,1])rod([side*.53,.34,i*.79],[side*.67,.54,i*.79],.035,teak)
  }
  for(let j=0;j<7;j++)put(new T.TorusGeometry(.205,.028,5,16).rotateX(Math.PI/2).translate(-.12,.27+j*.047,.64),j%2?0xba7c37:0xe1ad69)
  box(0x92251e,0,.46,.01,1.16,.19,.4)
  box(0x67422d,0,.62,.2,1.13,.46,.083)
  for(const s of [-1,1]){
   rod([0,.46,s*2.51],[0,2.23,s*2.51],.041,wood)
   rod([-.4,2.1,s*2.51],[.4,2.1,s*2.51],.03,wood)
  }
  let last
  for(let i=-4;i<=4;i++){
   const pt=[0,1.9+.019*i*i,i*.625]
   if(last)rod(last,pt,.013,wood)
   if(!(i%2)){
    const [x,y,z]=pt
    oval(i%4?0xff6433:0xffc453,x,y-.24,z,.161,.212,.161,3)
    for(const h of [.046,.429])box(wood,0,y-h,z,.149,.062,.149)
    rod([0,y-.43,z],[0,y-.61,z],.021,0xce2923)
   }
   last=pt
  }
 }else{
  const len=ferry?23:9.1,w=ferry?5.44:3.93
  const cabin=(width,depth,z,y,h)=>{
   box(paint,0,y+.38,z,width,.76,depth,0,.2)
   // Raked windscreen and recessed side glass under a cantilevered roof.
   const rake=ferry?.42:1.34
   const glass=new RoundedBoxGeometry(width-.22,h-.57,depth-.34,2,.26)
   const vertices=glass.attributes.position
   for(let k=0;k<vertices.count;k++){
    const v=vertices.getY(k)/(h-.57)+.5
    const u=vertices.getZ(k)/depth+.5
    vertices.setZ(k,vertices.getZ(k)-v*rake*u)
    vertices.setX(k,vertices.getX(k)*(1-.045*v))
   }
   glass.computeVertexNormals()
   put(glass.translate(0,y+h*.5+.27,z),ferry?0x557588:0x527889,2)
   box(paint,0,y+h,z-rake*.64,width+.32,.19,depth+.71-rake,0,.09)
   box(ink,0,y+h-.145,z-rake*.64,width+.16,.082,depth+.52-rake,1)
   for(let j=-1;j<=1;j++)rod([j*width*.26,y+.65,z+depth*.5-.14],[j*width*.24,y+h,z+depth*.5-rake-.14],.045,chrome)
   const n=Math.round(depth/1.7)
   for(const s of [-1,1]){
    for(let j=0;j<=n;j++){
     const a=z+(j/n-.5)*(depth-.78-rake*.68)-rake*.34
     rod([s*(width*.5-.083),y+.68,a],[s*(width*.5-.18),y+h,a-.21],.06,paint,0)
     if(ferry&&j<n)box(0xffe3a2,s*(width*.5-.09),y+h-.26,a+.66,.06,.077,1.3,3)
    }
    rod([s*width*.45,y+.61,z+depth*.5],[s*width*.42,y+h,z+depth*.5-rake-.16],.1,paint,0)
    box(s>0?0x49ff89:0xff3932,s*width*.51,y+h,z+depth*.29,.13,.115,.36,3)
   }
  }
  cabin(w,len,-.48,deck,2.11)
  if(!ferry){
   cabin(3.28,5.2,-1.16,deck+2.19,1.58)
   for(const side of [-1,1]){
    box(0xefdfc6,side*1.44,1.64,-6.1,.73,.54,2.05,0,.17)
    box(white,side*1.74,1.98,-6.1,.23,.62,2.16,0,.1)
    rod([side*1.37,1.35,-7.53],[side*1.37,3.43,-5.5],.077)
    for(let k=0;k<4;k++)box(0xd3b28d,side*(.42+k*.39),1.30,-8,.36,.04,1.1)
   }
   rod([0,1.34,-6.06],[0,1.94,-6.06],.078)
   box(0xb77946,0,1.99,-6.06,1.15,.1,1.28,0,.05)
   box(white,0,1.69,5,2.3,.45,2.5,0,.19)
   for(let j=0;j<4;j++)box(white,0,1+j*.18,-9+j*.38,3,.17,.48)
   for(const s of [-1,1])for(let j=-3;j<=3;j++){
    const z=j*1.61,{x,y}=station(z*2/length)
    oval(ink,s*x*.974,y*.77,z,.1,.13,.44,2)
   }
  }
  const top=ferry?3.4:5.22
  for(let i=-2;i<=2;i++){
   box(0xc1c6c3,0,top+.1,i*(ferry?3.3:.8)-1,1.27,.27,.69,0,.09)
  }
  rod([0,top,0],[0,top+1.87,-.46],.086)
  rod([-.98,top+1.14,-.25],[.98,top+1.14,-.25],.045)
  oval(0xf4ede1,0,top+1.84,-.46,.41,.24,.41)
  for(const s of [-1,1]){
   rod([s*.82,top+1.1,-.26],[s*.92,top+2.2,-.46],.02)
   for(const t of [-.78,-.44,.22]){
    const {x,y,z}=station(t)
    rod([s*x,y+.63,z],[s*(x+.11),y-.19,z],.023)
    oval(white,s*(x+.09),y-.37,z,.107,.38,.107)
   }
   put(new T.TorusGeometry(.29,.078,7,16).rotateY(Math.PI/2).translate(s*(w*.5+.05),deck+1.01,-len*.42),0xff4917)
  }
 }
 return parts.map((list,index)=>{
  if(!list.length)return null
  const geometry=mergeGeometries(list)
  for(const g of list)g.dispose()
  const material=index===3?new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}):
   new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:[skiff?.66:.32,.23,.11][index],
    metalness:[.05,.78,.42][index],envMapIntensity:index===2?1.65:1})
  return {geometry,material}
 }).filter(Boolean)
}

// A waterline contact patch stays level while the boat rolls. The outer
// fringe breaks up along the hull where small waves catch the light.
function contact(kind){
 const canvas=document.createElement('canvas')
 canvas.width=128;canvas.height=384
 const g=canvas.getContext('2d'),data=g.createImageData(128,384)
 const skiff=kind==='sampan'
 for(let j=0;j<384;j++)for(let i=0;i<128;i++){
  const t=j/192-1,x=i/64-1,k=(128*j+i)*4
  const shape=skiff?1-t*t*1.53:1-.57*Math.max(0,t*1.26)**3-.14*t*t
  const edge=Math.abs(x)-.44*shape+.024*Math.sin(j*.16+3*x)
  const fleck=.5+.28*Math.cos(j*.51+21*x)+.22*Math.cos(j*.21+7*x)
  const crest=edge>0&&edge<.091*fleck&&Math.abs(t)<.72
  data.data.set(crest?[186,222,221,97*fleck]:[4,23,34,172*Math.max(0,1-Math.max(edge,0)*2.23)**2*
    Math.min(1,(1-Math.abs(t))*3.22)],k)
 }
 g.putImageData(data,0,0)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const [w,l]=skiff?[3.4,11]:kind==='yacht'?[10,23]:[12.4,37]
 return {geometry:new T.PlaneGeometry(w,l).rotateX(-Math.PI/2),
   material:new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})}
}

// Shared, instanced boats. Heave, pitch and roll have different periods.
export function moorings(group,kind,sites){
 const skiff=kind==='sampan',o=new T.Object3D()
 const meshes=build(kind).map(({geometry,material})=>{
  const mesh=new T.InstancedMesh(geometry,material,sites.length)
  mesh.name=kind;mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.layers.enable(2)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh)
  return mesh
 })
 const patch=contact(kind)
 const shade=new T.InstancedMesh(patch.geometry,patch.material,sites.length)
 shade.frustumCulled=false
 shade.instanceMatrix.setUsage(T.DynamicDrawUsage)
 group.add(shade)
 return (time,camera)=>{
  let n=0
  for(const {x,y,z,yaw,scale} of sites){
   if((camera.position.x-x)**2+(camera.position.z-z)**2>(skiff?171:kind==='waterbus'?490:288)**2)continue
   const phase=time*(skiff?1.63:1.06)+x*.13+z*.21
   o.position.set(x,y+Math.sin(phase)*.046,z)
   o.rotation.set(.009*Math.sin(.8*phase),yaw+.009*Math.sin(phase*.6),.024*Math.sin(phase*1.28),'YXZ')
   o.scale.setScalar(scale)
   o.updateMatrix()
   for(const mesh of meshes)mesh.setMatrixAt(n,o.matrix)
   o.position.y=y+.023
   o.rotation.set(0,yaw,0)
   o.updateMatrix()
   shade.setMatrixAt(n,o.matrix)
   n++
  }
  shade.count=n;shade.visible=n>0
  if(n)shade.instanceMatrix.needsUpdate=true
  for(const mesh of meshes){
   mesh.count=n;mesh.visible=n>0
   if(n)mesh.instanceMatrix.needsUpdate=true
  }
 }
}
