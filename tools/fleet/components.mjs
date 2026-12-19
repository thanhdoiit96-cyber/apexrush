import * as T from 'three'

// Join only for classification. Source seams, normals and UVs stay intact.
export function components(g){
 const p=g.attributes.position,idx=g.index.array,owner=new Map()
 const parents=Int32Array.from({length:p.count},(_,i)=>i)
 function root(i){
  while(i!==parents[i]){parents[i]=parents[parents[i]];i=parents[i]}
  return i
 }
 for(let i=0;i<p.count;i++){
  const key=[p.getX(i),p.getY(i),p.getZ(i)].map(n=>Math.round(n*1e5)).join()
  if(owner.has(key))parents[i]=owner.get(key)
  else owner.set(key,i)
 }
 for(let j=0;j<idx.length;j+=3){
  const a=root(idx[j])
  parents[root(idx[j+1])]=a
  parents[root(idx[j+2])]=a
 }
 const groups=new Map(),v=new T.Vector3()
 for(let j=0;j<idx.length;j+=3){
  const a=root(idx[j])
  if(!groups.has(a))groups.set(a,{box:new T.Box3,indices:[]})
  const group=groups.get(a)
  for(let t=j;t<j+3;t++){
   group.indices.push(idx[t])
   group.box.expandByPoint(v.fromBufferAttribute(p,idx[t]))
  }
 }
 return groups.values()
}
