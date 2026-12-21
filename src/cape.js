import * as T from 'three/webgpu'

// Service roads cross the raceway between forks, jumps and breakaway rails.
// Both approaches need a clear corridor, including past the next bend.
const stations=[1097,1819,3149,3605,4745,5391,7405,8431]
const landing=1.6,deck=10,span=22,foot=104
const sides=[-1,1]

export function capeCrossings(track){
  return stations.map(d=>{
    const {pos,right}=track.sample(d)
    return {d,pos,right,occupied(p,radius){
      const dx=p.x-pos.x,dz=p.z-pos.z
      return Math.abs(dx*right.x+dz*right.z)<foot+24+radius&&
             Math.abs(dx*right.z-dz*right.x)<9+radius
    }}
  })
}

// Grade the approaches and service yards before the terrain tiles are built.
// Keep the original shoulder beneath the elevated span.
export function gradeCrossings(crossings,{heights,gaps,x0,z0,nx,nz,cell}){
  for(const {pos,right} of crossings){
    const cx=(pos.x-x0)/cell,cz=(pos.z-z0)/cell,r=175/cell
    for(let z=Math.max(0,Math.ceil(cz-r));z<=Math.min(nz-1,cz+r);z++)
    for(let x=Math.max(0,Math.ceil(cx-r));x<=Math.min(nx-1,cx+r);x++){
      const dx=(x-cx)*cell,dz=(z-cz)*cell,i=z*nx+x
      const along=Math.abs(dx*right.x+dz*right.z)
      const across=Math.abs(dx*right.z-dz*right.x)
      const weight=T.MathUtils.smoothstep(gaps[i],12,28)*
        (1-T.MathUtils.smoothstep(across,24,46))*(1-T.MathUtils.smoothstep(along,148,168))
      heights[i]=T.MathUtils.lerp(heights[i],pos.y+landing,weight)
    }
  }
}

export function capeBridges({frame,block,neon,groundMap}){
  for(const {d,pos,right} of groundMap.crossings){
    frame(d,0)
    // Each section is defined by the endpoints of its asphalt surface.
    function section(a,y,b,h){
      const length=Math.hypot(b-a,h-y),angle=Math.atan2(h-y,b-a)
      function strip(color,offset,z,thickness,width,draw=block){
        draw(color,(a+b)/2-offset*Math.sin(angle),(y+h)/2+offset*Math.cos(angle),z,
          length+.12,thickness,width,0,0,angle)
      }
      strip(0x84909b,-.68,0,1.1,10)
      strip(0x3a424c,-.08,0,.16,9.6)
      strip(0xfabe47,.016,0,.032,.15)
      for(const z of sides){
        strip(0x354557,-1.45,z*3,.65,.62)
        strip(0xebe8df,.016,z*4,.032,.15)
        strip(0x526170,.42,z*4.76,1.1,.48)
        strip(0xffc25b,.72,z*5,.12,.09,neon)
      }
    }
    section(-span,deck,span,deck)
    for(const s of sides){
      const top=landing+.1
      if(s<0)section(-foot,top,-span,deck)
      else section(span,deck,foot,top)
      for(const x of [span,48,74,96]){
        const p=pos.clone().addScaledVector(right,s*x)
        const bottom=groundMap.ground(p.x,p.z)-pos.y-.65
        const y=T.MathUtils.lerp(deck,top,(x-span)/(foot-span))-1
        block(0x737f89,s*x,(y+bottom)/2,0,2.3,y-bottom,6)
        block(0xa1acb4,s*x,y-.62,0,3.4,1.25,9.6)
      }
      // The ramp runs into a paved loading apron and a roll-up door.
      block(0x555f6b,s*(foot+6),top-.34,0,12.3,.68,16)
      block(0xb9c7ce,s*(foot+17),top+3.5,0,12,8.4,17)
      block(0xe1e6e8,s*(foot+17),top+7.8,0,13,.45,18)
      block(0x374652,s*(foot+10.9),top+2.8,0,.25,5.6,10)
      neon(0xff983e,s*(foot+10.7),top+6.1,0,.25,.34,11)
    }
  }
}

// Keep the pipe outside the entire runout behind each breakaway rail.
// Ease out early enough that the elbows never cut across the shoulder.
export function pipeOffset(track,edge,d,s){
  let x=(edge(d-6,s)+2*edge(d,s)+edge(d+6,s))/4+5.6
  for(const rail of track.rails)if(rail.side===s){
    const gap=Math.max(rail.start-9-d,d-rail.end-45)
    x=Math.max(x,track.width/2+5.6+7*(1-T.MathUtils.smoothstep(gap,0,36)))
  }
  return x
}

const up=new T.Vector3(0,1,0)
export function pipePath(track,edge,ground,s,count){
  const path=Array.from({length:count},(_,i)=>{
    const d=i*track.length/count
    const {pos}=track.sample(d,s*pipeOffset(track,edge,d,s))
    pos.y=Math.max(pos.y+1.6,ground(pos.x,pos.z)+1.35)
    return {d,pos}
  })
  for(let i=0;i<count;i++){
    const tangent=path[(i+1)%count].pos.clone().sub(path[(i+count-1)%count].pos).normalize()
    const right=tangent.clone().cross(up).normalize()
    Object.assign(path[i],{right,vertical:right.clone().cross(tangent),back:tangent.negate()})
  }
  return path
}

// Sweep all four pipes through the same cross sections. Adjacent chunks
// share their end rings exactly, including the wrap back to the start.
function pipeChunk(paths,start,steps,detail){
  const vertices=[],normals=[],colors=[],indices=[]
  for(const [s,path] of paths){
    function sweep(x,y,r,n,tint){
      const color=new T.Color(tint)
      for(let i=0;i<=steps;i++){
        const {pos,right,vertical}=path[(start+i)%path.length]
        const first=vertices.length/3
        for(let j=0;j<n;j++){
          const a=j*Math.PI*2/n
          const normal=right.clone().multiplyScalar(Math.cos(a)).addScaledVector(vertical,Math.sin(a))
          const p=pos.clone().addScaledVector(right,x).addScaledVector(vertical,y).addScaledVector(normal,r)
          vertices.push(p.x,p.y,p.z)
          normals.push(normal.x,normal.y,normal.z)
          colors.push(color.r,color.g,color.b)
          if(i<steps){
            const u=first+j,v=first+(j+1)%n
            indices.push(u,u+n,v,v,u+n,v+n)
          }
        }
      }
    }
    sweep(0,0,.6,detail?12:8,0xb9c4d2)
    for(let j=0;j<3;j++)sweep(-s*.8,-.5+j*.26,.085,detail?6:4,j?0x848992:0xb64623)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  return geo
}

export function capePipes({group,track,quality,edge,frame,base,baseQ,groundMap,emit,block,beam,pole,steel,basic,ring,animated},ultra){
  const detail=quality>0&&!ultra,subdivisions=detail?4:3
  const chunks=Math.ceil(track.length/(16*13)),steps=16*subdivisions
  const paths=sides.map(s=>[s,pipePath(track,edge,groundMap.ground,s,chunks*steps)])
  const material=ultra?new T.MeshLambertMaterial({vertexColors:true}):
    new T.MeshStandardMaterial({vertexColors:true,roughness:.38,metalness:.48})
  const meshes=[]
  for(let i=0;i<chunks;i++){
    const mesh=new T.Mesh(pipeChunk(paths,i*steps,steps,detail),material)
    mesh.name='Cape pipelines'
    mesh.receiveShadow=true
    mesh.layers.enable(2)
    group.add(mesh)
    meshes.push(mesh)
  }
  const range=ultra?340:[480,680,840][quality],size=track.length/chunks
  function update(time,d){
    for(let i=0;i<chunks;i++){
      const dist=T.MathUtils.euclideanModulo(i*size-d,track.length)
      meshes[i].visible=dist<range||dist>track.length-size-145
    }
  }
  update(0,0)
  animated.push(update)
  const basis=new T.Matrix4()
  for(const [s,path] of paths)for(let i=0;i<path.length;i+=subdivisions){
    const {d,pos,right,vertical,back}=path[i]
    frame(d,0)
    base.copy(pos)
    const bottom=groundMap.ground(pos.x,pos.z)-pos.y-.3
    block(0x525e68,0,(bottom-.62)/2,0,1.1,-.62-bottom,.68)
    baseQ.setFromRotationMatrix(basis.makeBasis(right,vertical,back))
    block(0x384755,0,-.68,0,2,.23,.85)
    emit(pole,steel,0x384755,0,0,0,1.42,.26,1.42,Math.PI/2)
    emit(pole,basic,0xd98546,0,0,.26,1.23,.26,1.23,Math.PI/2)
    if(i%(4*subdivisions))continue
    const x=-s*1.18
    emit(ring,steel,0xf55c31,x,.25,0,.84,.84,.84,0,Math.PI/2,0,0)
    beam([x,.25,0],[0,.25,0],.13,0x4a5664,steel,0)
    for(let j=0;j<3;j++)beam([x,.25,0],[x,.25+.4*Math.cos(j*2.094),.4*Math.sin(j*2.094)],.045,0xd43320,steel,0)
  }
}
