import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Helmet centre in sprung-chassis space (metres). Low roofs use a
// reclined seat with the hips farther forward, not a scaled-down head.
const seats={
 senna:[-.34,.96,-.06],zproto:[-.36,1.12,.31],challenger:[-.39,1.14,.19],
 supra:[-.34,1.04,.36],valkyrie:[-.26,.83,-.23],gemera:[-.36,.99,-.17],
 roadster:[-.33,.94,-.1],sto:[-.34,.966,-.02],sian:[-.34,.89,-.23],
 p1gtr:[-.314,.904,-.11],c8:[-.35,.98,-.12],gtr20:[-.37,1.15,.13],
 luxa:[-.37,1.214,.19],vf3:[-.315,1.266,.03],gt3:[-.345,1.038,.186],
 revuelto:[-.32,.86,-.21],endurance:[0,.853,-.532],hypercar:[-.32,1,-.17],
 rally:[-.39,1.45,-.05],wedge:[-.34,1.008,.23],streamliner:[0,1,-.23],
 m4g82:[-.37,1.146,.21]
}
const vec=(...v)=>new T.Vector3(...v)
const axis=vec(0,1,0)
const shell=0xf1f6fa,dark=0x151d2a,trim=0x384453,mint=0x29efc6
// Bake the many small panels of each rigid piece into one vertex-colour mesh.
function parts(){
 const geometries=[]
 function add(g,color,x,y,z){
  const rgb=new T.Color(color),p=g.getAttribute('position')
  const colors=new T.BufferAttribute(new Float32Array(p.count*3),3)
  for(let i=0;i<p.count;i++)colors.setXYZ(i,rgb.r,rgb.g,rgb.b)
  g.setAttribute('color',colors)
  geometries.push(g.translate(x,y,z))
 }
 function oval(color,x,y,z,w,h,d,tilt=0){
  add(new T.SphereGeometry(1,16,10).scale(w,h,d).rotateX(tilt),color,x,y,z)
 }
 function bar(color,a,b,r,top=r){
  const delta=b.clone().sub(a),mid=a.clone().lerp(b,.5)
  const g=new T.CylinderGeometry(top,r,delta.length(),12)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis,delta.normalize()))
  add(g,color,mid.x,mid.y,mid.z)
 }
 function mesh(parent,name,material){
  const node=new T.Mesh(mergeGeometries(geometries),material)
  node.name=name
  node.receiveShadow=true
  parent.add(node)
  return node
 }
 return {add,oval,bar,mesh}
}
function helmet(parent){
 const h=parts()
 h.oval(shell,0,0,0,.137,.151,.157)
 h.oval(dark,0,-.096,-.019,.124,.045,.145)
 h.oval(shell,0,-.071,-.058,.126,.059,.134)
 h.add(new T.BoxGeometry(.079,.028,.013).rotateX(-.1),dark,0,-.069,-.189)
 for(let i=-2;i<=2;i++)h.add(new T.BoxGeometry(.004,.025,.003),trim,i*.014,-.069,-.196)
 for(const [y,r,color] of [[-.105,.007,dark],[-.098,.004,mint]]){
  const points=[]
  for(let i=-10;i<=10;i++)points.push(vec(.116*Math.sin(i*.146),y+.016*Math.abs(i/10),-.054-.122*Math.cos(i*.146)))
  h.add(new T.TubeGeometry(new T.CatmullRomCurve3(points),28,r,6),color,0,0,0)
 }
 for(const side of [-1,1]){
  h.oval(dark,side*.134,.01,-.003,.009,.035,.035)
  h.oval(mint,side*.142,.01,-.003,.004,.018,.018)
  h.oval(trim,side*.146,.01,-.003,.003,.009,.009)
  for(let i=0;i<3;i++)h.add(new T.BoxGeometry(.033,.005,.006).rotateY(side*-.63).rotateZ(side*.26),dark,side*.078,-.052-i*.01,-.161)
 }
 // Two longitudinal racing stripes following the compound shell curvature.
 for(const [offset,radius,color] of [[0,.024,dark],[-.031,.004,mint],[.031,.004,mint]]){
  const arc=[]
  for(let i=0;i<=28;i++){
   const a=.4+i*.124
   arc.push(vec(offset,.151*Math.sin(a),-.157*Math.cos(a)))
  }
  const scale=offset ? .967 : .91
  h.add(new T.TubeGeometry(new T.CatmullRomCurve3(arc),32,radius,8).scale(1,scale,scale),color,0,0,0)
 }
 const head=h.mesh(parent,'Race helmet',new T.MeshStandardMaterial({vertexColors:true,roughness:.25,metalness:.24}))
 // A curved, mirrored visor over a black rubber seal.
 for(const [glass,height] of [[false,.66],[true,.53]]){
  const visor=new T.Mesh(new T.SphereGeometry(1,36,10,Math.PI+.14,Math.PI-.28,1.445-height/2,height),
   new T.MeshStandardMaterial({color:glass?0x146780:0x04070c,metalness:glass?.79:.12,roughness:glass?.12:.44}))
  visor.scale.set(.14,.164,.177).multiplyScalar(glass?1.012:1)
  head.add(visor)
 }
 return head
}

// Wedge 80 uses two solid quads under its windscreen. Open just these
// triangles on the racing copy and extend the glass to the A-pillars.
export function openWindscreen(body){
 for(const mesh of body.children){
  const g=mesh.geometry
  if(!g?.index)continue
  const p=g.attributes.position,ix=g.index.array
  if(mesh.name==='Tinted canopy'){
   for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),side=Math.sign(x)
    if(z<-1)p.setXYZ(i,side*.804,.846,-1.096)
    if(Math.abs(z+.08)<.002&&p.getY(i)>1.18)p.setXYZ(i,side*.525,1.204,-.026)
   }
   g.computeVertexNormals()
  }else if(mesh.name==='Coachwork'||mesh.name==='Duct lining'){
   const keep=[]
   for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2]
    if(Math.max(p.getZ(a),p.getZ(b),p.getZ(c))<0&&
       Math.min(p.getZ(a),p.getZ(b),p.getZ(c))<-.98&&
       Math.max(p.getY(a),p.getY(b),p.getY(c))>1.18&&
       Math.min(p.getX(a),p.getX(b),p.getX(c))<0&&Math.max(p.getX(a),p.getX(b),p.getX(c))>0)continue
    keep.push(a,b,c)
   }
   g.setIndex(keep)
  }
 }
}

export function raceDriver(root,spec){
 const cabin=root.getObjectByName('Passenger cell')
 const parent=cabin||root.getObjectByName('Sprung chassis')
 const pilot=new T.Group()
 pilot.name='Race driver'
 parent.add(pilot)
 pilot.position.fromArray(cabin?[-.405,1.293,.019]:seats[spec.key])
 const glass=root.getObjectByName('Tinted canopy')?.material
 const empty=glass&&glass.opacity>.9
 if(glass)glass.opacity=Math.min(.4,glass.opacity)
 const head=helmet(pilot)
 const textile=new T.MeshStandardMaterial({vertexColors:true,roughness:.74})
 const suit=parts(),hipY=-Math.min(.63,pilot.position.y-.32)
 const hipZ=-.08-Math.max(0,1.17-pilot.position.y)*.55
 const shoulder=vec(0,-.232,.027),hip=vec(0,hipY,hipZ)
 const lean=Math.atan2(shoulder.z-hip.z,shoulder.y-hip.y)
 const mid=shoulder.clone().lerp(hip,.5)
 suit.oval(dark,0,mid.y,mid.z,.208,shoulder.distanceTo(hip)*.74,.133,lean)
 suit.oval(dark,0,hip.y,hip.z,.18,.107,.128)
 suit.bar(trim,shoulder,vec(0,-.077,.011),.099,.079)
 suit.oval(trim,0,-.238,.012,.222,.087,.108)
 for(const side of [-1,1]){
  const knee=vec(side*.127,hip.y+.067,hip.z-.34)
  suit.bar(dark,hip.clone().setX(side*.093),knee,.097,.072)
  suit.oval(trim,knee.x,knee.y,knee.z,.071,.073,.075)
  const foot=vec(side*.123,.19-pilot.position.y,hip.z-.585)
  suit.bar(dark,knee,foot,.067,.045)
  suit.oval(dark,foot.x,foot.y+.035,foot.z,.059,.048,.118,.66)
  const belt=vec(side*.103,-.169,-.049),clip=vec(side*.091,-.296,mid.z-.123)
  suit.bar(mint,belt,clip,.022)
  suit.bar(mint,clip,vec(side*.052,hipY+.04,hipZ-.12),.022)
  suit.add(new T.BoxGeometry(.055,.05,.018),trim,clip.x,clip.y,clip.z-.018)
  suit.add(new T.BoxGeometry(.044,.021,.019),dark,clip.x,clip.y,clip.z-.02)
  suit.oval(shell,side*.181,-.226,.023,.069,.075,.081)
 }
 if(empty){
  // Add a seat, bulkhead and instrument binnacle behind formerly opaque glazing.
  suit.oval(dark,0,-.115,.182,.175,.196,.053)
  suit.oval(dark,0,mid.y,mid.z+.145,.244,.32,.075,lean)
  suit.oval(dark,-pilot.position.x,hipY+.09,.36,spec.width*.36,.09,.55)
  // The two shallow canopies have a solid deck immediately below the windows.
  // Finish that deck with a dark instrument hood and padded seat surround.
  if(spec.key==='endurance'){
   suit.oval(dark,0,-.139,-.272,.335,.049,.458)
   suit.oval(trim,0,-.128,-.43,.182,.084,.136)
   for(const side of [-1,1])suit.oval(dark,.188*side,-.092,.045,.054,.105,.174)
  }else if(spec.key==='wedge'){
   suit.oval(dark,.34,-.171,-.342,.78,.044,.81)
   suit.oval(trim,.34,-.17,-.94,.739,.065,.232)
   suit.oval(dark,0,-.135,-.825,.263,.093,.146)
   suit.oval(dark,.68,-.126,.15,.176,.209,.07)
  }else suit.oval(trim,-pilot.position.x,-.369,-.648,spec.width*.34,.09,.177)
 }
 const torso=suit.mesh(pilot,'Suit and harness',textile)
 const rim=root.getObjectByName('Steering wheel')
 const centre=rim?rim.position.clone().sub(pilot.position):vec(0,spec.key==='wedge'?-.204:-.315,-.48)
 const radius=rim ? .173 : .158
 const wheel=new T.Group()
 wheel.name='Driver grip'
 wheel.position.copy(centre)
 wheel.rotation.x=rim?.rotation.x??-.28
 pilot.add(wheel)
 const gloves=parts()
 if(empty){
  gloves.add(new T.TorusGeometry(radius,.016,8,36),dark,0,0,0)
  gloves.bar(dark,vec(-radius,0,0),vec(radius,0,0),.023)
  gloves.bar(dark,vec(0,0,0),vec(0,-radius,0),.022)
  gloves.oval(trim,0,0,0,.071,.056,.035)
 }
 const arms=[]
 for(const side of [-1,1]){
  const x=side*radius
  gloves.oval(dark,x,.012,.007,.043,.059,.04)
  gloves.oval(trim,x,.012,.038,.036,.053,.021)
  gloves.oval(mint,x,.019,.057,.026,.008,.004)
  gloves.oval(shell,x,.032,.057,.021,.003,.003)
  for(let i=-1;i<=1;i++)gloves.oval(dark,x+.012*i,.002,.057,.003,.007,.002)
  gloves.oval(dark,x-side*.029,.03,-.008,.018,.037,.02,-.32)
  for(let i=0;i<4;i++)gloves.oval(dark,x-side*.011,i*.019-.018,-.023,.032,.011,.017)
  function sleeve(fore){
   const batch=parts()
   batch.bar(dark,vec(0,0,0),vec(0,1,0),fore?.058:.072,fore?.041:.059)
   batch.bar(fore?mint:shell,vec(0,.72,0),vec(0,.8,0),fore?.049:.065)
   if(fore){
    batch.oval(trim,0,0,0,.059,.18,.059)
    batch.bar(trim,vec(0,.8,0),vec(0,.94,0),.048,.045)
    batch.bar(shell,vec(0,.655,0),vec(0,.68,0),.0495)
   }
   return batch.mesh(pilot,fore?'Gauntlet':'Sleeve',textile)
  }
  arms.push({side,upper:sleeve(false),lower:sleeve(true),start:vec(side*.194,-.231,.019),hand:vec(x,.008,.034)})
 }
 gloves.mesh(wheel,'Driving gloves',textile)
 const delta=vec(),wrist=vec(),elbow=vec(),bend=vec()
 function align(mesh,a,b){
  mesh.position.copy(a)
  mesh.scale.y=delta.subVectors(b,a).length()
  mesh.quaternion.setFromUnitVectors(axis,delta.normalize())
 }
 function animate(state,inside=false){
  head.visible=torso.visible=!inside
  head.rotation.set((state.brakePressure||0)*.084-(state.landing||0)*.09,-(state.steer||0)*.28,T.MathUtils.clamp((state.loadX||0)*.042,-.13,.13))
  // Keep hands at nine and three, regripping for full lock.
  wheel.rotation.z=T.MathUtils.clamp(rim?.rotation.z??-(state.tireAngle||0)*7.5,-1.15,1.15)
  for(const arm of arms){
   wrist.copy(arm.hand).applyQuaternion(wheel.quaternion).add(centre)
   delta.subVectors(wrist,arm.start)
   const reach=delta.length()
   delta.normalize()
   bend.set(arm.side*.45,-1,.28)
   bend.addScaledVector(delta,-bend.dot(delta)).normalize()
   elbow.lerpVectors(arm.start,wrist,.5).addScaledVector(bend,Math.sqrt(Math.max(.001,.305**2-reach**2*.25)))
   align(arm.upper,arm.start,elbow)
   align(arm.lower,elbow,wrist)
  }
 }
 animate({})
 return animate
}
