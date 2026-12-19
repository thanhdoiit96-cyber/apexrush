// GR Supra by Rtag63 (now 3dmodels.cars), measured on the converted GLB.
// The 2021 3.0 is the reference for scale and gearing. Ratings stay in slot 04.
const length=4.382,base=2.471665,nose=.959852
export const supra={
 key:'supra',name:'Toyota GR Supra',label:'3.0 Turbo · 8AT',type:'Street Sports',
 imported:true,spoiler:true,livery:true,credit:'3dmodels.cars',length,nose,base,width:1.989127,roof:1.302409,shellWidth:1.88465,
 axles:[nose,nose+base].map(z=>z*2/length-1),tracks:[1.617065,1.614811],
 tires:[[.227,.3405,.265855],[.227055,.340323,.265855]],
 color:'#0083e6',caliper:'#ef1c24',rim:'#868c93',spokes:10,sound:4,
 ports:[[-.5223,.29425],[.5223,.29425]],tipInset:.09,
 speed:65,accel:63,handling:71,dynamics:[1540,.5,.47,.69,.89],
 gears:[0,.18,.286,.408,.526,.663,.808,.967,1.23]
}
