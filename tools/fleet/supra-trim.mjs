import * as T from 'three'

// Rtag63's material slots in the pinned GR Supra FBX conversion.
// Keep the stitched cabin on the player's car. Closed glass on distant
// opponents lets us skip these parts completely on the low-detail mesh.
const finishes=[
 'Satin','Black','Suede','Lining','Void','Black','Satin','Aluminium','Satin','Aluminium',
 'Lining','Satin','Titanium','Aluminium','Black','Black','Graphite','Black','Aluminium','Black',
 'Suede','Oxblood','Black','Lining','Suede','Oxblood','Lining','Titanium','Oxblood','Satin',
 'Carbon','Glass','Red','TailLens','Lens','Reflector','Black','Red','Aluminium','Lens',
 'Satin','Paint','Suede','Black','Black','Reflector','Titanium','Satin','Reflector','Lining',
 'Black','Titanium','Black','Void','Red','Carbon','Satin','Caliper','Caliper','Rotor',
 'Rim','Black','Rubber','Oxblood','Suede','Aluminium','White','Black','Titanium'
]
export function supraMaterial(id,name){
 if(id===31&&!/^Glass$|^Ext_Glass_Door/.test(name))return ['Lens','Body']
 if(id>=57&&id<=62)return [finishes[id],id<59?'Brake':'Wheel']
 const cabin=id<5||id>=6&&id<=9||id===11||id===12||id>=14&&id<=29||
  [40,42,44,45,56,63,64,65,68].includes(id)
 return [finishes[id],cabin?'Cockpit':'Body']
}

// The front tyres have different diameters in the source. Fit both to the
// same axis, centred on the brake rotors, before measuring the wheelbase.
export function supraTrim(groups,add){
 for(const side of ['L','R']){
  const g=groups.get('Wheel0'+side+' Rubber')[0]
  const b=new T.Box3().setFromBufferAttribute(g.attributes.position)
  const c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3())
  g.translate(-c.x,-c.y,-c.z).scale(.227/s.x,.681/s.y,.681/s.z).translate(c.x,.3405,c.z)
 }
 const paint=surface(groups.get('Body Paint'),p=>p.y>.82&&p.z>.8)
 const lens=surface(groups.get('Body TailLens'),p=>p.y>.64&&p.z>1.7)
 add('Wing','Carbon',deckLip(paint))
 for(const side of [-1,1]){
  const inward=new T.Vector3(-side,0,0)
  // Two optional satin bars rake forward across the curved C-pillar.
  for(const [start,width] of [[1.122,.048],[1.197,.027]]){
   const stripe=new T.PlaneGeometry(1,1,5,22),p=stripe.attributes.position
   for(let j=0;j<p.count;j++){
    const t=p.getY(j)+.5
    const y=.962+.161*t,z=start+.155*(1-t)+width*p.getX(j)
    const x=paint(new T.Vector3(side*1.1,y,z),inward).x
    p.setXYZ(j,x+.0018*side,y,z)
   }
   stripe.computeVertexNormals()
   add('Body','StripeSupra',stripe)
  }
  // Seat a separate light guide on the wraparound cover. The original
  // emitters otherwise disappear behind the inner reflector at night.
  const path=new T.CatmullRomCurve3([
   [.316,.792],[.355,.802],[.534,.804],[.668,.796],[.711,.78],
   [.744,.738],[.726,.724],[.623,.745],[.491,.763],[.352,.775]
  ].map(([x,y])=>new T.Vector3(x*side,y,0)),true)
  const dir=new T.Vector3(0,0,-1)
  const points=Array.from({length:100},(_,i)=>{
   const p=path.getPoint(i/100)
   p.z=2.4
   const q=lens(p,dir)
   q.z+=.002
   return q
  })
  add('Body','Red',new T.TubeGeometry(new T.CatmullRomCurve3(points,true),96,.005,6,true))
 }
}

// Raycast against only the relevant faces. This runs once at import time.
function surface(geometries,keep){
 const material=new T.MeshBasicMaterial({side:T.DoubleSide})
 const meshes=geometries.map(g=>{
  const indices=[],p=g.attributes.position,idx=g.index.array,v=new T.Vector3()
  for(let j=0;j<idx.length;j+=3){
   if(keep(v.fromBufferAttribute(p,idx[j])))indices.push(idx[j],idx[j+1],idx[j+2])
  }
  return new T.Mesh(new T.BufferGeometry().setAttribute('position',p).setIndex(indices),material)
 })
 const ray=new T.Raycaster()
 return (origin,dir)=>{
  ray.set(origin,dir)
  const hit=ray.intersectObjects(meshes)[0]
  if(!hit)throw Error('Supra trim misses surface near '+origin.toArray())
  return hit.point
 }
}

function deckLip(paint){
 const dir=new T.Vector3(0,-1,0),vertices=[],indices=[]
 // Closed section with a shallow leading edge and a turned-up trailing lip.
 const profile=[[-.071,-.012],[-.068,.004],[-.036,.009],[-.01,.022],[.017,.055],[.025,.057],[.03,.052],[.018,.028],[0,-.011]]
 const n=profile.length
 for(let i=0;i<=88;i++){
  const u=i/44-1,x=.487*u,z=2.1-.8*x*x
  const y=paint(new T.Vector3(x,1.4,z),dir).y
  const scale=1-.98*u**8
  for(let j=0;j<n;j++){
   const [depth,h]=profile[j]
   vertices.push(x,y+h*scale-.005*u**8,z+depth*scale)
   if(i){
    const a=i*n+j,b=i*n+(j+1)%n
    indices.push(a-n,b-n,b,a-n,b,a)
   }
  }
 }
 const g=new T.BufferGeometry().setIndex(indices)
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.computeVertexNormals()
 return g
}
