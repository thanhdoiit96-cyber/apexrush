// 992 GT3 by Ddiaz Design. The original separates the optics by atlas
// instead of by function, and stores all wheel components as small islands.
export function gt3Material(id){
 const finish=['Black','Black','Black','Badge','Lining','Carbon','GTTrim','Void',
  'Void','Void','Void','Suede','GTOptics','Paint','Glass','TailLens','GTPlate',
  'GTCabin','Rim','Caliper'][id]
 return [finish,id===19?'Brake':id===17?'Cockpit':'Body']
}
export function splitGT3(name,g,add,id){
 if(name.startsWith('Kit0_WindowInside'))return true
 if(![12,14,15,18].includes(id))return false
 const {position:p,uv}=g.attributes,idx=g.index.array,parts={}
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i],b=idx[i+1],c=idx[i+2]
  const x=(p.getX(a)+p.getX(b)+p.getX(c))/3
  const y=(p.getY(a)+p.getY(b)+p.getY(c))/3
  const z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3
  const v=(uv.getY(a)+uv.getY(b)+uv.getY(c))/3
  let part='Body',finish
  if(id===18){
   const rear=z>0
   const radius=Math.hypot(y-(rear?.371:.35),z-(rear?1.213:-1.241))
   part='Wheel'+Number(rear)+(x<0?'L':'R')
   finish=radius>(rear?.281:.268)?'Rubber':radius<.211&&Math.abs(x)<(rear?.866:.878)?'Rotor':'Rim'
  }else if(id===14){
   finish=y>.828&&z<1.68?'Glass':'Lens'
  }else if(id===15){
   finish=y>.745&&y<.81?'Red':'TailLens'
  }else{
   const drl=z<-1.93&&v>.27&&v<.39
   const projector=z<-1.62&&y>.59&&v>.46&&v<.62
   finish=drl||projector?'White':z>1.73&&y>.705&&y<.758&&v<.092?'Red':'GTOptics'
  }
  ;(parts[part+' '+finish]??=[]).push(a,b,c)
 }
 for(const [key,indices] of Object.entries(parts)){
  const [part,finish]=key.split(' ')
  add(part,finish,g.clone().setIndex(indices))
 }
 return true
}
