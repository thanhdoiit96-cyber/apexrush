// drcollect, Collect Cars (CC BY 4.0). See public/collect-cars.txt.
// Axles use the centres of the imported tyres, measured after turning -Z forward.
// Performance, drive types and race numbers are Apex Rush tuning.
export const collectCars=[
 {
  key:'endurance',name:'Endurance R',label:'Prototype · 24H',type:'Track Racing',
  length:4.91044,width:1.97039,roof:1.318,centres:[-1.5876,1.6562],tracks:[1.61,1.57],
  tires:[[.3,.37534,.292],[.36,.40376,.315]],spokes:8,
  color:'#f0ede4',rim:'#9197a2',caliper:'#eb302a',ports:[[-.398,.438],[.398,.438]],
  sound:0,speed:98,accel:95,handling:98,dynamics:[1090,.445,.375,.76,1.86],
  team:['24','#e22331','#132035','ENDURANCE'],livery:true
 },
 {
  key:'hypercar',name:'Hypercar EV',label:'Electric · GT',type:'Electric',
  length:4.716,width:2.04978,roof:1.25366,centres:[-1.4664,1.7625],tracks:[1.62,1.62],
  tires:[[.3,.386,.297],[.36,.414,.316]],spokes:10,
  color:'#1670ca',rim:'#939fb3',caliper:'#28e8ff',ports:[],spoiler:true,
  sound:6,speed:96,accel:99,handling:91,dynamics:[1690,.47,.39,.56,1.22],
  team:['06','#44f0ea','#081934','ELECTRIC'],livery:true
 },
 {
  key:'rally',name:'Rally-Raid',label:'Rally · T1',type:'Track Racing',contactY:.968,
  length:4.648,width:2.1,shellWidth:1.99,roof:1.79501,centres:[-1.6422,1.6008],tracks:[1.742,1.742],
  tires:[[.358,.52095,.288],[.358,.52095,.288]],spokes:10,
  color:'#f67918',rim:'#323339',caliper:'#ed3920',ports:[[-.484,.886],[.484,.886]],
  sound:2,speed:85,accel:91,handling:87,dynamics:[1850,.51,.645,.96,.66],
  team:['51','#f5edda','#14202d','RALLY RAID'],livery:true
 },
 {
  key:'wedge',name:'Wedge 80',label:'Heritage · Group B',type:'Supercar',tipInset:.118,
  length:4.43,width:2.06841,roof:1.205,centres:[-1.2628,1.4828],tracks:[1.63,1.6],
  tires:[[.27,.35,.25],[.31,.365,.258]],spokes:5,
  color:'#c31827',rim:'#c7c9cb',caliper:'#f2ad17',ports:[[-.345,.299],[.345,.299]],
  sound:5,speed:91,accel:89,handling:93,dynamics:[1280,.424,.435,.69,.92],
  team:['80','#f5db9e','#1d1923','GRUPPO B'],livery:true
 },
 {
  key:'streamliner',name:'Streamliner',label:'Electric · Speed record',type:'Electric',
  length:5.21565,width:1.63,shellWidth:1.39742,roof:1.28832,centres:[-2.0332,.936],tracks:[1.49,.57],
  tires:[[.14,.3484,.295],[.14,.3484,.278]],spokes:6,
  color:'#abd0ce',rim:'#b8bec6',caliper:'#222b38',ports:[],
  sound:6,speed:100,accel:94,handling:84,dynamics:[1360,.54,.368,.41,.66],
  team:['03','#fc7727','#132838','SPEED LAB'],livery:true
 }
].map(({centres,...car})=>({...car,base:centres[1]-centres[0],nose:car.length/2+centres[0],
 axles:centres.map(z=>z*2/car.length),imported:true}))
