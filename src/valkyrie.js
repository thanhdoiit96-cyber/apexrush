// Metric dimensions measured on the imported GLB. Keep slot 05's balance.
const length=4.5,base=2.77086,nose=.931162
export const valkyrie={
 key:'valkyrie',name:'Aston Martin Valkyrie',label:'V12 Hybrid · 2021',type:'Track Racing',
 length,base,nose,width:1.939922,roof:1.072474,shellWidth:1.923784,
 axles:[nose,nose+base].map(z=>z*2/length-1),
 tracks:[1.598091,1.600616],tires:[[.279856,.346819,.291008],[.339306,.368111,.294075]],
 spokes:10,color:'#008377',caliper:'#ff692d',rim:'#65636a',sound:5,
 ports:[[-.068,.683],[.068,.683]],tipInset:.287,
 imported:true,credit:'Jojoking0611',contactY:.46,
 speed:87,accel:78,handling:85
}
