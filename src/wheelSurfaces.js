import * as T from 'three'

// Planar projection along the axle keeps the machining rings concentric even
// on imported wheels with different UV layouts and front/rear diameters.
function radialUV(geometry,radius,side){
 const p=geometry.attributes.position
 const uv=new T.BufferAttribute(new Float32Array(2*p.count),2)
 for(let i=0;i<p.count;i++)
  uv.setXY(i,.5-side*p.getZ(i)/(2*radius),.5+p.getY(i)/(2*radius))
 geometry.setAttribute('uv',uv)
}

function tooling(disc){
 const size=disc?512:1024,half=size/2
 const data=new Uint8Array(size*size*4)
 for(let j=0;j<size;j++)for(let i=0;i<size;i++){
  const x=i-half+.5,y=j-half+.5,r=Math.sqrt(x*x+y*y)/half,a=Math.atan2(y,x)
  let value
  if(disc){
   const score=10*Math.sin(427*r)+9*Math.sin(801*r)+6*Math.sin(138*r)
   const drill=Math.cos(36*a+13*r)>.92&&Math.cos(55*r)>.63
   value=r<.48?69:r>.96?103:drill?32:186+score
  }else{
   const knurl=Math.cos(304*a+64*r)
   value=r<.81?88:r>.97?128:153
   if(r>.818&&r<.849||r>.946&&r<.967)value+=knurl*22
   if(Math.abs(r-.854)<.004||Math.abs(r-.935)<.003)value=185
   if(r>.953&&Math.cos(a*62+57*r)>.62)value=82
  }
  const k=(j*size+i)*4
  data[k]=data[k+1]=data[k+2]=value
  data[k+3]=255
 }
 if(!disc&&typeof document!=='undefined'){
  const c=document.createElement('canvas')
  c.width=c.height=size
  const ctx=c.getContext('2d')
  ctx.putImageData(new ImageData(new Uint8ClampedArray(data.buffer),size,size),0,0)
  ctx.translate(half,half)
  ctx.textAlign='center'
  ctx.font='italic 900 36px Fz Montserrat'
  for(const [j,label] of ['APEX','R A D I A L','RUSH','S P O R T'].entries()){
   ctx.save()
   ctx.rotate(j*Math.PI/2-.041*(label.length-1))
   for(const letter of label){
    ctx.fillStyle='#505050';ctx.fillText(letter,1,-444)
    ctx.fillStyle='#e6e6e6';ctx.fillText(letter,0,-446)
    ctx.rotate(.082)
   }
   ctx.restore()
  }
  data.set(ctx.getImageData(0,0,size,size).data)
 }
 const texture=new T.DataTexture(data,size,size)
 texture.magFilter=T.LinearFilter
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.generateMipmaps=true
 texture.anisotropy=4
 texture.needsUpdate=true
 return texture
}

let sidewall,brushed
export function wheelSurfaces(wheels,tires){
 sidewall??=tooling(false)
 brushed??=tooling(true)
 let rubber
 for(const {spin,frontWheel,side} of wheels){
  const [,radius,rim]=tires[frontWheel?0:1]
  for(const mesh of spin.children){
   const {geometry,material}=mesh
   if(material.name==='Tread'&&!material.bumpMap){
    // SUV window seals share the source rubber. Only remap the spinning parts.
    rubber??=material.clone()
    rubber.color.setHex(0x252628)
    rubber.normalMap=null
    rubber.map=rubber.bumpMap=sidewall
    rubber.bumpScale=.0009
    mesh.material=rubber
    radialUV(geometry,radius,side)
   }else if(material.name==='Ventilated rotor'){
    material.color.setHex(0x96938c)
    material.map=brushed
    material.metalness=.76
    material.roughness=.35
    radialUV(geometry,rim*.824,side)
   }
  }
 }
}
