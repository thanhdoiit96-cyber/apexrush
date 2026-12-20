// Survey traced in the 1329 × 798 reference image, east to the right.
// The two inside streets get separate carriageways and turning bulbs so
// the entire marked network is drivable as one non-intersecting circuit.
const scale=2.12
export const east=px=>(px-495)*scale
export const south=py=>(py-427)*scale
const route=[
  [495,427],[495,381],[485,331],[464,287],[428,256],[370,233],
  [309,205],[271,182],[255,157],[259,125],[281,101],[322,92],
  [390,89],[462,88],[529,92],[559,94],[578,104],[588,125],
  [590,176],[588,256],[585,325],[590,351],[602,360],[617,356],
  [626,340],[628,301],[630,215],[631,145],[636,113],[657,94],
  [703,86],[791,89],[864,90],[895,85],[916,91],[925,114,1],
  [926,166,3],[921,218,3],[922,286,3],[918,321,3],[904,342,3],
  [878,352,2],[844,351,1],[774,336],[718,329],[685,338],
  [664,366],[649,389],[621,404],[605,424],[601,456],[608,509,1],
  [608,558,3],[599,588,5],[574,608,7],[546,615,8],[519,604,8],
  [501,582,7],[485,533,4],[472,506,3],[444,496,3],[419,486,4],
  [403,459,6],[395,412,10],[388,374,15],[370,351,19],[318,328,24],
  [269,303,29],[220,269,32],[179,224,36],[144,203,35],[128,178,34],
  [129,136,31],[141,94,28],[156,67,26],[175,58,24],[198,66,22],
  [228,82,19],[236,103,16],[229,147,12],[234,174,10],[252,195,8],
  [299,222,5],[356,249,3],[414,273,1],[452,313],[465,365],
  [463,415],[466,443],[478,452],[491,446]
]
export const quyHoa=route.map(([x,y,h=0])=>[east(x),-south(y),h])

// Find a roadside anchor using the same pixel coordinates as the survey.
export function stationAt(track,px,py){
  const x=east(px),z=south(py)
  let best=Infinity,station=0
  for(let d=0;d<track.length;d+=3){
    const p=track.sample(d).pos
    const dist=(p.x-x)**2+(p.z-z)**2
    if(dist<best){best=dist;station=d}
  }
  return station
}

// Unobstructed approach to TMA, FPT, ExploraScience and the data centre.
export const campusFront=(d,s)=>s>0&&(
  d>=42&&d<=166||d>=1220&&d<=1460||d>=2310&&d<=2540||d>=5240&&d<=5400
)
export function campusGround(x,z){
  const u=x/scale+495,v=z/scale+427
  return u>496&&u<560&&(v>339&&v<420||v>491&&v<565)
    ||u>407&&u<530&&v>94&&v<180
    ||u>630&&u<712&&v>216&&v<315
}
