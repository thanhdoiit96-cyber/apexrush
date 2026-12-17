import { CatmullRomCurve3, Vector3 } from 'three'

// Survey stations in metres (east, north, altitude). The spline closes from
// the last station back to the grid. Altitudes are relative to the start.
const surveys = [
  // Elevated ring around the east bank, with a dogleg across the docks.
  [18, .89, [
    [0,0,0],[0,208,2],[26,316,6],[120,375,10],[219,354,13],[310,373,14],
    [398,444,13],[554,451,12],[634,372,8],[647,250,3],[606,181,0],[512,146,-4],
    [395,128,-2],[355,49,-2],[423,-32,0],[529,-12,4],[659,-67,9],[728,-173,7],
    [688,-316,7],[548,-366,4],[393,-396,1],[292,-350,0],[239,-258,1],[108,-260,3],[5,-162,0]
  ]],
  // A long all-out run between mesas, out and back along opposite canyon walls.
  [19, .96, [
    [0,0,0],[0,335,3],[-36,487,11],[-12,596,18],[-58,694,22],[-158,780,22],[-142,897,30],
    [-32,935,37],[83,893,43],[161,818,40],[274,789,32],[310,737,26],[248,600,13],
    [268,471,6],[388,351,2],[520,295,-2],[565,196,-5],[580,45,-8],[515,-24,-10],[429,4,-9],[331,54,-8],
    [231,-12,-6],[233,-174,0],[166,-324,7],[73,-343,7],[8,-276,4],[0,-138,1]
  ]],
  // A glacier tongue separates two sweeping lake basins.
  [17, .76, [
    [0,0,0],[0,223,1],[-77,355,4],[-225,388,2],[-321,478,3],[-426,603,4],
    [-412,735,13],[-296,832,22],[-166,805,25],[-80,703,22],[83,553,15],[210,517,9],
    [325,553,7],[414,657,5],[532,676,4],[628,570,2],[657,411,2],[624,244,0],[511,130,0],[393,181,3],
    [300,164,5],[231,75,3],[289,-45,3],[276,-171,5],[162,-226,6],[48,-178,2]
  ]],
  // Compact street circuit. Long quays, then the market square and island hairpin.
  [13, .94, [
    [0,0,0],[0,172,0],[47,247,2],[130,287,5],[181,382,2],
    [262,420,0],[365,394,2],[409,311,2],[370,229,3],[273,173,4],[254,108,2],
    [352,50,0],[453,97,2],[546,81,3],[604,-9,1],[546,-99,0],[405,-128,0],
    [342,-234,2],[258,-292,4],[179,-254,3],[143,-165,1],[54,-133,0],[1,-83,0]
  ]],
  // Perimeter runway, semicircular launch apron and the service-road esses.
  [20, 1.02, [
    [0,0,0],[0,430,0],[22,537,1],[103,667,3],[229,730,5],[363,700,5],
    [471,550,5],[550,522,3],[675,555,3],[746,401,1],[674,312,0],[544,288,0],
    [407,383,5],[304,411,9],[222,336,7],[215,210,6],[286,85,3],[434,39,1],[538,-65,0],[547,-192,1],
    [488,-332,0],[352,-373,0],[207,-283,2],[84,-288,1],[0,-187,0]
  ]],
  // Broad boulevard with a curved seafront and two flyover spirals.
  [22, 1, [
    [0,0,0],[0,310,5],[58,459,8],[78,554,10],[239,653,8],[422,638,10],[557,729,6],
    [697,657,2],[799,515,2],[766,376,5],[635,327,10],[538,426,14],
    [382,487,18],[273,432,13],[234,339,9],[296,240,4],[464,176,1],[549,71,0],[703,35,3],[829,-62,5],
    [947,-202,6],[893,-323,11],[717,-304,10],[578,-179,9],[469,-87,11],[337,-72,10],
    [242,-186,4],[133,-288,0],[32,-252,0],[0,-150,0]
  ]],
  // Coastal shelf, vineyard switchback and summit ridge.
  [16, .99, [
    [0,0,0],[0,193,4],[77,317,13],[87,449,19],[157,579,16],
    [86,698,23],[105,806,30],[198,878,38],[321,812,47],[352,690,53],
    [281,529,55],[336,405,47],[438,397,36],[531,445,29],[607,323,25],
    [603,219,19],[522,123,23],[396,151,29],[281,139,28],[206,39,22],
    [269,-147,13],[241,-264,9],[132,-338,5],[41,-320,2],[0,-212,0]
  ]],
  // Series of climbing hairpins then a long, fast descent over the valley.
  [15, .91, [
    [0,0,0],[0,233,15],[98,342,26],[223,350,36],[368,383,44],[414,461,49],
    [343,526,52],[197,501,61],[57,520,72],[-72,619,79],[-49,730,83],
    [141,822,96],[288,768,109],[395,694,112],[526,734,115],[642,661,107],
    [568,475,90],[598,316,74],[723,207,61],[708,58,49],
    [596,30,39],[444,143,37],[312,119,32],[268,24,30],[332,-108,23],
    [245,-273,11],[100,-279,5],[0,-158,0]
  ]]
]

export const wrap = (s, length) => ((s % length) + length) % length
const clamp = (n, a, b) => Math.max(a, Math.min(b,n))

export function createTrack(id = 0) {
  if (!Number.isInteger(id) || !surveys[id]) throw new RangeError('Invalid circuit index')
  const [width, grip, stations] = surveys[id]
  const curve = new CatmullRomCurve3(stations.map(([x,n,y]) => new Vector3(x,y,-n)), true)
  curve.arcLengthDivisions = stations.length * 128
  const length = curve.getLength()
  const count = Math.ceil(length)
  const spacing = length / count
  const points = Array.from({length:count}, (_,i) => curve.getPointAt(i/count))
  const at = i => points[wrap(i,count)]
  const tangents = points.map((_,i) => at(i+2).clone().sub(at(i-2)).normalize())
  const bends = tangents.map((_,i) => {
    const a = tangents[wrap(i-7,count)], b = tangents[wrap(i+7,count)]
    return Math.atan2(a.x*b.z-a.z*b.x,a.x*b.x+a.z*b.z)/(14*spacing)
  })
function grade(d){
    const f=wrap(d,length)/spacing,i=Math.floor(f)%count,j=(i+1)%count
    return tangents[i].y+(tangents[j].y-tangents[i].y)*(f-Math.floor(f))
  }
  const curvature = d => {
    const f = wrap(d,length) / spacing, i = Math.floor(f) % count
    return bends[i] + (bends[(i+1)%count]-bends[i]) * (f-Math.floor(f))
  }
  function sample(d,lateral = 0) {
    const f = wrap(d,length)/spacing, i = Math.floor(f)%count, j = (i+1)%count
    const t = f-Math.floor(f)
    const forward = tangents[i].clone().lerp(tangents[j],t).normalize()
    const right = new Vector3(-forward.z,0,forward.x).normalize()
    const pos = points[i].clone().lerp(points[j],t).addScaledVector(right,lateral)
    return {pos,forward,right}
  }
  // Two inside lines trade width for distance. The middle route is a longer
  // winding express lane that rewards a controlled entry with nitro.
  const forks=[]
  const sectorRanges=[[.065,.335],[.352,.654],[.688,.965]]
  const smooth=x=>x*x*(3-2*x)
  for(let k=0;k<sectorRanges.length;k++){
    const [a,b]=sectorRanges[k],charge=k===1
    let best=-Infinity,chosen
    for(let start=Math.round(length*a);start<length*b-180;start+=10){
      for(const span of charge?[330,370,410]:[210,250,290]){
        const end=start+span
        if(end>length*b)continue
        const reach=width*.5+(charge?17:k===2?12.75:11.5)
        const approach=charge?120:k===2?105:92
        const shape=d=>{
          const s=clamp(d-start,0,span)
          const t=clamp((s-approach)/(span-approach*2),0,1)
          const weave=charge?Math.min(5.7,(span-approach*2)*.037)*Math.sin(t*Math.PI*2)*Math.sin(t*Math.PI)**2:0
          return reach*smooth(clamp(Math.min(s,span-s)/approach,0,1))+weave
        }
        let sign=0
        for(let d=start;d<end;d+=12)sign+=curvature(d)*shape(d)
        const side=(Math.sign(sign)||1)*(charge?-1:1)
        const offset=d=>side*shape(d)
        let saving=0,penalty=0
        for(let d=start;d<end;d+=5){
          const c=curvature(d+2.5),x=offset(d+2.5)
          const forward=1-c*x
          if(forward-Math.abs(c)*4<.51 || Math.abs(x*c)>.55){saving=NaN;break}
          saving+=5-Math.hypot(5*forward,offset(d+5)-offset(d))
          penalty+=Math.abs(c)*3
        }
        if(!Number.isFinite(saving))continue
        const score=charge?-Math.abs(saving+19)-penalty*.3+span*.018:saving-penalty
        if(score<=best)continue
        let lo=start,hi=start+approach
        for(let i=0;i<16;i++){
          const mid=(lo+hi)*.5
          if(shape(mid)<width/2-.6)lo=mid
          else hi=mid
        }
        best=score
        chosen={start,end,side,width:charge?8.2:7.2,offset,saving,
          entry:hi,exit:end-(hi-start),type:charge?'charge':'cut'}
      }
    }
    if(!chosen)throw new Error('No safe alternate route on circuit '+id)
    forks.push(chosen)
  }
  const ramps = []
  for (const sector of [0,1]) {
    let score = Infinity, start
    const target = [.24,.69][sector]*length
    for(let d = length*sector/2 + 145; d < length*(sector+1)/2-125; d+=5) {
      if(forks.some(f => d+148>f.start && d-40<f.end)) continue
      let cost = Math.abs(d-target)*.000003
      for (let s=d-15; s<d+115; s+=5) cost += Math.abs(curvature(s)) / 26
      if(cost<score) {score=cost; start=d}
    }
    if (start == null) throw new Error('No safe ramp site on circuit '+id)
    const side = (id%2 ? -1 : 1)*(sector ? -1 : 1)
    ramps.push({start,end:start+18,offset:side*width*.225,width:width*.39,
      height:sector?2.45:2.05,roll:sector?side:0})
  }
  const checkpoints = [0]
  for (let d=145; d<length-70; d+=145) {
    if (forks.some(f=>d>=f.start-12&&d<=f.end+8)) continue
    if (ramps.some(r=>d>=r.start-14&&d<=r.end+135)) continue
    checkpoints.push(d)
  }
  return {id,length,width,grip,sample,curvature,grade,forks,ramps,checkpoints}
}
