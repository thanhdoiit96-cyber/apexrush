// 992 Turbo S coupe. Dimensions in metres. Gear thresholds, suspension
// and performance ratings are balanced for Apex Rush.
const length=4.535,nose=.995,base=2.45
export const turbo={
 key:'turbo992',name:'Porsche 911 Turbo S',type:'Supercar',label:'992 · Turbo S',
 length,nose,base,width:1.9,roof:1.303,tracks:[1.583,1.6],
 axles:[nose,nose+base].map(z=>z*2/length-1),
 tires:[[.255,.343,.254],[.315,.361,.267]],spokes:10,
 color:'#68704f',caliper:'#ffbb13',rim:'#e0e1e4',spoiler:true,
 ports:[[-.093,.212],[.093,.212]],sound:4,
 speed:75,accel:79,handling:75,dynamics:[1640,.39,.46,.68,1.03],
 gears:[0,.188,.284,.395,.51,.634,.77,.92,1.24]
}
