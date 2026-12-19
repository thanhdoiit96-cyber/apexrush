// Source geometry measured in tools/fleet/import-m4.mjs. Ratios and ratings
// are tuned for Apex Rush. Vehicle source and credit in public/modern-cars.txt.
const length=4.794,front=-1.535634,rear=1.320808
export const m4={
 key:'m4g82',name:'BMW M4 Competition',label:'G82 · 2021',type:'Street Sports',imported:true,livery:false,
 length,width:2.085055,shellWidth:2.08215,roof:1.424221,base:rear-front,nose:length/2+front,
 tracks:[1.579586,1.63505],tires:[[.288936,.362922,.285959],[.295958,.371347,.292598]],
 axles:[front*2/length,rear*2/length],spokes:10,color:'#007658',rim:'#636974',caliper:'#ffbb17',
 ports:[[-.153,.295],[-.076,.35],[.076,.35],[.153,.295]],tipInset:.022,sound:4,
 speed:68,accel:65,handling:70,dynamics:[1725,.524,.489,.74,.48],
 gears:[0,.181,.289,.425,.543,.687,.812,.975,1.235]
}
