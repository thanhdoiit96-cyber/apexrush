// LiteBeet's Senna. Hub centres and tyre dimensions measured after conversion.
// Preserve slot 01's handling ratings and seven-speed transmission.
const length=4.744,nose=1.229086,base=2.657911
export const senna={
 key:'senna',name:'McLaren Senna',type:'Hypercar',label:'V8 Twin Turbo · 7DCT',
 imported:true,credit:'LiteBeet',interior:true,length,nose,base,
 width:2.155647,roof:1.232335,shellWidth:2.04582,tracks:[1.677035,1.727661],
 axles:[nose,nose+base].map(z=>z*2/length-1),
 tires:[[.278453,.356788,.288318],[.278453,.356788,.288514]],
 color:'#ff5609',rim:'#7d838b',caliper:'#e82238',spokes:9,sound:3,
 ports:[[-.048,.754],[.048,.754],[0,.717]],tipInset:.11,
 speed:80,accel:74,handling:85
}
