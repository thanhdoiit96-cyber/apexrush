import {Vector3,Box3,MathUtils} from 'three'

// Pick a point on the outer light cluster rather than the bumper extremity.
// Some meshes also include a low reflector, light bar or high stop lamp.
export function rearCluster(body,red,length,width){
 const bounds=new Box3(),p=new Vector3(),anchor=new Vector3()
 const lenses=[],fallback=new Box3()
 body.traverse(mesh=>{
  if(mesh.material!==red)return
  mesh.updateMatrix()
  const matrix=mesh.matrix.clone()
  for(let parent=mesh.parent;parent!==body;parent=parent.parent){
   parent.updateMatrix()
   matrix.premultiply(parent.matrix)
  }
  lenses.push({a:mesh.geometry.attributes.position,matrix})
 })
 // Two linear passes avoid retaining a vector per vertex on dense models.
 function visit(fn){
  for(const {a,matrix} of lenses)for(let i=0;i<a.count;i++){
   p.fromBufferAttribute(a,i).applyMatrix4(matrix)
   p.x=Math.abs(p.x)
   if(p.z>=length*.34&&p.y>=.46)fn(p)
  }
 }
 visit(v=>{
  fallback.expandByPoint(v)
  if(v.x>width*.205)bounds.expandByPoint(v)
 })
 if(bounds.isEmpty())bounds.copy(fallback)
 if(bounds.isEmpty())return anchor.set(width*.32,.72,length*.48)
 const target=bounds.getCenter(new Vector3())
 target.z=bounds.max.z
 let best=Infinity
 visit(v=>{
  const cost=(v.x-target.x)**2+1.6*(v.y-target.y)**2+.28*(v.z-target.z)**2
  if(cost<best){best=cost;anchor.copy(v)}
 })
 return anchor
}

export function rearPower(state,night,tunnel=0,power={}){
 const dark=night?1:MathUtils.clamp(tunnel,0,1)
 const pedal=MathUtils.clamp(state.brakePressure??0,0,1)
 const stop=state.brake?Math.max(.68,pedal):pedal
 const live=state.wreck?0:1
 power.emission=live*(1.35+dark*1.45+stop*(4.5+dark*2.8))
 power.spill=live*(.065+dark*1.15+stop*(.37+dark*3.6))
 power.glow=live*(.055+dark*.32+stop*(.24+dark*.36))
 return power
}

export function rearLights(body,red,length,width){
 const anchor=rearCluster(body,red,length,width)
 const lamps=[-1,1].map(side=>({side,position:new Vector3(),local:anchor.clone().multiply(new Vector3(side,1,1))}))
 const backward=new Vector3(),power={}
 return {lamps,backward,power,update(state,night,tunnel){
  rearPower(state,night,tunnel,power)
  red.emissiveIntensity=power.emission
  body.updateWorldMatrix(true,false)
  backward.set(0,0,1).transformDirection(body.matrixWorld)
  for(const lamp of lamps)lamp.position.copy(lamp.local).applyMatrix4(body.matrixWorld)
 }}
}
