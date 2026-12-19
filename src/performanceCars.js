// Dimensions measured from the converted assets. Preserve garage ratings,
// progression and class balance independently of the real-world powertrains.
function car(spec){
 const {length,nose,base}=spec
 return {imported:true,...spec,axles:[nose,nose+base].map(z=>2*z/length-1)}
}
export const challenger=car({
 key:'challenger',name:'Dodge Challenger SRT Demon',label:'V8 Supercharged · 8AT',
 type:'Muscle',credit:'javadbayat',speed:62,accel:61,handling:49,
 length:5.06,width:2.158129,roof:1.428134,shellWidth:2.158129,base:3.069124,nose:.933152,
 tracks:[1.625285,1.625285],tires:[[.326772,.354671,.268266],[.326772,.354671,.268266]],
 color:'#d82a39',rim:'#525966',caliper:'#ffbd26',spokes:5,sound:2,
 ports:[[-.582,.256],[.582,.256]],tipInset:.112,
 gears:[0,.186,.293,.413,.538,.676,.813,.96,1.22]
})
export const gemera=car({
 key:'gemera',name:'Koenigsegg Gemera',label:'Hybrid · Mega GT',
 type:'Concept',credit:'ALIEEEN',speed:88,accel:82,handling:68,
 length:4.975,width:2.075701,roof:1.241141,base:3.034843,nose:1.002874,
 tracks:[1.756861,1.754674],tires:[[.270105,.339153,.269334],[.279131,.350487,.278335]],
 color:'#86acc3',rim:'#303641',caliper:'#ffba18',spokes:9,sound:3,
 ports:[[-.397,1.059],[.397,1.059]],tipInset:.864
})
export const roadster=car({
 key:'roadster',name:'Tesla Roadster',label:'Concept · EV',
 type:'Electric',credit:'metarex.4d',speed:77,accel:84,handling:70,
 length:4.627,width:1.891403,roof:1.179744,shellWidth:1.857092,base:2.922096,nose:.847509,
 tracks:[1.556925,1.573613],tires:[[.263576,.325068,.257261],[.311491,.344262,.272452]],
 color:'#b00b32',rim:'#444950',caliper:'#31c5ef',spokes:10,sound:6,ports:[]
})
export const sto=car({
 key:'sto',name:'Lamborghini Huracán STO',label:'V10 · 7 DCT',
 type:'Track Racing',credit:'Raakesh.Madan',speed:76,accel:73,handling:84,
 length:4.549,width:2.23339,roof:1.220787,shellWidth:1.945403,base:2.620655,nose:1.09679,
 tracks:[1.628006,1.592552],tires:[[.294892,.340964,.277628],[.343137,.354911,.288984]],
 color:'#139ed9',rim:'#45434a',caliper:'#ff6518',spokes:10,sound:0,livery:true,
 ports:[[-.355,.570],[.355,.570]],tipInset:.0595
})
