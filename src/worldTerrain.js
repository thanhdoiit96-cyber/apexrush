import * as T from 'three/webgpu'
import {texture, positionWorld, normalWorldGeometry, cameraPosition, triplanarTexture, bumpMap, float, vec2, vec3, vec4, output, mix as blend, uniform, reflector} from 'three/tsl'
import {waterMaterial} from './worldArt.js'

const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const mix=(a,b,t)=>a+(b-a)*t
const ease=t=>t*t*(3-2*t)
const fade=(a,b,x)=>ease(clamp((x-a)/(b-a)))
const palettes=[
  [0x18202d,0x1b2735,0x131b2a],
  [0xd69153,0xa24b2a,0x743327],
  [0xaccedc,0x496372,0x47515f],
  [0xc49a78,0x988267,0x918c74],
  [0x708746,0x364f2a,0x354941],
  [0xf7dbad,0xd7af77,0xbf9e79],
  [0x989c62,0x405134,0xa18e74],
  [0x788350,0x384d36,0x625f5b]
]

// A periodic lattice gives the texture the same geology as the large landforms.
const grid=new Float32Array(256*256)
let seed=27866813
for(let i=0;i<grid.length;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  grid[i]=seed/2147483648-1
}
function noise(u,v,period=256){
  const a=Math.floor(u),b=Math.floor(v),x=ease(u-a),y=ease(v-b),mask=period-1
  const l=a&mask,r=(a+1)&mask,t=(b&mask)<<8,s=((b+1)&mask)<<8
  return mix(mix(grid[t+l],grid[t+r],x),mix(grid[s+l],grid[s+r],x),y)
}
function ridge(x,z){
  x+=noise(x*.013,z*.013)*17
  z+=noise(z*.012,x*.012)*12
  let h=0,a=.59
  for(let i=0;i<5;i++){
    const r=1-Math.abs(noise(x*.009,z*.009))
    h+=r*r*a
    const u=x
    x=1.67*x-1.19*z+42;z=1.67*z+1.19*u-17
    a*=.5
  }
  return h
}
function rockMap(q,id){
  const n=q===0?256:512
  const buf=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,i=(y*n+x)*4
    const shift=noise(4*u,4*v,4)*.035+noise(16*u,16*v,16)*.007
    let relief=0,gain=.35
    for(let f=4;f<=256;f*=2){
      const n=noise((u+shift)*f,(v+shift*.6)*f,f)
      relief+=(1-Math.abs(n)-.66)*gain
      gain*=.81
    }
    const layer=noise((u+shift)*32,(v+shift)*32,32)
    const joint=noise((u+shift)*16,(v+shift)*16,16)
    const grit=grid[((x*13+y*173)&65535)]*.079
    const value=clamp(.61+relief+grit+layer*.093-(1-fade(0,.069,Math.abs(joint)))*.19,.11,1)
    const tint=id===1?1.04:1
    buf[i]=Math.min(255,255*value*tint)
    buf[i+1]=255*value
    buf[i+2]=255*value*(.97-layer*.03)
    buf[i+3]=255*value
  }
  const t=new T.DataTexture(buf,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter
  t.anisotropy=4;t.needsUpdate=true
  return t
}
function landMaterial(q,id,atlas,distant){
  const mat=new T.MeshStandardNodeMaterial({map:atlas,roughness:.91,vertexColors:true,side:T.DoubleSide})
  const t=texture(atlas)
  const broad=triplanarTexture(t,null,null,float(distant?1/98:1/31))
  const fine=triplanarTexture(t,null,null,float(distant?1/29:1/6.4))
  const slope=normalWorldGeometry.y.abs().oneMinus()
  const cliff=slope.add(broad.r.sub(.55).mul(.34)).smoothstep(.07,.47)
  mat.colorNode=broad.rgb.mul(1.19).add(.13)
  if(distant&&id===7){
    // A bank of valley mist envelops the foot of the Prenn ridge.
    // Above it the wooded slopes should still read through the rain.
    const height=positionWorld.y.sub(cameraPosition.y).add(broad.g.sub(.5).mul(21))
    const exposed=height.smoothstep(4,108)
    const mist=blend(uniform(new T.Color(0x90a8b7)),uniform(new T.Color(0x708599)),exposed)
    mat.fog=false
    mat.outputNode=vec4(blend(output.rgb,mist,exposed.mul(-.29).add(.988)),output.a)
  }
  if(q>0){
    const stone=vec3(.83,.805,.765)
    const tint=[0x9dacbf,0xffc398,0xb6d7ee,0xf2d9b2,0x9fa993,0xefd1ac,0xa1a783,0x9ba884][id]
    const flats=blend(vec3(1),uniform(new T.Color(tint)),broad.r.mul(.49))
    mat.colorNode=mat.colorNode.mul(fine.rgb.mul(.96).add(.43)).mul(blend(flats,stone,cliff))
    mat.roughnessNode=fine.r.mul(.21).add(id===2?.49:.71).sub(cliff.mul(.08))
    if(!distant){
      const grain=texture(atlas,positionWorld.xz.mul(.68)).r
      const close=positionWorld.distance(cameraPosition).smoothstep(14,82).oneMinus()
      mat.colorNode=mat.colorNode.mul(grain.sub(.58).mul(close).mul(.74).add(1))
      mat.normalNode=bumpMap(fine.r.add(grain.mul(close).mul(.17)),float(.49))
    }
  }
  return mat
}
function make(scene,pos,col,idx,mat){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  const mesh=new T.Mesh(geo,mat)
  mesh.receiveShadow=true
  scene.add(mesh)
  return mesh
}

// Search the same centre lines that drive collision and alternate routes. A
// balanced tree keeps terrain generation independent of total circuit length.
function buildTree(list,axis=0){
  if(!list.length)return null
  list.sort(axis===0?(a,b)=>a.x-b.x:(a,b)=>a.z-b.z)
  const mid=list.length>>1
  return {p:list[mid],axis,l:buildTree(list.slice(0,mid),1-axis),r:buildTree(list.slice(mid+1),1-axis)}
}
function nearest(node,x,z,best){
  if(!node)return
  const dx=x-node.p.x,dz=z-node.p.z,d2=dx*dx+dz*dz,k=node.axis===0?dx:dz
  if(d2<best.dist){best.dist=d2;best.y=node.p.y}
  nearest(k<0?node.l:node.r,x,z,best)
  if(k*k<best.dist)nearest(k<0?node.r:node.l,x,z,best)
}

function shoreline(water,heights,nx,nz,cell,waterLine,x0,z0,id,clock,atlas){
  // Store the signed depth on the same lattice as the land. Wave crests
  // break along islands and coves without extra transparent shore geometry.
  const depth=new Uint8Array(nx*nz)
  for(let i=0;i<depth.length;i++)depth[i]=clamp(64+(waterLine-heights[i])*15,0,255)
  const map=new T.DataTexture(depth,nx,nz,T.RedFormat)
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
  const base=water.material
  const mat=new T.MeshStandardNodeMaterial({map,normalMap:base.normalMap,normalScale:base.normalScale,roughness:base.roughness,metalness:.045})
  const xy=positionWorld.xz
  const uv=xy.sub(vec2(x0,z0)).div(cell).add(.5).div(vec2(nx,nz))
  const depthNode=texture(map,uv).r.sub(64/255).mul(17)
  const turbulence=texture(atlas,xy.mul(.059).add(clock.mul(.015))).r
  const foam=depthNode.add(turbulence.mul(.97)).add(clock.mul(.95).add(xy.x.mul(.51)).sin().mul(.18))
  const shoal=uniform(new T.Color([0,0,0xa4d3d9,0x4e9a99,0,0,0x2bcdba][id]))
  const deep=uniform(new T.Color([0,0,0x698fa9,0x224957,0,0,0x007e98][id]))
  const surface=blend(shoal,deep,depthNode.mul(.14).clamp(0,1))
  const swell=texture(atlas,xy.mul(vec2(.017,.044)).add(clock.mul(vec2(.008,-.011)))).r
  const crest=foam.smoothstep(.19,.62).mul(float(1).sub(foam.smoothstep(.63,1.22)))
  mat.colorNode=blend(surface,vec3(.78,.92,.93),crest.mul(id===3?.12:.64))
  mat.colorNode=mat.colorNode.mul(swell.mul(.5).add(.61))
  mat.roughnessNode=swell.mul(.19).add(id===2?.23:.065).add(crest.mul(.26))
  if(id===6){
    // Sunlight scattered back through clear turquoise water remains visible
    // even where the viewing angle is close to parallel to the surface.
    mat.emissiveNode=surface.mul(turbulence.mul(.14).add(.1))
    mat.normalScale.set(.76,.92)
  }
  water.material=mat;base.dispose()
}

export function terrain(scene,track,q,rng){
  const {id,length,width}=track,box=new T.Box3(),sea=[2,3,6].includes(id)
  const points=[]
  for(let d=0;d<length;d+=4){
    const p=track.sample(d)
    points.push(p.pos);box.expandByPoint(p.pos)
    for(const f of track.forks)if(d>=f.start&&d<=f.end)points.push(track.sample(d,f.offset(d)).pos)
  }
  const tree=buildTree(points)
  const waterLine=box.min.y-(id===3?.84:5)
  const center=box.getCenter(new T.Vector3())
  let water
  if(sea){
    water=new T.Mesh(new T.PlaneGeometry(box.max.x-box.min.x+2400,box.max.z-box.min.z+2400),waterMaterial(id,rng))
    water.rotation.x=-Math.PI/2
    water.position.copy(center);water.position.y=waterLine
    scene.add(water)
  }
  const colors=palettes[id].map(n=>new T.Color(n))
  const snow=new T.Color(0xe0f2fa),sand=new T.Color(0xd4b681)
  const cell=[11,8,6][q],pad=240
  const x0=box.min.x-pad,z0=box.min.z-pad
  const nx=Math.ceil((box.max.x-x0+pad)/cell)+1,nz=Math.ceil((box.max.z-z0+pad)/cell)+1
  const heights=new Float32Array(nx*nz),gaps=new Float32Array(nx*nz)
  const col=new Float32Array(nx*nz*3),best={dist:0,y:0}
  const atlas=rockMap(q,id),clock=uniform(0)
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
    const X=x0+x*cell,Z=z0+z*cell,i=z*nx+x
    best.dist=Infinity;nearest(tree,X,Z,best)
    const gap=gaps[i]=Math.sqrt(best.dist)-width/2
    const level=best.y-1.15-.04*cell
    const land=fade(cell+1,67,gap)
    let y=level
    if(sea){
      const bank=id===3?0:noise(X*.026,Z*.026)*9+noise(X*.119,Z*.119)*2.2
      const coast=id===3?fade(-4,6,gap):fade(7,29,gap+bank*fade(7,28,gap))
      y=mix(level,waterLine-(id===3?3:7)+noise(X*.015,Z*.015)*1.5,coast)
      if(id!==3&&land>0){
        const amount=noise((X+183)*.006,(Z+26)*.006)
        const shore=fade(.01,.62,amount+.22*noise(X*.018,Z*.018))
        const hill=(id===6?64:93)*(.09+.91*ridge(X,Z))
        if(id===6){
          // Above the beach the hills join into a broad ridge under the pass.
          const ridgeLand=level+land*(hill*(.56+shore*.64)-12)
          const bay=fade(4,40,X)*(1-fade(360,630,Math.abs(Z+255)))
          y=mix(y+hill*shore*land*(1-bay),ridgeLand,fade(6,44,level))
        }else y+=hill*shore*land
      }
    }else if(land>0&&id!==0){
      const detail=ridge(X,Z)
      const strength=[0,26,0,0,10,12,0,43][id]
      const section=noise(X*.004+1.57,Z*.004)
      y+=land*strength*(detail*.97+section*.55-(id===7?.09:.27))
    }
    if(id===6){
      const river=(1-fade(119,145,Math.abs(Z+226)))*(1-fade(135,185,Math.abs(X+34)))
      y=mix(y,waterLine-6,river)
    }
    if(id===7){
      const plaza=(1-fade(67,99,Math.abs(X)))*(1-fade(99,138,Math.abs(Z+223)))
      y=mix(y,-1.77,plaza)
    }
    if(id===0){
      const river=1-fade(136,156,Math.abs(Z+265))
      // Keep the submerged road clear while the land above the tunnel stays level.
      const cut=1-fade(14,42,Math.abs(X-1158))
      y=Math.min(-1.65,level*cut-1.65,mix(-1.65,-13,river))
    }
    heights[i]=y
  }
  // Smooth the base where different road elevations meet, preserving a
  // clear shoulder below the entire carriageway at every quality preset.
  const src=heights.slice()
  for(let z=1;z<nz-1;z++)for(let x=1;x<nx-1;x++){
    const i=z*nx+x
    const avg=(src[i-1]+src[i+1]+src[i-nx]+src[i+nx])*.25
    heights[i]=mix(src[i],avg,fade(9,36,gaps[i])*.44)
  }
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){
    const X=x0+x*cell,Z=z0+z*cell,i=z*nx+x,y=heights[i]
    const gx=(heights[x?i-1:i]-heights[x<nx-1?i+1:i])/(2*cell)
    const gz=(heights[z?i-nx:i]-heights[z<nz-1?i+nx:i])/(2*cell)
    const slope=Math.hypot(gx,gz)
    const n=noise(X*.035,Z*.035)+.45*noise(X*.12,Z*.12)
    const color=colors[0].clone().lerp(colors[1],clamp(.51+n*.42+rng()*.14))
    color.lerp(colors[2],fade(.35,1.06,slope+n*.22))
    if(id===6)color.lerp(sand,(1-fade(.4,4,y-waterLine))*(1-fade(.35,.9,slope)))
    if(id===2){
      const line=17
      color.lerp(snow,fade(line-14,line+9,y+n*14)*(1-fade(1.1,2.45,slope)*.88))
    }
    const depression=(heights[i-1]??y)+(heights[i+1]??y)+(heights[i-nx]??y)+(heights[i+nx]??y)-4*y
    const ao=(.79+.21/(1+slope*.76))*(1-.28*fade(0,cell*1.4,depression))
    color.multiplyScalar(ao*(.91+rng()*.19)).toArray(col,i*3)
  }
  // Neighbouring tiles share identical height samples and border normals.
  // Frustum and fog culling no longer draw the entire city in each reflection.
  const land=landMaterial(q,id,atlas,false),tiles=[]
  const stride=Math.ceil(240/cell)
  for(let z=0;z<nz-1;z+=stride)for(let x=0;x<nx-1;x+=stride){
    const w=Math.min(nx-1-x,stride),h=Math.min(nz-1-z,stride)
    const pos=[],rgb=[],idx=[],norm=[]
    for(let j=0;j<=h;j++)for(let k=0;k<=w;k++){
      const a=x+k,b=z+j,i=b*nx+a,v=j*(w+1)+k
      pos.push(x0+a*cell,heights[i],z0+b*cell)
      rgb.push(col[i*3],col[i*3+1],col[i*3+2])
      norm.push(heights[a?i-1:i]-heights[a<nx-1?i+1:i],2*cell,heights[b?i-nx:i]-heights[b<nz-1?i+nx:i])
      if(k&&j)idx.push(v-w-2,v-1,v,v-w-2,v,v-w-1)
    }
    const tile=make(scene,pos,rgb,idx,land)
    tile.geometry.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
    tile.geometry.normalizeNormals()
    tiles.push({tile,x:x0+(x+w*.5)*cell,z:z0+(z+h*.5)*cell})
  }
  if(id===0){
    water=new T.Mesh(new T.PlaneGeometry(4400,306),waterMaterial(id,rng))
    const base=water.material
    const river=new T.MeshStandardNodeMaterial({color:0x103543,normalMap:base.normalMap,
      normalScale:base.normalScale,roughness:.23,metalness:.28})
    // Intersect the reflected sightline with the embankment lights at z=-407.
    // Long broken streaks fade as the viewer moves away from the north bank.
    const xy=positionWorld.xz,view=xy.sub(cameraPosition.xz)
    const noise=texture(atlas,xy.mul(vec2(.22,.83)).add(clock.mul(vec2(.02,.19)))).g
    const reach=xy.y.add(407).max(0)
    const source=xy.x.add(view.x.mul(reach).div(view.y.negate().max(1)))
    const band=source.abs().sub(28).add(noise.sub(.5).mul(reach.mul(.27).add(1))).mul(Math.PI/9).cos().max(0).pow(26)
    const glints=band.mul(reach.mul(-.025).exp()).mul(noise).mul(view.y.negate().smoothstep(0,6))
    river.emissiveNode=vec3(1,.52,.18).mul(glints)
    water.material=river;base.dispose()
    water.material.normalMap.repeat.set(177,23)
    water.rotation.x=-Math.PI/2
    water.position.set(500,-5,-265)
    scene.add(water)
  }
  if(sea)shoreline(water,heights,nx,nz,cell,waterLine,x0,z0,id,clock,atlas)
  if(water&&q>0&&(id===3||id===6||id===0&&q===2)){
    const reflection=reflector({resolutionScale:q===2?.5:.33,generateMipmaps:true,bounces:false})
    water.add(reflection.target)
    const mat=water.material
    const ripple=texture(atlas,positionWorld.xz.mul(.12).add(clock.mul(.04))).r.sub(.65)
    reflection.uvNode=reflection.uvNode.add(vec2(ripple.mul(.006),ripple.mul(.043)))
    const grazing=cameraPosition.sub(positionWorld).normalize().y.abs().oneMinus().pow(5)
    const shine=reflection.level(1.4).rgb.mul(grazing.mul(.63).add(.075))
    mat.emissiveNode=mat.emissiveNode?mat.emissiveNode.add(shine):shine
    mat.addEventListener('dispose',()=>reflection.dispose())
  }
  function ground(X,Z){
    const u=clamp((X-x0)/cell,0,nx-1.01),v=clamp((Z-z0)/cell,0,nz-1.01)
    const i=Math.floor(u)+Math.floor(v)*nx,px=u%1,pz=v%1
    // Exact interpolation of each mesh triangle anchors trees and debris.
    const a=heights[i],b=heights[i+1],c=heights[i+nx],d=heights[i+nx+1]
    return px>pz?a+(b-a)*px+(d-b)*pz:a+(c-a)*pz+(d-c)*px
  }

  // The silhouette varies continuously in azimuth. Radius always grows from
  // foot to crest, so sharp ravines cannot fold the ring over itself.
  let mountains
  if([1,2,4,5,6,7].includes(id)){
    const verts=[],rgb=[],indices=[]
    const n=[324,576,864][q],sub=[12,22,34][q]
    const h=[0,122,185,0,61,48,106,137][id],ice=id===2
    const shade=new T.Color(ice?0x516171:0x8498ab)
    for(let i=0;i<=n;i++){
      const a=i/n*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a)
      const X=dx*493+id*140,Z=dz*493+id*63
      const mass=clamp(.55+.37*noise(X*.005,Z*.005)+.16*noise(X*.012,Z*.012))
      const crest=id===7?h*(.33+.47*mass+.16*ridge(X,Z)+.036*noise(X*.096,Z*.096)):
        h*(.17+.54*mass+.46*ridge(X,Z)+.058*noise(X*.089,Z*.089))
      const outer=486+noise(X*.008,Z*.008)*48
      for(let j=0;j<=sub;j++){
        const t=j/sub,r=mix(178,outer,t)
        const b=ridge(dx*r+id*140,dz*r+id*63)
        const gully=(b-.48)*Math.sin(t*Math.PI)
        const ravine=1-Math.abs(noise(X*.036+t*1.71,Z*.036+t*.77))
        const y=mix(-118,crest,t**1.36)+h*(gully*.72+(id===7?.043:.115)*(ravine**3-.4)*t)
        verts.push(dx*r,y,dz*r)
        const c=colors[2].clone().lerp(shade,clamp(.19+b*.41))
        if(id===6||id===7)c.lerp(colors[1],.72*(1-fade(.32,.81,y/h)))
        c.multiplyScalar(.79+.31*ravine)
        if(ice)c.lerp(snow,fade(.39,.72,y/h+(b-.45)*.49+.14*noise(X*.052,r*.05)))
        c.multiplyScalar(.68+.55*b).toArray(rgb,(i*(sub+1)+j)*3)
        const k=i*(sub+1)+j
        if(j&&i)indices.push(k-sub-2,k-1,k,k-sub-2,k,k-sub-1)
      }
    }
    mountains=make(scene,verts,rgb,indices,landMaterial(q,id,atlas,true))
    mountains.layers.enable(2)
    mountains.receiveShadow=false
  }
  return {ground,waterLine,atlas,update(t,camera){
    for(const {tile,x,z} of tiles)tile.visible=(x-camera.position.x)**2+(z-camera.position.z)**2<([780,1040,1340][q])**2
    if(mountains){
      mountains.position.x=mix(center.x,camera.position.x,.989)
      mountains.position.z=mix(center.z,camera.position.z,.989)
      mountains.position.y=camera.position.y*.74
    }
    clock.value=t
    if(water&&id!==2)water.material.normalMap.offset.set(t*.016,t*.028)
    if(id===0)water.visible=camera.position.y>-5&&Math.abs(camera.position.z+265)<670
  }}
}
