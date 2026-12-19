// Original metric surface model of a 992 coupe. +Z points aft, +Y is up.
// node tools/fleet/turbo.mjs builds an editable GLB plus two game LODs.
import * as T from 'three'
import {turbo as spec} from '../../src/turbo.js'
import {exportCar,mix,pair,V,wave,profile,TAU} from './coachwork.mjs'
const {abs,sin,cos,PI,sqrt,exp,min,max,sign}=Math
function draw({spec,low,L,axles,quality,add,grid,line,rod,box,oval,disc,inset,duct,strip,blade,setPart}){
 // A shallow luggage lid between raised headlight nacelles. Width and
 // belt height follow separate sections to give the rear arches more volume.
 const width=profile([[-L,.788],[-2.13,.849],[-1.78,.9],[-1.31,.93],[-.7,.891],[-.12,.878],[.54,.909],[1.16,.95],[1.62,.942],[2,.925],[L,.854]])
 const hood=profile([[-L,.54],[-2.11,.558],[-1.88,.602],[-1.27,.718],[-.91,.79],[0,.808],[.82,.846],[1.53,.896],[1.95,.853],[L,.742]])
 const crest=profile([[-L,.534],[-2.135,.58],[-1.898,.737],[-1.41,.84],[-1.16,.843],[-.57,.804],[.12,.796],[1.21,.927],[1.66,.898],[2.02,.825],[L,.728]])
 const floor=z=>{
  const i=z<0?0:1,d=abs(z-axles[i]),r=spec.tires[i][1],arch=r+.041
  return d<arch?r+sqrt(max(0,arch*arch-d*d)):mix(r,.145,min(1,(d-arch)/.037))
 }
 function top(z,u,s=1,lift=0,socket=true){
  const ridge=wave(u-.78,.22),h=hood(z)+(crest(z)-hood(z))*ridge-.024*u*u
  const trailing=.034*wave(z-2.045,.057)*max(0,1-(u/.82)**8)
  const gutter=.012*wave(u-.465,.052)*wave(z+1.51,.62)
  let y=h-gutter+trailing
  // Keep the fender down inside the elliptical seat, including the
  // outer corner where the shoulder rises above the optical plane.
  if(socket&&z< -1.68){
   const dz=z+1.914,dx=width(z)*u-.636-.168*dz
   const r=Math.hypot(dx/.146,dz/.194)
   y-=.076*(1-T.MathUtils.smoothstep(r,.68,1.0))
  }
  return [s*width(z)*u,y+lift,z]
 }
 function side(z,v,s,lift=0){
  const bottom=floor(z),[x,y]=top(z,.9)
  const h=mix(bottom,y,v),t=(h-.145)/(y-.145)
  const flare=wave(z-axles[z<0?0:1],.495)
  const lip=.016*wave(h-bottom,.052)*flare*T.MathUtils.smoothstep(bottom,.16,.36)
  const taper=1-.058*(1-t)**4-.032*wave(t-.34,.27)*wave(z,.69)-.1*max(0,t)**(8+flare*6)+lip
  return [s*(width(z)*taper+lift),h,z]
 }
 const A=-.906,B=1.57
 const canopy=profile([[A,.756],[-.81,.816],[-.61,.932],[-.37,1.098],[-.09,1.234],[.19,spec.roof-.016],[.41,spec.roof],[.61,1.284],[.87,1.214],[1.17,1.078],[1.44,.933],[B,.86]])
 const belt=profile([[A,.772],[-.38,.827],[.25,.848],[.88,.891],[B,.867]])
 const base=z=>.751-.085*wave(z-B,.37)-.032*wave(z-A,.2)
 const crown=(z,u,s,lift=0)=>{
  const height=max(0,canopy(z)-belt(z))
  const half=base(z)-.131*(height/.47)**.7
  return [s*u*half,max(belt(z),canopy(z))-.066*u**3*min(1,height/.15)+lift,z]
 }
 function windowAt(z,v,s,lift=0){
  const [x,y]=crown(z,1,1)
  return [s*(mix(base(z),x,v)+.018*sin(PI*v)+lift),mix(belt(z),y,v),z]
 }
 const spans=[-L,A,B,L]
 const gaps=[-L,...axles.flatMap((z,i)=>{
  const r=spec.tires[i][1]+.041
  return [z-r-.037,z-r,z+r,z+r+.037]
 }),L]
 for(const s of pair){
  for(let i=0;i<3;i++){
   const a=spans[i],b=spans[i+1]
   grid('Paint',quality(i===0?86:i===2?68:58),quality(i===0?55:25),(u,v)=>{
    const z=mix(a,b,u)
    return top(z,mix(i===1?base(z)/width(z):0,.9,v),s)
   })
  }
  for(let j=1;j<gaps.length;j++){
   const a=gaps[j-1],b=gaps[j],arch=j===3||j===7
   const zAt=u=>mix(a,b,arch?.5-.5*cos(PI*u):u)
   if(j===5){
    // Split the quarter panel before the wheel opening. The forward lip
    // sinks into the door, the trailing edge catches a rim of light.
    const cut=.497
    grid('Paint',quality(62),quality(28),(u,v)=>side(mix(a,cut,u),v,s))
    const ductFace=(u,v,d)=>{
     const z=mix(cut,b,u),t=.36+.584*v
     const scooped=.024*sin(PI*u)**2*sin(PI*v)**2
     return side(z,t,s,d-scooped)
    }
    for(const [lo,hi] of [[0,.36],[.944,1]]){
     grid('Paint',quality(18),quality(9),(u,v)=>side(mix(cut,b,u),mix(lo,hi,v),s))
    }
    duct(ductFace,{insetX:.215,insetY:.147,round:.73,depth:.101,lip:.009,trim:'Lining',taper:.29})
    strip('Carbon',18,(u,h,d)=>ductFace(.64+.11*sin(PI*u)+h*3,.16+.67*u,d-.031),blade)
    if(!low)for(let k=0;k<7;k++)line('Graphite',.002,7,u=>ductFace(.3+.4*u,.26+k*.08,-.079))
   }else{
    grid('Paint',quality(arch?68:b-a>.4?46:10),quality(28),(u,v)=>side(zAt(u),v,s))
   }
   const lip=arch||j===2||j===4||j===6||j===8
   const count=quality(arch?68:lip?10:22)
   if(lip){
    // Hem the arch over a recessed black liner. Roll the painted return
    // in the wheel's radial plane so its width stays constant at the top.
    const axle=j<=4?0:1
    const edge=(u,dx,dr)=>{
     const z=zAt(u),[x,y]=side(z,0,s)
     const angle=Math.atan2(max(0,y-spec.tires[axle][1]),z-axles[axle])
     return [x+s*dx,y+dr*sin(angle),z+dr*cos(angle)]
    }
    const roll=[[0,0],[.001,-.004],[-.001,-.009],[-.006,-.012],[-.018,-.012],[-.03,-.01]]
    grid('Paint',count,roll.length-1,(u,v)=>edge(u,...roll[Math.round(v*(roll.length-1))]))
    grid('Lining',count,4,(u,v)=>{
     const [x,y,z]=edge(u,-.03,-.01+.012*v)
     return [mix(x,s*.508,v),y,z]
    })
   }
   if(arch){
    grid('Lining',count,2,(u,v)=>{
     const z=zAt(u)
     return [s*.508,mix(.138,floor(z),v),z]
    })
   }
  }
  // Glasshouse with separate rubber seals and painted pillars.
  const rails=[A,-.842,-.051,.71,1.455,B]
  for(let j=1;j<rails.length;j++){
   const a=rails[j-1],b=rails[j]
   grid(j===2||j===4?'Glass':'Paint',quality(28),quality(18),(u,v)=>crown(mix(a,b,u),v,s))
   if(j===2||j===4)for(const z of [a,b])line('Lining',.009,18,u=>crown(z,u,s,.002))
  }
  grid('Paint',quality(65),3,(u,v)=>{
   const z=mix(A,B,u),[x,y]=top(z,base(z)/width(z),s)
   return [x,mix(y,belt(z),v),z]
  })
  for(const [a,b,mat] of [[A,-.726,'Paint'],[-.726,.478,'Glass'],[.478,.53,'Lining'],[.53,1.198,'Glass'],[1.198,B,'Paint']]){
   grid(mat,quality(32),quality(8),(u,v)=>windowAt(mix(a,b,u),v,s))
  }
  line('Paint',.028,54,u=>crown(mix(A,B,u),1,s))
  for(const v of [0,1])line('Lining',.012,42,u=>windowAt(mix(-.735,1.21,u),v,s,.008))
  for(const z of [-.728,.48,1.195])line('Lining',.012,8,v=>windowAt(z,v,s,.008))
  line('Paint',.023,24,u=>windowAt(mix(-.75,-.04,u),1,s,.012))
  if(!low){
   line('Lining',.004,48,u=>top(mix(-2.111,A,u),mix(.48,.69,u),s,.004))
   line('Lining',.0035,32,u=>top(-2.111+.025*u*u,.48*u,s,.004))
   line('Lining',.004,36,u=>side(-.765+.038*sin(u*PI),u,s,.004))
   line('Lining',.004,36,u=>side(.479-.129*(1-u)**3+.025*sin(u*PI),u,s,.004))
   line('Lining',.004,25,u=>side(mix(-.765,.35,u),.105,s,.004))
   const pull=(x,y,d)=>side(.365+x,.788+y/.61,s,d)
   inset('Graphite',pull,.162,.031,.015,.003,'Chrome')
  }
  setPart('Mirror')
  rod('Lining',[.747*s,.794,-.57],[.914*s,.891,-.524],.032)
  oval('Paint',[.924*s,.914,-.536],[.116,.062,.083])
  oval('Lining',[.924*s,.905,-.503],[.114,.052,.063])
  oval('Chrome',[.924*s,.912,-.466],[.098,.042,.011])
  setPart('Body')
  box('Carbon',[s*.844,.141,-.055],[.126,.071,1.64],.021)
  box('Paint',[s*.852,.182,-.055],[.101,.051,1.553],.02)
  grid('Stripe',quality(36),2,(u,v)=>side(mix(-.773,.43,u),.19+v*.049,s,.004))
 }

 // Bumper coordinates run across the car and up to the luggage lid.
 // A common edge with the quarter panels keeps the returns closed.
 function fascia(end,u,v,d=0){
  const z=end*L,[x]=side(z,v,1)
  const h=mix(.145,top(z,abs(u)*.9)[1],v)
  return [u*x,h,z+end*d]
 }
 const front=(u,v,d)=>fascia(-1,u,v,d)
 const back=(u,v,d)=>fascia(1,u,v,d)
 function panel(mat,surface,x0,x1,y0,y1,d=0,n=32,m=9){
  grid(mat,quality(n),quality(m),(u,v)=>surface(mix(x0,x1,u),mix(y0,y1,v),d))
 }
 box('Lining',[0,.151,0],[1.17,.031,4.23])
 // Low centre grille, black radiator core and floating horizontal blades.
 duct((u,v,d)=>front((u*2-1)*.356,.717*v,d),
  {insetX:.075,insetY:.247,round:.245,lip:.006,depth:.113})
 panel('Paint',front,-.356,.356,.717,1)
 for(const h of [.176,.383]){
  strip('Carbon',32,(u,y,d)=>front((2*u-1)*.317,h+y*3,d-.032),blade)
 }
 if(!low){
  for(let i=0;i<16;i++)line('Graphite',.0016,7,u=>front((u-.5)*.567,.156+.026*i,-.093))
  for(const s of pair)line('Lining',.011,6,u=>front(s*.145,.075+.564*u,-.062))
 }
 // Return the splitter under the cooling ducts, with a silver leading edge.
 for(const s of pair){
  const cheek=(u,v,d)=>front(s*mix(.356,1,u),.855*v,d)
  duct(cheek,{insetX:.103,insetY:.147,round:.34,depth:.127,lip:.014})
  panel('Paint',front,s*.356,s,.855,1)
  for(let i=0;i<5;i++){
   const at=.155+i*.167
   strip('Carbon',15,(u,j,d)=>cheek(at+.033*u+j*1.99,.061+.874*u,-.036+d),blade)
   if(!low)line('Graphite',.0026,14,u=>cheek(at+.033*u+.012,.115+.76*u,-.026))
  }
  if(!low)for(let i=0;i<14;i++){
   line('Graphite',.00165,14,u=>cheek(.131+.738*u,.174+.049*i,-.104))
  }
  const running=(u,v,d)=>front(s*(.478+.422*u),.867+.036*u+v,d)
  strip('Lining',32,running,[[0,0],[.01,.01],[.078,.014],[.094,.006],[.097,-.004],[0,-.002],[0,0]])
  for(const y of [.026,.057])line('White',.0037,28,u=>running(.04+u*.927,y,.014))
  const chin=(u,y,d)=>front(s*u,y/.35,d)
  strip('Carbon',52,chin,[[0,-.096],[.027,-.017],[.023,.014],[.013,.037],[-.01,.061],[-.027,.057],[-.031,-.148],[0,-.096]])
  line('Graphite',.004,41,u=>chin(u,-.017,.061))
  // Side return of the front splitter and a narrow side marker.
  strip('Carbon',28,(u,h,d)=>{
   const [x,y,z]=side(mix(-L,-1.758,u),0,s)
   return [x+s*d,y+h,z]
  },[[.017,-.065],[.018,.002],[.009,.018],[-.024,.022],[-.03,-.121],[.017,-.065]])
  line('Lining',.012,22,u=>side(mix(-2.126,-1.761,u),.665-.21*u,s,.006))
  if(!low)line('Graphite',.004,22,u=>side(mix(-2.101,-1.795,u),.665-.19*u,s,.014))
  grid('Stripe',quality(33),2,(u,v)=>top(mix(-2.105,A,u),.06+.062*v,s,.004))

  // Blend the splitter ends into the sill returns.
  const joint=(u,y,d)=>{
   const start=chin(.937,y,d),end=side(-L+.07,0,s)
   const mid=[s*.762,.145+y,-L-d]
   return start.map((x,i)=>mix(mix(x,mid[i],u),mix(mid[i],end[i]+[d*.32*s,y,0][i],u),u))
  }
  strip('Carbon',16,joint,[[.014,.01],[.007,.04],[-.019,.056],[-.028,.049],[-.03,-.052],[.013,-.042],[.014,.01]])

  // A smoked oval lens over four individual projection wells and LED bars.
  const lamp=(x,y,d)=>{
   const z=-1.914+y
   const p=top(z,(.636+x+.168*y)/width(z),s,d,false)
   const r=Math.hypot(x/.146,y/.194)
   p[1]=mix(.687+.61*y-.07*x+d,p[1],T.MathUtils.smoothstep(r,.69,1.065))
   return p
  }
  const lens=(u,r,d)=>lamp(.146*r*cos(u*TAU),.194*r*sin(u*TAU),d)
  grid('Lining',quality(72),10,(u,v)=>lens(u,v,.007+.004*(1-v)))
  for(const [r,d,mat,w] of [[1.021,.006,'Paint',.009],[.988,.01,'Lining',.0065],[.937,.016,'Graphite',.003]]){
   line(mat,w,62,u=>lens(u,r,d))
  }
  grid('Optic',quality(64),12,(u,v)=>lens(u,v,.016+.043*(1-v*v)))
  for(const a of pair)for(const b of pair){
   const bulb=(u,v,h)=>lamp(a*.051+.039*v*cos(TAU*u),b*.053+.045*v*sin(TAU*u),h)
   grid('Graphite',quality(24),4,(u,v)=>bulb(u,v,.017+.012*v))
   grid('Optic',quality(20),5,(u,v)=>bulb(u,v*.7,.038-.014*v*v))
   line('Chrome',.002,22,u=>bulb(u,.784,.029))
   grid('White',quality(20),4,(u,v)=>bulb(u,v*.42,.032-.002*v*v))
   line('White',.0038,10,u=>lamp(a*.051+.042*(u-.5),b*.053+.037-.005*(2*u-1)**2,.033))
  }
  if(!low){
   line('Chrome',.0025,24,u=>lamp((u-.5)*.197,.004,.025))
   line('Graphite',.004,18,u=>lamp((u-.5)*.162,-.105,.021))
  }
 }
 // Flush shield on the hood, inclined with the metal skin.
 for(const [r,d,mat] of [[1,.003,'Graphite'],[.82,.005,'Caliper'],[.44,.007,'Lining']]){
  grid(mat,8,7,(u,v)=>top(-2.049+.054*r*(u-.5),.032*r*(v*2-1)*sqrt(u),1,d))
 }
 // The tail is divided into a recessed light bridge, licence pocket
 // and a separate lower valance. The lens rolls onto the rear quarters.
 const lampHeight=u=>.867+.047*u**6
 for(const s of pair){
  const rear=(u,v,d)=>back(u*s,v,d)
  panel('Paint',rear,0,1,.957,1,0,48,5)
  const bridge=(u,v,d)=>{
   const bottom=.75-.032*u**5
   return rear(u,mix(bottom,.957,v),d)
  }
  grid('Paint',quality(52),quality(12),(u,v)=>rear(u,mix(.654,.75-.032*u**5,v),.012*sin(PI*v)))
  grid('Lining',quality(50),6,(u,v)=>bridge(u,v,-.015))
  for(const edge of [0,1])grid('Graphite',quality(50),4,(u,v)=>bridge(u,edge,.002-.018*v))
  const tail=(u,v,d)=>rear(u,lampHeight(u)+v,d)
  strip('Ruby',56,tail,[[-.054,-.016],[-.049,.005],[-.029,.011],[.025,.012],[.041,.004],[.042,-.016]])
  line('Red',.0095,58,u=>tail(u,0,.017))
  line('Red',.003,58,u=>tail(u,-.023,.017))
  const wrap=(u,v,d)=>side(mix(L,1.912,u),.914-.192*u+v,s,d)
  grid('Lining',quality(24),6,(u,v)=>wrap(u,(-.196+.235*v)*(1-u**1.4),.003))
  grid('Ruby',quality(21),4,(u,v)=>wrap(u,(-.042+.072*v)*(1-u),.009))
  line('Red',.0075,20,u=>wrap(u*.786,0,.013))
  const p=tail(1,0,.017),q=wrap(0,0,.013)
  rod('Red',p,q,.0075)
  if(!low){
   for(let j=0;j<35;j++){
    const u=.623+j*.0097
    line('Ruby',.0019,4,v=>tail(u,-.069+v*.023,.004))
   }
   line('Graphite',.003,36,u=>tail(u,.036,.008))
  }

  panel('Paint',rear,.446,1,.341,.654,0,34,15)
  // Outer extractors are sunk into the black valance, under the reflectors.
  const vent=(u,v,d)=>rear(.446+.554*u,.341*v,d)
  duct(vent,{insetX:.208,insetY:.238,round:.38,depth:.084,lip:.005,skin:'Carbon',trim:'Duct'})
  for(let j=0;j<5;j++){
   const k=.208+j*.136
   strip('Graphite',7,(u,h,d)=>vent(k-.04*u+h*1.7,.094+.81*u,-.027+d),blade)
  }
  strip('Ruby',28,(u,h,d)=>rear(.539+.416*u,.349+.038*u+h*1.9,d+.007),blade)
  if(!low)line('Red',.0033,28,u=>rear(.559+.368*u,.369+.032*u,.016))
  grid('Carbon',quality(28),quality(8),(u,v)=>side(mix(L,1.634,u),.341*v*(1-u**2),s,.003))
  line('Graphite',.006,24,u=>side(mix(L,1.634,u),.341*(1-u**2),s,.004))
  strip('Carbon',32,(u,y,d)=>rear(.232+.768*u,.014+y*2,d+.01),blade)
  // Slotted engine deck and a low painted trailing lip.
  grid('Lining',quality(24),quality(14),(u,v)=>top(1.573+.374*u,.552*v,s,.006))
  for(let j=0;j<13;j++)strip('Graphite',16,(u,h,d)=>top(1.582+.358*u,.028+j*.042+h,s,.022+d),blade)
 }
 duct((u,v,d)=>back((2*u-1)*.446,.341+.313*v,d),
  {insetX:.103,insetY:.128,round:.22,depth:.037,lip:.003,trim:'Duct',taper:.084})
 panel('Carbon',back,-.446,.446,0,.341,-.086)
 panel('Duct',back,-.226,.226,0,.295,-.085)
 for(const s of pair){
  grid('Carbon',8,5,(u,v)=>back(s*.446*u,.341,-.088*v))
  grid('Carbon',8,5,(u,v)=>back(s*.446,.341*u,-.088*v))
  for(let j=0;j<3;j++){
   const x=.203+j*.083
   const fin=(u,v,d)=>[s*(x+d+.022*u),.084+.174*v+.054*(1-u),L-.33+.339*u-.024*v]
   grid('Carbon',5,5,(u,v)=>fin(u,v,0))
   line('Graphite',.005,8,u=>fin(u,0,0))
   line('Graphite',.005,6,v=>fin(1,v,0))
  }
 }
 // Twin rolled stainless tips. The exit is hollow down to the dark baffle.
 for(const [x,y] of spec.ports){
  const tube=(u,r,d)=>[x+r*cos(u*TAU),y+r*sin(u*TAU),L+d+.013*sin(u*TAU)]
  const section=[[.074,-.095],[.078,.024],[.077,.034],[.075,.037],[.07,.037],[.067,.034],[.066,.013],[.061,-.074]]
  for(let i=1;i<section.length;i++){
   const [r,d]=section[i-1],[R,D]=section[i]
   grid(i<2?'Graphite':i<6?'Chrome':'Lining',quality(48),1,
     (u,v)=>tube(u,mix(r,R,v),mix(d,D,v)))
  }
  grid('Lining',quality(48),1,(u,v)=>tube(u,v*.062,-.074))
  if(!low)for(let j=0;j<30;j++)line('Graphite',.0012,4,u=>tube(j/30,.0665,.015+.012*u))
 }
 box('Lining',[0,.435,L-.028],[.524,.154,.022],.012)
 box('Chrome',[0,.435,L-.011],[.368,.146,.009],.008)
 box('Plate',[0,.435,L-.006],[.354,.131,.009],.007)
 if(!low){
  // Separate caps allow the metal to catch light at grazing angles.
  const font={P:'06022553',O:'02288660',R:'0602255348',S:'2003355886',C:'200668',H:'062835',E:'20066834',9:'20033528',1:'311768'}
  function letters(label,y,z,dx,dy,r){
   for(const [i,ch] of [...label].entries()){
    const point=n=>[(i-(label.length-1)/2)*dx*3.85+(n%3-1)*dx,y+(1-Math.floor(n/3))*dy,z]
    const code=font[ch]
    for(let j=0;j<code.length;j+=2)rod('Chrome',point(+code[j]),point(+code[j+1]),r)
   }
  }
  letters('PORSCHE',.617,L-.003,.025,.012,.0029)
  letters('911',.436,L+.004,.019,.031,.0055)
  for(const s of pair)disc('Chrome',[.149*s,.48,L],.005,.006,[PI/2,0,0],12)
 }
 setPart('Wing')
 // Tapered wing with a rounded leading edge, thin trailing edge
 // and swept endplates. It remains removable as a complete assembly.
 const foil=(u,t)=>{
  const a=TAU*t,x=u*2-1,chord=.5-.5*cos(a)
  return [x*1.044,1.198+.049*chord+.013*x*x+.019*sin(a)*(1.31-chord),
   1.78+.056*x**4+(.313-.05*x**4)*chord]
 }
 grid('Carbon',quality(68),quality(34),foil)
 line('Graphite',.004,48,u=>foil(u,.5))
 for(const s of pair){
  const edge=(u,v,d)=>[s*(1.036+d),1.224-.079*v+.052*u-.058*v*sin(PI*u),
    1.79+.331*u+.078*v*(1-u)-.026*v*u]
  for(const d of [0,.018])grid('Carbon',quality(20),3,(u,v)=>edge(u,v,d))
  for(const v of [0,1])grid('Graphite',quality(20),1,(u,d)=>edge(u,v,.018*d))
  for(const u of [0,1])grid('Graphite',1,3,(d,v)=>edge(u,v,.018*d))
  if(!low)for(const u of [.29,.71])disc('Chrome',edge(u,.226,.02),.005,.004,undefined,12)
 }
 setPart('Support')
 for(const s of pair){
  const strut=(u,v,d)=>[s*(.442+d),.874+.338*u,1.732+.17*u+.206*v-.09*u*v+.054*sin(PI*u)]
  for(const d of [0,.028])grid('Graphite',quality(16),2,(u,v)=>strut(u,v,d))
  for(const v of [0,1])grid('Carbon',quality(16),1,(u,d)=>strut(u,v,d*.028))
  box('Carbon',[s*.456,.889,1.829],[.091,.052,.24],.012)
  if(!low)for(const x of [-.032,.032])for(const z of [1.749,1.911]){
   disc('Chrome',[s*.456+x,.916,z],.007,.004,[0,0,0],10)
  }
 }
 setPart('Body')
 // Dashboard, bucket seats, centre console, steering rim and wipers.
 box('Lining',[0,.508,.05],[1.49,.22,2.702])
 box('Seat',[0,.735,-.642],[1.467,.12,.462],.049)
 box('Lining',[0,.744,1.206],[1.412,.195,.737],.055)
 if(!low){
  for(const s of pair){
   box('Seat',[s*.379,.811,.336],[.467,.542,.148],.069,[-.224,0,0])
   box('Lining',[s*.379,1.095,.405],[.258,.21,.126],.061,[-.164,0,0])
   for(const a of pair)box('Lining',[s*.379+.189*a,.804,.255],[.091,.404,.171],.04,[-.221,0,0])
   line('Lining',.008,20,t=>crown(-.768+.013*t,.07+.808*t,s,.016))
  }
  box('Graphite',[0,.626,-.032],[.194,.188,.651],.027)
  add('Lining',new T.TorusGeometry(.161,.019,10,38),[-.39,.828,-.369],[-.27,0,0])
  box('Seat',[-.39,.821,-.369],[.282,.063,.061],.023)
  box('Lining',[0,1.148,-.119],[.235,.059,.029],.012)
 }

 // Roll the fascia into each rear quarter and fender. The same
 // deformation is applied to bezels, internal fins and body surfaces.
 return vertices=>{
  for(let j=0;j<vertices.count;j++){
   const x=vertices.getX(j),y=vertices.getY(j),z=vertices.getZ(j)
   const end=sign(z),reach=abs(z)-L
   if(reach<-.39)continue
   const w=T.MathUtils.smoothstep(reach,-.39,0)
   const t=(y-.145)/(top(end*L,.85)[1]-.145)
   const edge=width(end*L)*(1-.058*(1-t)**4-.1*T.MathUtils.clamp(t,0,1)**8)
   const arc=max(0,1-max(-reach,0)/.18-max(0,edge-abs(x))/.124)
   const dz=end<0?-.072*(abs(x)/.84)**2-.038*max(0,(y-.41)/.13)**2:
    -.074*(abs(x)/.86)**2-.035*wave(y-.584,.066)-.047*max(0,(y-.68)/.102)**2
   const round=arc*arc
   vertices.setX(j,x-sign(x)*.043*round)
   vertices.setZ(j,z+end*(w*dz-.049*round))
  }
 }
}
await exportCar(spec,draw,'highvale','911-Turbo-S')
