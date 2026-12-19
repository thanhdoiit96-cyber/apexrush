// Lexyc16's Nissan Z Proto. Wheel data measured after scaling the GLB to
// 4.382 m. Ratings retain the accessible second starter car's balance.
const length=4.382,nose=.883191,base=2.682613
export const zproto={
 key:'zproto',name:'Nissan Z Proto',label:'V6 Twin Turbo · 2020',type:'Street Sports',
 imported:true,credit:'Lexyc16',length,nose,base,width:2.019095,roof:1.388622,shellWidth:1.927328,
 axles:[nose,nose+base].map(z=>z*2/length-1),tracks:[1.628154,1.628155],
 tires:[[.271601,.37253,.282221],[.271601,.37253,.282221]],
 color:'#ffce00',caliper:'#eb2432',rim:'#514c47',spokes:10,sound:4,
 ports:[[-.485,.323],[.485,.323]],tipInset:.01,
 speed:54,accel:53,handling:67,gears:[0,.205,.338,.485,.674,.9,1.226]
}
