import {verticalAlignment} from './elevation.js'
import {quyHoa} from './quyHoa.js'
import {roadSites} from './roadSites.js'
import { CatmullRomCurve3, Vector3 } from 'three'

// Survey stations in metres (east, north, altitude). The spline closes from
// the last station back to the grid. Altitudes are relative to the start.
const surveys = [
  // TP.HCM — Ba Son, District 1, the river tunnel and the Thủ Thiêm loop.
  [18, 0.88, [
    [0,0,0],[0,128,4],[0,281,9],[0,446,5],[-25,525,2],[-131,553,1],
    [-252,522,0],[-348,565,1],[-373,666,1],[-333,766,2],[-209,836,2],[-114,822,2],
    [-42,738,2],[59,724,1],[121,817,0],[110,950,0],[196,1043,1],[329,1052,2],
    [433,954,2],[427,837,2],[363,742,1],[393,614,1],[514,544,1],[692,506,1],
    [808,559,0],[870,678,2],[848,801,3],[927,892,3],[1058,894,2],[1147,798,1],
    [1158,618,-3],[1158,447,-12],[1158,271,-19],[1158,101,-12],[1158,-57,-3],[1187,-199,1],
    [1290,-272,0],[1346,-382,0],[1301,-485,1],[1169,-515,2],[1058,-465,2],[1017,-338,0],
    [903,-269,1],[809,-288,3],[739,-391,4],[615,-417,4],[538,-345,2],[561,-215,1],
    [481,-120,0],[343,-126,1],[239,-220,2],[118,-250,1],[24,-163,0]
  ]],
  // Moab — Entrada sandstone switchbacks, mesa crown and the high-speed wash.
  [19, 0.953, [
    [0,0,0],[0,196,3],[34,331,8],[11,410,11],[-62,460,14],[-157,477,18],
    [-202,550,23],[-180,634,28],[-79,668,32],[17,645,37],[112,707,41],[123,825,45],
    [67,971,49],[67,1083,52],[157,1184,58],[292,1167,64],[342,1083,67],[325,987,69],
    [376,914,70],[482,920,66],[539,999,61],[527,1116,55],[578,1240,46],[729,1313,37],
    [937,1318,26],[1027,1245,23],[1004,1172,21],[870,1133,19],[757,1043,16],[791,937,12],
    [914,909,9],[1100,982,3],[1223,903,0],[1245,808,-6],[1184,712,-9],[1077,696,-11],
    [942,752,-8],[802,696,-3],[729,567,4],[623,555,9],[488,696,16],[398,690,19],
    [348,606,21],[415,505,21],[555,404,15],[707,404,10],[802,460,9],[898,555,11],
    [1021,522,11],[1072,415,10],[1049,314,7],[942,264,4],[836,292,2],[735,236,0],
    [617,146,-2],[499,185,-3],[376,331,1],[286,348,3],[213,264,5],[275,146,8],
    [404,62,13],[460,-39,16],[393,-146,14],[236,-157,10],[84,-230,5],[11,-168,2]
  ]],
  // Tromsø — Northern sound, switchback climb between lakes and the fishing harbour.
  [17, 0.767, [
    [0,0,0],[0,144,1],[-50,250,1],[-189,322,1],[-239,444,3],[-189,527,6],
    [-83,555,10],[0,649,14],[-50,738,18],[-189,755,24],[-261,816,27],[-233,927,31],
    [-139,993,31],[-17,955,30],[50,877,27],[144,821,24],[255,860,18],[322,966,13],
    [411,1027,8],[505,999,6],[561,894,3],[655,838,3],[810,894,3],[916,844,2],
    [910,766,3],[810,694,3],[649,705,5],[566,627,6],[566,500,9],[660,450,10],
    [788,505,8],[910,461,7],[1027,500,5],[1116,472,2],[1143,350,1],[1093,228,0],
    [982,172,1],[916,67,4],[944,-61,7],[899,-161,8],[810,-178,6],[727,-117,4],
    [710,33,3],[777,155,3],[716,244,5],[577,233,8],[455,350,11],[411,533,12],
    [283,588,11],[189,544,8],[194,444,5],[294,355,2],[244,266,1],[178,194,1],
    [205,72,2],[322,17,3],[461,61,5],[544,22,8],[549,-78,11],[483,-133,10],
    [350,-133,8],[266,-178,5],[200,-305,2],[72,-311,1],[6,-178,1]
  ]],
  // Hội An — Lantern quays, covered crossings and a chain of market islands.
  [14, 0.936, [
    [0,0,0],[0,209,1],[54,270,2],[121,269,2],[248,226,1],[324,253,1],
    [347,336,1],[297,407,2],[187,391,3],[28,435,4],[-88,391,3],[-193,407,2],
    [-237,474,1],[-198,572,2],[-83,589,3],[-6,688,3],[77,721,2],[220,666,2],
    [253,589,1],[347,561,0],[424,605,0],[451,721,1],[529,820,2],[660,809,4],
    [721,732,4],[705,639,3],[600,567,1],[567,474,0],[616,380,0],[749,385,0],
    [831,501,1],[963,512,1],[1018,440,2],[947,330,2],[820,292,3],[760,209,3],
    [804,104,2],[919,93,1],[1012,22,0],[1018,-93,1],[914,-193,3],[815,-159,2],
    [699,-226,1],[550,-231,0],[501,-159,1],[550,-61,1],[633,17,0],[622,121,0],
    [540,193,1],[462,171,2],[435,66,2],[358,-11,1],[275,28,0],[193,-11,0],
    [176,-104,1],[248,-198,2],[231,-292,1],[121,-352,0],[11,-319,1],[-49,-220,1],
    [-11,-121,0]
  ]],
  // Cape Canaveral — Runway sprint, tracking arrays, fuel depot and estuary return.
  [20, 1.01, [
    [0,0,0],[0,289,0],[-32,372,0],[-114,395,1],[-152,458,1],[-130,517,1],
    [-39,539,1],[27,592,1],[55,721,1],[183,808,2],[301,790,2],[347,703,2],
    [320,603,1],[233,557,1],[192,479,1],[233,388,0],[342,393,0],[452,507,1],
    [507,694,2],[466,854,3],[502,950,3],[635,954,3],[740,881,3],[776,767,2],
    [730,698,1],[648,708,1],[598,644,0],[625,566,0],[708,525,0],[831,516,1],
    [927,612,1],[899,749,3],[959,863,3],[1091,876,4],[1169,767,3],[1190,610,2],
    [1266,565,2],[1268,493,1],[1195,474,1],[1128,461,2],[1004,397,1],[872,415,1],
    [785,370,2],[781,288,2],[849,233,2],[995,242,2],[1064,205,1],[1082,128,1],
    [1000,55,0],[785,50,0],[689,114,1],[653,247,1],[584,356,1],[470,329,1],
    [466,237,1],[566,105,0],[543,18,1],[457,5,1],[347,146,1],[256,192,2],
    [187,110,1],[205,0,0],[260,-87,0],[415,-146,0],[593,-128,0],[662,-178,2],
    [625,-260,2],[479,-298,1],[401,-377,1],[330,-379,1],[270,-300,1],[137,-256,1],
    [5,-155,0]
  ]],
  // Doha — Corniche sweep, double dogleg and stacked return through West Bay.
  [22, 0.98, [
    [0,0,0],[0,193,0],[-27,310,1],[-134,391,3],[-219,385,6],[-321,310,7],
    [-374,337,7],[-385,465,6],[-300,567,4],[-139,589,1],[-53,674,0],[-59,840,0],
    [5,893,0],[128,840,0],[193,877,2],[203,990,2],[139,1097,2],[-107,1161,5],
    [-235,1268,8],[-267,1396,10],[-209,1471,9],[-118,1450,6],[21,1327,2],[128,1348,2],
    [225,1482,1],[353,1519,0],[428,1482,0],[465,1348,1],[615,1252,2],[797,1225,5],
    [893,1107,6],[845,1017,8],[685,990,9],[605,910,8],[637,813,6],[877,808,3],
    [952,738,3],[931,647,3],[808,572,2],[776,449,0],[621,332,0],[562,358,0],
    [562,487,2],[492,583,2],[380,599,3],[332,503,4],[396,401,3],[375,273,2],
    [508,166,0],[744,144,0],[845,70,0],[840,-64,2],[706,-123,3],[535,-112,4],
    [439,-177,5],[460,-257,6],[610,-342,6],[583,-412,5],[460,-428,3],[342,-337,2],
    [171,-332,2],[37,-257,0],[0,-160,0]
  ]],
  // Đà Nẵng — Beach, climbing switchbacks, summit traverse and descent to the bay.
  [20, 0.97, [
    [0,0,1],[0,150,1],[0,305,1],[0,354,1],[-35,435,1],[-85,500,1],[-72,563,2],[68,628,3],
    [74,724,3],[-28,775,4],[-108,877,4],[-96,990,4],[17,1143,5],[198,1251,6],
    [215,1358,8],[96,1455,15],[113,1545,21],[226,1607,26],[260,1704,32],[164,1783,38],
    [68,1777,42],[-45,1709,49],[-141,1738,54],[-158,1873,62],[-85,1975,66],[-125,2083,73],
    [-232,2117,78],[-340,2015,84],[-323,1902,89],[-385,1817,94],[-543,1794,100],[-634,1692,106],
    [-611,1602,108],[-498,1607,105],[-379,1692,100],[-300,1641,94],[-323,1545,87],[-441,1489,80],
    [-504,1392,77],[-447,1313,73],[-311,1257,69],[-255,1166,65],[-294,1087,59],[-441,1092,54],
    [-555,1030,48],[-583,889,41],[-515,770,37],[-357,730,30],[-317,634,26],[-436,589,21],
    [-572,617,17],[-657,549,13],[-645,464,10],[-526,408,7],[-317,413,4],[-243,306,3],
    [-294,204,3],[-515,119,2],[-555,34,1],[-458,-51,1],[-340,-34,1],[-243,-79,1],
    [-266,-198,1],[-181,-289,1],[-51,-266,1],[0,-158,1]
  ]],
  // Đà Lạt — Pine forest, three fords, two crests and a winding valley floor.
  [18, 0.92, [
    [0,0,0],[0,168,0],[0,301,0],[-65,385,2],[-185,423,6],[-208,502,12],
    [-144,560,15],[-29,519,20],[92,560,25],[162,681,29],[150,785,35],[58,819,40],
    [-40,762,43],[-138,785,46],[-133,883,49],[0,1010,57],[12,1102,61],[-104,1177,67],
    [-231,1137,72],[-300,1021,77],[-369,998,81],[-450,1091,83],[-415,1217,81],[-300,1298,74],
    [-271,1402,69],[-323,1489,62],[-283,1610,56],[-162,1668,48],[-40,1616,41],[12,1494,36],
    [115,1419,33],[242,1431,31],[329,1558,30],[410,1575,31],[467,1512,31],[444,1391,34],
    [352,1316,39],[369,1217,45],[479,1183,48],[629,1246,55],[721,1194,59],[727,1096,64],
    [623,1004,66],[433,981,70],[364,860,78],[398,762,81],[531,750,82],[640,825,80],
    [727,796,76],[767,664,69],[675,560,63],[496,514,54],[346,398,46],[358,323,41],
    [456,306,38],[600,375,31],[704,346,27],[721,254,23],[640,179,20],[398,144,14],
    [283,40,9],[294,-92,6],[185,-208,2],[52,-202,0],[0,-127,0]
  ]],
  // La Pán Tẩn — flowering orchards, ridge-top hamlets and valley descent.
  [16, .929, [
    [0,0,0],[0,161,4],[22,274,10],[125,365,17],[146,460,22],[72,531,29],
    [-76,536,37],[-148,622,44],[-123,722,49],[-28,753,54],[117,684,63],
    [229,708,69],[256,812,74],[202,906,80],[63,976,88],[34,1089,93],
    [110,1180,98],[224,1157,105],[340,1043,111],[457,1032,116],[532,1116,117],
    [501,1234,112],[389,1315,107],[369,1419,102],[451,1490,95],[612,1451,87],
    [738,1504,80],[850,1460,74],[879,1359,68],[808,1272,63],[681,1243,57],
    [647,1141,51],[699,1055,46],[835,1033,41],[948,1130,35],[1060,1119,30],
    [1114,1017,26],[1072,913,22],[955,851,18],[812,862,16],[721,783,13],
    [586,813,11],[490,741,9],[527,637,7],[670,600,5],[794,664,2],
    [908,618,-2],[943,510,-6],[885,410,-9],[735,386,-12],[638,462,-14],
    [475,452,-12],[398,343,-10],[451,247,-8],[599,226,-5],[694,119,-3],
    [649,13,2],[524,-17,6],[390,61,8],[286,14,7],[240,-132,4],[130,-206,1],[21,-158,0]
  ]],
  // Mã Pì Lèng — north along the Nho Quế gorge, climb back over the saddle.
  [15, .947, [
    [0,0,0],[0,138,6],[66,258,14],[45,376,22],[-70,462,31],[-93,572,38],
    [-12,673,45],[85,728,52],[78,842,61],[-39,913,70],[-130,1018,79],
    [-108,1137,87],[33,1203,96],[72,1304,103],[22,1405,110],[-112,1484,117],
    [-145,1582,123],[-76,1684,131],[52,1738,138],[82,1840,144],[5,1946,147],
    [-152,1961,148],[-266,2078,143],[-418,2089,136],[-494,1985,128],
    [-420,1860,119],[-315,1811,113],[-296,1705,106],[-408,1631,99],
    [-581,1707,90],[-704,1668,83],[-768,1554,78],[-883,1516,72],
    [-983,1466,66],[-995,1374,60],[-886,1329,53],[-764,1242,42],[-635,1248,39],[-508,1356,36],[-390,1313,33],
    [-388,1196,29],[-533,1105,25],[-581,989,20],[-689,913,16],[-840,1000,12],
    [-975,958,7],[-1001,830,2],[-875,735,-3],[-717,733,-7],[-590,594,-12],
    [-483,546,-16],[-435,440,-19],[-492,350,-22],[-641,317,-23],[-727,191,-22],
    [-671,77,-18],[-540,61,-13],[-375,165,-8],[-282,93,-5],[-281,-66,-2],
    [-176,-194,0],[-44,-173,0]
  ]],
  // Quy Hòa — Science Avenue, Quy Hòa beach and QL1D.
  [17, .982, quyHoa]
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
  const altitude=verticalAlignment(id,length)
  const points = Array.from({length:count}, (_,i) => {
    const p=curve.getPointAt(i/count)
    p.y=altitude(i*spacing)
    return p
  })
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
  // Reserve space between split zones for ramp landings, tunnels and scenery.
  const forks=[]
  // Keep the cable stays, tunnel portals and descent clear of splits and jumps.
  const underpass=id===0?{start:3905,end:4505}:null
  const entry=[467,254,285,243,292,296,405,295,300,300,395][id]
  const reserved=(a,b)=>a<entry||underpass&&a<underpass.end+48&&b>underpass.start-55
  const sectors=8
  const sectorRanges=Array.from({length:sectors},(_,i)=>[
    Math.max(.042,(i+.055)/sectors),(i+.91)/sectors
  ])
  const smooth=x=>x*x*(3-2*x)
  for(let k=0;k<sectorRanges.length;k++){
    const [a,b]=sectorRanges[k],charge=k%4===1
    let best=-Infinity,chosen
    for(let start=Math.round(length*a);start<length*b-180;start+=10){
      for(const span of charge?[330,370,410]:[210,250,290]){
        const end=start+span
        if(end>length*b||reserved(start,end))continue
        const reach=width*.5+(charge?17:k%2?12.75:11.5)
        const approach=charge?Math.max(120,width*6.4):k%2?105:92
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
  for (const sector of [0,1,2,3]) {
    let score = Infinity, start
    const target = [.154,.384,.615,.862][sector]*length
    for(let d = length*sector/4 + 145; d < length*(sector+1)/4-125; d+=5) {
      if(reserved(d-40,d+148)||forks.some(f => d+148>f.start && d-40<f.end)) continue
      let cost = Math.abs(d-target)*.000003
      for (let s=d-15; s<d+115; s+=5) cost += Math.abs(curvature(s)) / 26
      if(cost<score) {score=cost; start=d}
    }
    if (start == null) throw new Error('No safe ramp site on circuit '+id)
    // Launch on the inside of a tight bend to leave room for outward drift.
    const bend=curvature(start+8)
    const side = Math.abs(bend)>.007?Math.sign(bend):(id%2 ? -1 : 1)*(sector%2 ? -1 : 1)
    ramps.push({start,end:start+18,offset:side*width*.225,width:width*.39,
      height:sector%2?2.45:2.05,roll:sector%2?side:0})
  }
  // Stations in metres. A feathered lip avoids step changes in tyre force.
  const fords=id===7?[{start:107,end:137},{start:2844,end:2868},{start:5074,end:5106}]:[]
  const sites=roadSites({id,width,length,curvature,underpass,forks,ramps,fords})
  function waterAt(distance,offset=0){
    const d=wrap(distance,length)
    for(const f of fords)if(d>f.start&&d<f.end)
      return smooth(Math.min(1,(d-f.start)/4,(f.end-d)/4))
    for(const p of sites.puddles){
      const dz=(d-p.d)/p.rz
      if(Math.abs(dz)>1)continue
      const r=dz*dz+((offset-p.x)/p.rx)**2
      if(r<1)return .69*smooth(Math.min(1,3*(1-r)))
    }
    return 0
  }
  const checkpoints = [0]
  for (let d=145; d<length-70; d+=145) {
    if (forks.some(f=>d>=f.start-12&&d<=f.end+8)) continue
    if (ramps.some(r=>d>=r.start-14&&d<=r.end+135)) continue
    if(!waterAt(d))checkpoints.push(d)
  }
  return {id,length,width,grip,sample,curvature,grade,forks,ramps,checkpoints,fords,waterAt,underpass,...sites}
}
