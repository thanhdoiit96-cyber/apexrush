import * as T from 'three'

// All surface imagery is drawn at runtime. A single texture represents a
// section of wall or an entire display rather than one draw call per window.
function paint(w,h,draw) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  draw(c.getContext('2d'),w,h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.anisotropy = 4
  return t
}

export function facade(kind,rng) {
  const night=kind===0, historic=kind===3||kind===6
  const tex=paint(512,1024,(g,w,h)=>{
    if(historic){
      g.fillStyle='#ffead3'; g.fillRect(0,0,w,h)
      for(let i=0;i<50000;i++){
        g.fillStyle=rng()>.5?'#6b372a11':'#fbfcf911'
        g.fillRect(rng()*w,rng()*h,rng()*5,1+rng()*4)
      }
      for(let y=0;y<h;y+=256) {
        for(const [dy,color,hh] of [[0,'#fff7ec',6],[6,'#a67c59',5],[12,'#f7d8b0',4],[16,'#52302544',11]]) {
          g.fillStyle=color; g.fillRect(0,y+dy,w,hh)
        }
        for(let x=0;x<512;x+=128) {
          const xx=x+64, yy=y+108
          g.fillStyle='#67412b55'; g.fillRect(xx-38,yy+88,82,18)
          for(const [d,color] of [[39,'#fff9da'],[33,'#765039'],[30,rng()>.88?'#ffca7e':'#233646']]) {
            g.fillStyle=color;g.beginPath();g.moveTo(xx-d,yy+84)
            g.arc(xx, yy, d, Math.PI, Math.PI*2);g.lineTo(xx+d, yy+84);g.fill()
          }
          g.fillStyle='#a5b9b855';g.fillRect(xx-25,yy-4,24,75)
          g.fillStyle='#f9debc';g.fillRect(xx-2,yy-30,4,112);g.fillRect(xx-31,yy,62,4)
          g.fillRect(xx-44,yy+82,88,9)
          g.fillStyle=rng()>.5?'#405556':'#384744'
          for(const dx of [-57,36]){
            g.fillRect(xx+dx,yy-2,21,85)
            for(let p=0;p<78;p+=5){
              g.fillStyle='#15282566'; g.fillRect(xx+dx,yy+p,21,2)
            }
          }
        }
      }
      return
    }
    const grad=g.createLinearGradient(0,0,0,h)
    grad.addColorStop(0, night?'#314065':'#d9efff'); grad.addColorStop(1, night?'#0c1326':'#466681')
    g.fillStyle=grad;g.fillRect(0,0,w,h)
    for(let row=0;row<32;row++) {
      const y=row*32, busy=rng(), light=rng()>.5?['#cff6ff','#81c5ff','#699bd0','#fff8e3']:['#ffe5bc','#d4daee','#b9f0ff','#f5b498']
      for(let x=0;x<w;x+=32){
        g.fillStyle=night?'#090e19':'#21374f'
        g.fillRect(x,y,32,32)
        const lit=rng()<busy*.75
        g.fillStyle= night ? (lit?light[~~(rng()*4)]:rng()>.5?'#172a46':'#14223a') : '#a6d0e9'
        g.globalAlpha=night? .45+rng()*.55:.5+rng()*.47
        g.fillRect(x+2,y+2,29,night?23:27)
        g.globalAlpha=1
        g.fillStyle=night?'#151f4488':'#32598f77'
        g.fillRect(x+2,y+2,29,3+rng()*9);g.fillRect(x+15,y,1,26)
        if(lit)g.fillRect(x+6+rng()*12,y+16,4+rng()*7,9)
        g.fillStyle=night?'#627c9733':'#ffffff77'
        g.fillRect(x,y+28,32,1); g.fillRect(x,y,1,32)
      }
      if(row%8===0){g.fillStyle=night?'#060d19':'#7396ad';g.fillRect(0,y,w,5)}
    }
  })
  // Recess the glass independently of its colour, so a lit room doesn't
  // turn into a protruding patch on a tower. R = height, G = roughness.
  const g=tex.image.getContext('2d'),w=tex.image.width,h=tex.image.height
  const pixels=g.getImageData(0,0,w,h),data=pixels.data,relief=new Uint8Array(data.length)
  let seed=9157+kind
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const streaks=Float32Array.from({length:w},()=>rnd()**6)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=(y*w+x)*4,dx=x%128-64,dy=y%256-108
    const edge=historic?Math.max(Math.hypot(dx,Math.min(0,dy))-30,dy-84):
      Math.max(Math.abs(x%32-16)-14,Math.abs(y%32-14)-12)
    const pane=edge<0
    const grain=rnd()-.5
    const reveal=Math.min(1,Math.max(0,(edge+3)/4))
    const stain=historic?streaks[x]*.24*Math.max(0,1-Math.abs(dy-90)/62):.04*streaks[x]
    const weather=historic?1-stain+.068*grain-.11*(y/h)**4:1-stain+.026*grain
    const light=pane?(historic?.75+.31*(dy+30)/114:.79+.205*(y%32)/31):weather
    for(let c=0;c<3;c++)data[k+c]*=light
    const j=((h-1-y)*w+x)*4
    relief[j]=52+116*reveal+(pane?0:grain*25)+(historic&&edge>1&&edge<9?42:0)
    relief[j+1]=pane?44+grain*13:historic?218+grain*25:137+grain*22
    relief[j+3]=255
  }
  g.putImageData(pixels,0,0)
  const surface=new T.DataTexture(relief,w,h)
  surface.generateMipmaps=true
  surface.magFilter=T.LinearFilter;surface.minFilter=T.LinearMipmapLinearFilter
  surface.wrapS=surface.wrapT=T.RepeatWrapping;surface.anisotropy=4;surface.needsUpdate=true
  return new T.MeshStandardMaterial({map:tex,emissiveMap:night?tex:null,emissive:night?0xffffff:0,emissiveIntensity:1.09,
    roughness:1,roughnessMap:surface,bumpMap:surface,bumpScale:historic?.16:.093,metalness:historic?.035:.31})
}

const labels=[
  ['深夜高速','NIGHT RUN','09','#ec185e','#620844'],
  ['流星','METEOR','新宿','#007ef0','#003070'],
  ['電光','E L E C T R I C','東京','#02b0ad','#003b5a'],
  ['超音速','SUPERSONIC','77','#fc5323','#b21536'],
  ['銀河','ORBITAL','速','#752be5','#340c87'],
  ['首都環状','C I R C U I T','東','#0f8fdb','#172565']
]

export function shopWindow() {
  const tex=paint(512,384,(g,w,h)=>{
    const sky=g.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#344858');sky.addColorStop(.24,'#172c49')
    sky.addColorStop(.75,'#546377');sky.addColorStop(1,'#152333')
    g.fillStyle=sky;g.fillRect(0,0,w,h)
    for(let k=0;k<8;k++){
      g.fillStyle='#101929';g.fillRect(k*66,0,9,h)
      g.fillStyle='#d9f5ff';g.fillRect(k*66+13,36,47,5)
      g.fillStyle='#75ffff';g.fillRect(k*66+13,42,47,2)
      g.fillStyle='#121e29';g.fillRect(k*66+18,129,39,153)
      for(let r=0;r<4;r++){
        g.fillStyle='#4f667a';g.fillRect(k*66+16,149+r*39,42,5)
        g.fillStyle=['#badaf0','#f7be80','#dd6850','#568aaf'][(k+r)%4]
        g.fillRect(k*66+23,136+r*39,23,12)
      }
    }
    const tape=g.createLinearGradient(0,0,w,0)
    tape.addColorStop(0,'#70dbff08');tape.addColorStop(.47,'#a3c9fa55');tape.addColorStop(.52,'#9ed5ff0a');tape.addColorStop(1,'#24284b90')
    g.fillStyle=tape;g.fillRect(0,0,w,h)
    g.fillStyle='#101929';g.fillRect(0,76,w,11);g.fillRect(0,305,w,12)
    g.fillStyle='#caedf7';g.fillRect(0,85,w,2)
    g.fillStyle='#baddff66';g.fillRect(0,247,w,6)
    for(let i=0;i<3;i++){g.fillStyle='#142034';g.fillRect(i*255,0,8,h)}
  })
  return new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xe4ecff,emissiveIntensity:.55,roughness:.17,metalness:.28})
}

export function signage(vertical=false) {
  const count=6, cellW=vertical?128:512,cellH=vertical?512:192
  const tex=paint(cellW*count,cellH,(g,w,h)=>{
    labels.forEach(([jp,en,num,hot,dark],i)=>{
      g.save();g.translate(i*cellW,0)
      g.beginPath();g.rect(0,0,cellW,h);g.clip()
      const grad=g.createLinearGradient(0,0,cellW,h)
      grad.addColorStop(0,hot);grad.addColorStop(1,dark)
      g.fillStyle=grad;g.fillRect(0,0,cellW,h)
      g.strokeStyle='#ffffff40';g.lineWidth=3
      for(let r=0;r<12;r++){
        g.beginPath();g.arc(462,40,20+18*r,0,Math.PI*2);g.stroke()
      }
      g.strokeStyle='#ffffffcc';g.strokeRect(6,6,cellW-12,h-12)
      g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff'
      if(vertical) {
        g.font='900 86px "Yu Gothic",sans-serif'
        ;[...jp].forEach((s,j)=>g.fillText(s,64,55+(j+.5)*355/jp.length,102))
        g.font='italic 900 48px Arial';g.fillText(num,64,459,104)
        g.fillRect(30,30,68,5)
      }else{
        g.font='italic 900 95px "Yu Gothic",sans-serif'
        g.fillText(jp,183,79,320)
        g.font='italic 900 32px Arial';g.fillText(en,180,150,313)
        g.font='italic 900 98px Arial'; g.fillText(num,420,100,125)
      }
      g.fillStyle='#09132a21'
      for(let y=0;y<h;y+=4)g.fillRect(0,y,cellW,1)
      g.restore()
    })
  })
  // Geometry for the different panels shares the texture and material.
  const mat=new T.MeshBasicMaterial({map:tex,toneMapped:false})
  const panels=Array.from({length:count},(_,i)=>{
    const geo=new T.PlaneGeometry()
    const uv=geo.attributes.uv
    for(let j=0;j<uv.count;j++)uv.setX(j,(i+.01+.98*uv.getX(j))/count)
    return geo
  })
  return {mat,panels}
}

export function waterMaterial(id,rng){
  const ripple=paint(512,512,(g,w,h)=>{
    g.fillStyle='#8080ff';g.fillRect(0,0,w,h)
    for(let i=0;i<5200;i++){
      let x=rng()*w,y=rng()*h
      g.strokeStyle='rgba('+Math.floor(105+rng()*46)+','+Math.floor(80+rng()*96)+',250,.5)'
      g.lineWidth=rng()*2
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+10,y+3,x+20+rng()*32,y+2);g.stroke()
    }
  })
  ripple.colorSpace=T.NoColorSpace
  ripple.repeat.set(135,170)
  return new T.MeshStandardMaterial({color:id===2?0x8ebfcf:id===3?0x407f89:0x00969f,metalness:.08,roughness:id===2?.37:.18,normalMap:ripple,normalScale:new T.Vector2(.5,.7)})
}
