import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import {createTrack} from '../src/tracks.js'
import {terrain} from '../src/worldTerrain.js'
import {capeBridges,capePipes,pipeOffset} from '../src/cape.js'

const track=createTrack(4)
function edge(d,s){
  let x=track.width/2
  for(const f of track.forks)if(f.side===s&&d>=f.start&&d<=f.end)x=Math.max(x,Math.abs(f.offset(d))+f.width/2)
  return x
}

test('Cape pipes leave space for every fork and breakaway runout',()=>{
  for(const s of [-1,1])for(let d=0;d<track.length;d++){
    const runout=track.rails.some(r=>r.side===s&&d>=r.start-4&&d<=r.end+40)
    const gap=pipeOffset(track,edge,d,s)-edge(d,s)-(runout?8.9:0)
    assert.ok(gap>3,'pipe too close at '+d)
  }
})

test('all Cape pipeline meshes join at identical rings around the lap',()=>{
  const noop=()=>{}
  for(const quality of [0,2]){
    const group=new T.Group()
    capePipes({group,track,edge,quality,base:new T.Vector3(),baseQ:new T.Quaternion(),
      frame:noop,emit:noop,block:noop,beam:noop,groundMap:{ground:()=>-1},animated:[]},false)
    assert.ok(group.children.length>1)
    const seams=new Set()
    for(const {geometry} of group.children){
      // An interior edge has two faces. Any remaining boundary edge
      // must have an exact counterpart in another chunk.
      const p=geometry.attributes.position,idx=geometry.index.array,edges=new Set()
      for(let i=0;i<idx.length;i++){
        const a=idx[i],b=idx[i%3===2?i-2:i+1]
        const key=Math.min(a,b)*p.count+Math.max(a,b)
        if(!edges.delete(key))edges.add(key)
      }
      assert.ok(edges.size>0)
      const point=i=>[p.getX(i),p.getY(i),p.getZ(i)].join(',')
      for(const key of edges){
        const ends=[point(Math.floor(key/p.count)),point(key%p.count)].sort().join('/')
        if(!seams.delete(ends))seams.add(ends)
      }
    }
    assert.equal(seams.size,0)
  }
})

test('Cape service bridges descend continuously onto both yards on every terrain preset',()=>{
  for(const quality of [0,1,2]){
    const groundMap=terrain(new T.Group(),track,quality,()=>.5)
    assert.ok(groundMap.crossings.length>0)
    let road
    const roads=new Map()
    capeBridges({groundMap,neon:()=>{},frame(d){road=[];roads.set(d,road)},
      block(color,x,y,z,w,h,depth,rx,ry,angle=0){
        if(z===0&&depth>=9&&h<1){
          const mesh=new T.Mesh(new T.BoxGeometry(w,h,depth))
          mesh.position.set(x,y,z)
          mesh.rotation.z=angle
          mesh.updateMatrixWorld()
          road.push(mesh)
        }
      }
    })
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
    for(const {d,pos,right} of groundMap.crossings){
      for(const s of [-1,1])for(const z of [-4,0,4]){
        let last=Infinity
        for(let x=0;x<=114;x+=.5){
          ray.ray.origin.set(s*x,20,z)
          const hit=ray.intersectObjects(roads.get(d))[0]
          assert.ok(hit,'missing surface at bridge '+d+', x='+s*x)
          const y=hit.point.y
          const ground=groundMap.ground(pos.x+s*x*right.x-z*right.z,pos.z+s*x*right.z+z*right.x)-pos.y
          assert.ok(y>ground&&y<=last+.001&&(!x||last-y<.08))
          if(x<=track.width/2)assert.ok(y>=9)
          if(x===114)assert.ok(y-ground<.2)
          last=y
        }
      }
    }
  }
})
