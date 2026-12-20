const clamp = (x,lo=0,hi=1)=>Math.min(hi,Math.max(lo,x))
export const lanes = [4,4,3,2,4,5,3,3,2,2,4]

// Store the gradient of the mineral field alongside its albedo. Filtering
// the signed slopes in the mip chain removes sparkle as the camera recedes.
export function aggregateSlopes(data,n){
  const mask=n-1
  for(let y=0;y<n;y++){
    const row=y*n,above=((y-1)&mask)*n,below=((y+1)&mask)*n
    for(let x=0;x<n;x++){
      const i=4*(row+x)
      const dx=data[4*(row+((x-1)&mask))]-data[4*(row+((x+1)&mask))]
      const dz=data[4*(above+x)]-data[4*(below+x)]
      data[i+2]=128+dx*.49
      data[i+3]=128+dz*.49
    }
  }
}

// Periodic noise in road space keeps a continuous aggregate field across
// chunks. A second mask is evaluated in world space to hide repetition.
function octave(width,height,rnd){
  const grid=Float32Array.from({length:width*height},()=>rnd()*2-1)
  return (u,v)=>{
    const x=u*width,y=v*height,i=Math.floor(x),j=Math.floor(y)
    let a=x-i,b=y-j
    a=a*a*(3-2*a);b=b*b*(3-2*b)
    const k=(i+1)%width,p=j*width,q=((j+1)%height)*width
    return (grid[p+i]*(1-a)+grid[p+k]*a)*(1-b)+(grid[q+i]*(1-a)+grid[q+k]*a)*b
  }
}

function granite(rnd,q){
  const n=q?512:256,data=new Uint8Array(n*n*4)
  const broad=octave(6,6,rnd),salt=octave(62,62,rnd),pebble=octave(158,158,rnd)
  for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i+=4){
    const u=x/n,v=y/n,chip=pebble(u,v),r=rnd()
    data[i]=clamp(121+chip*74+(r-.5)*111+salt(u,v)*29+(r>.976?51:0),0,255)
    data[i+1]=clamp(117+88*broad(u,v)+41*salt(u,v),0,255)
  }
  aggregateSlopes(data,n)
  return data
}

// One continuous grain field drives paint wear, bump and specular breakup.
// The RGB emission layer records the scattered light below the Thủ Thiêm signs.
export function pavingData(id,q) {
  let seed=3581+id
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const n=q===0?512:1024, h=n*2
  const wet=id===0,ice=id===2,stones=id===3,drizzle=id===7
  const palette=[[39,43,50],[82,75,68],[106,127,139],[108,86,70],[74,76,76],[71,71,70],[78,78,76],[67,70,72],[86,82,78],[75,74,71],[71,74,77]][id]
  const maps=Array.from({length:wet?4:3},()=>new Uint8Array(n*h*4))
  const base=maps[0],rma=maps[1],norm=maps[2],glow=maps[3]
  const strips=Array.from({length:38},(_,i)=>({
    x:(.028+rnd()*.38)*(i%2?1:-1)+.5,y:rnd(),width:.004+rnd()*.032,len:.025+rnd()*.12,
    tint:[[4,132,208],[153,11,77],[55,43,156],[139,177,196],[14,32,55]][i%5]
  }))
  const lights=wet?new Float32Array(256*512*3):null
  if(wet)for(const s of strips) {
    for(let row=0;row<512;row++){
      const y=Math.abs(s.y-row/512)
      const strength=Math.exp(-1.4*(Math.min(y,1-y)/s.len)**2)*(.46+rnd()*.54)
      if(strength<.01)continue
      const mid=s.x*256+(rnd()-.5)*8
      for(let x=Math.max(0,Math.floor(mid-s.width*550));x<=Math.min(255,mid+s.width*550);x++){
        const spec=strength*Math.exp(-((x-mid)**2)/(s.width*256)**2)
        for(let c=0;c<3;c++)lights[(row*256+x)*3+c]+=spec*s.tint[c]
      }
    }
  }
  const roughField=octave(11,23,rnd),stain=octave(29,47,rnd),gravel=octave(137,254,rnd)
  const wear=Float32Array.from({length:n},(_,x)=>{
    let a=0
    for(let l=0;l<lanes[id];l++) {
      const track=Math.abs((x/n*lanes[id]-l-.5))
      a+=Math.exp(-((track-.175)**2)/.0035)
    }
    return a*17+Math.max(0,Math.abs(x/n-.5)-.38)*98+rnd()*4
  })
  let t=0
  for(let y=0;y<h;y++){
    const v=y/h,phase=Math.sin(v*Math.PI*6)*.015
    const aggregate=(rnd()-.5)*5
    for(let x=0;x<n;x++,t+=4){
      const u=x/n
      const a=rnd()-.5,b=rnd()-.5
      const fragments=gravel(u,v),spots=stain(u,v),swell=roughField(u,v)
      const mottled=.58*swell+.24*spots+.13*fragments+.05*a
      const pool=clamp((mottled+.042)*(drizzle?1.8:2.2)+.36)
      const verge=clamp((Math.abs(u-.5)-.371+mottled*.057)*10)
      const drift=id===1?clamp((Math.abs(u-.5)+.12*swell+.07*Math.sin(18*v+fragments)-.34)*7):0
      const sand=id===5?clamp((Math.abs(u-.5)+.13*swell-.24)*6)*clamp(.41+spots+.2*Math.cos(38*u+94*v+4*swell))*58:0
      const climate=sand+verge*(ice?97:id===7?24:id===1?31:id===5?37:0)+drift*53
      const frozen=ice?(1-pool)*19:0
      const edge=clamp((Math.abs(u-.5)-.45)*22)
      const grooved=id===4&&(y%(h/8)<3||x%(n/4)<2)
      const p=aggregate+32*a+12*b+10*fragments+(wet||ice?14:8)*mottled-wear[x]*.73+frozen
        -edge*(wet?8:16)-(grooved?27:0)
      const smooth=wet?.84-pool*.76:ice?.45+verge*.38:drizzle?.9-pool*.57:.83
      for(let c=0;c<3;c++)base[t+c]=clamp(palette[c]+p+(ice?climate:climate*(1-c*.32))-(wet?pool*6:drizzle?pool*9:0),3,255)
      norm[t]=127+(a*42+fragments*10)*smooth
      norm[t+1]=127+(b*43+fragments*16)*smooth
      norm[t+2]=252
      const finish=wet?128-pool*87:ice?147-pool*58:drizzle?144-pool*78:stones?149+spots*34:181+spots*19+drift*28
      rma[t]=wet?69+pool*185:drizzle?35+pool*183:ice?(78+pool*164)*(1-verge):0
      rma[t+1]=clamp(finish+a*41*smooth-wear[x]*.9+verge*24,31,255)
      rma[t+2]=255
      if(ice){
        // Salt streaks and a crazed glaze break up the specular highlight.
        const line=Math.abs(Math.sin(33*u+v*12.566+3*swell+.14*fragments))
        const fracture=clamp(1-line*27)*(1-verge)
        for(let c=0;c<3;c++)base[t+c]=Math.min(255,base[t+c]+fracture*41)
        rma[t+1]=clamp(rma[t+1]-pool*32+fracture*50+verge*76,45,245)
        norm[t+1]=clamp(norm[t+1]+fracture*23,0,255)
      }
      if(stones){
        // Uneven clay and stone pavers. The staggered mortar and rounded
        // bevels are encoded into both height gradients and albedo.
        const row=Math.floor(v*119),sx=u*29+(row%2)*.5,sy=v*119
        const a=sx-Math.floor(sx)-.5,b=sy-row-.5
        const edge=Math.max(Math.abs(a),Math.abs(b))+.016*fragments
        const separation=clamp((edge-.457)*28)
        rma[t+2]=255-separation*139
        const tint=Math.sin(row*73+Math.floor(sx)*437)*10
        for(let c=0;c<3;c++)base[t+c]=clamp(base[t+c]+tint-31*separation,4,255)
        if(edge>.42){
          norm[t]+=Math.sign(a)*clamp((Math.abs(a)-.419)*12)*52
          norm[t+1]+=Math.sign(b)*clamp((Math.abs(b)-.419)*12)*43
        }
      }
      if(wet){
        const i=(Math.floor(512*v)*256+clamp(Math.floor((u+b*.012+phase)*256),0,255))*3
        for(let c=0;c<3;c++)glow[t+c]=Math.min(255,lights[i+c]*(.18+pool*.92)*(.78+.58*a))
        glow[t+3]=255
      }
      base[t+3]=rma[t+3]=norm[t+3]=255
    }
  }
  if(!stones&&!ice){
    // Saw-cut repairs follow the lanes. Shoulders have a narrow band of
    // darker bitumen, while the interior has a newer, coarser aggregate.
    for(let j=0;j<9;j++){
      const w=n*(.024+.11*rnd()),len=h*(.016+.072*rnd())
      const cx=n*(.05+.9*rnd()),cy=h*rnd(),tilt=(rnd()-.5)*.14
      const shade=.68+.44*rnd()
      for(let b=0;b<len;b++)for(let a=0;a<w;a++){
        const x=Math.floor(cx+a+b*tilt+n)%n,y=Math.floor(cy+b+h)%h
        const i=4*(y*n+x)
        const dist=Math.min(a,w-a,b,len-b)+rnd()*2-1
        if(dist<0)continue
        const edge=dist<n*.0028,noise=(rnd()-.5)*19
        for(let c=0;c<3;c++)base[i+c]=clamp(base[i+c]*(edge?.57:shade)+noise,3,255)
        norm[i]+=edge?Math.sign(w*.5-a)*31:noise*1.82
        rma[i+1]=edge?78:clamp(rma[i+1]*.91+noise,18,245)
      }
    }
  }
  // Irregular tar repairs and exposed aggregate around their edges.
  if(!stones)for(let k=0;k<32;k++){
    let x=rnd()*n,y=rnd()*h,angle=rnd()*Math.PI*2
    for(let j=0,count=n*(.05+rnd()*.21);j<count;j++){
      angle+=(rnd()-.5)*.48
      x+=Math.cos(angle);y+=Math.sin(angle)
      const i=((Math.floor(y+h)%h)*n+Math.floor(x+n)%n)*4
      for(let c=0;c<3;c++)base[i+c]*=ice?.87:.53
      norm[i+1]=85;rma[i+1]=97
    }
  }
  return {maps,n,h,grain:granite(rnd,q)}
}
