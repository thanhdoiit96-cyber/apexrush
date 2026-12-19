// Measured SDC Performance Revuelto 3.0, with Apex Rush gearing and ratings.
const length=4.947,base=2.688635,nose=1.229312
export const revuelto={
 key:'revuelto',name:'Lamborghini Revuelto',label:'V12 · SDC 3.0',type:'Hypercar',
 length,base,nose,width:2.278169,roof:1.083875,shellWidth:2.014491,
 axles:[nose,nose+base].map(z=>z*2/length-1),
 tracks:[1.690317,1.750267],tires:[[.289027,.316192,.270903],[.302996,.331479,.283704]],
 spokes:10,color:'#ff6206',caliper:'#f64818',rim:'#484a53',sound:5,
 ports:[[-.163,.72],[.163,.72]],tipInset:.11,
 imported:true,credit:'SDC Performance / Sloftm_Carz',contactY:.49,
 speed:99,accel:98,handling:90,dynamics:[1772,.44,.44,.74,1.16],
 gears:[0,.182,.285,.409,.532,.67,.81,.968,1.24]
}
