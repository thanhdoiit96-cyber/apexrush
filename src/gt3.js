// 2022 Porsche 911 GT3 (992) by Ddiaz Design, CC BY 4.0.
// Dimensions measured on the converted meshes. Ratings are for Apex Rush.
const length=4.573,nose=1.045534,base=2.453954
export const gt3={
 key:'gt3',name:'Porsche 911 GT3',label:'992 · 4.0 Flat-6 · 2022',type:'Supercar',
 imported:true,credit:'Ddiaz Design',length,nose,base,width:2.028336,roof:1.287472,
 axles:[nose,nose+base].map(z=>z*2/length-1),tracks:[1.578721,1.544134],
 tires:[[.277622,.345011,.271],[.348936,.365713,.282]],spokes:10,
 color:'#147ce6',caliper:'#ffd421',rim:'#777d89',ports:[[-.069,.271],[.069,.271]],tipInset:.014,
 speed:75,accel:76,handling:78,dynamics:[1440,.4,.45,.71,1.34],sound:4,
 gears:[0,.204,.321,.45,.584,.736,.912,1.24]
}
