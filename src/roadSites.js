// All clients and the simulator use the same tunnel and obstacle stations.
export function roadSites({id,width,length,curvature,underpass,forks,ramps,fords}){
 const tunnels=underpass?[[underpass.start,underpass.end]]:[]
 const marks=({2:[[.435,.47]],6:[[.515,.555]],7:[[.695,.74]]})[id]||[]
 for(const [a,b] of marks){
  const span=Math.min(320,(b-a)*length)
  let start=a*length
  for(let tries=0;tries<length;tries+=17,start=(start+17)%(length-span)){
   if(start<90||tunnels.some(([x,y])=>start<y+60&&start+span>x-60))continue
   if([...forks,...ramps,...fords].some(f=>f.start<start+span+25&&f.end>start-130))continue
   tunnels.push([start,start+span]);break
  }
 }
 const blocked=[
  ...forks.map(f=>[f.start-42,f.end+28]),
  ...ramps.map(r=>[r.start-48,r.end+138]),
  ...fords.map(f=>[f.start-24,f.end+22]),
  ...tunnels.map(([a,b])=>[a-65,b+60])
 ]
 const precipitation=id===0||id===7?'rain':id===2?'snow':null
 const props=[],rails=[],puddles=[]
 let next=0
 for(let d=[492,270,315,240,310,300,405,325,325,307,413][id];d<length-130;d+=9){
  if(d<next||blocked.some(([a,b])=>d+65>a&&d-23<b))continue
  const side=(props.length/2+id)%2?1:-1
  const outside=-(Math.sign(curvature(d+24))||side)
  const edge=width/2
  const rail={start:d,end:d+36,side:outside}
  rails.push(rail)
  props.push({kind:'sign',d:d-12,offset:side*(edge-1.6),mass:18,half:.56,height:1.56},
    {kind:'barrier',d:d+13,offset:side*(edge-2.9),mass:95,half:1.24,height:1.03})
  if(precipitation==='rain')puddles.push({d:d+48,x:-side*width*.19,rx:Math.min(2.6,width*.14),rz:4.6+rails.length%4})
  next=d+248
 }
 // Keep the take-off clear, but allow a sideways jump to clear the rail.
 for(const ramp of ramps){
  const start=ramp.end
  rails.push({start,end:start+36,side:Math.sign(ramp.offset),landing:true})
 }
 const railAt=(d,side)=>rails.find(r=>d>=r.start&&d<r.end&&(!side||r.side===side))
 return {precipitation,tunnels,props,rails,puddles,railAt}
}
