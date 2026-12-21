// Keep first-use pipeline compilation, uploads and the initial shadow / mirror
// passes behind the opaque loading screen. Never wait during a live race.
export async function finishLoadFrame(renderer,yieldFrame=true){
 const {device,gl}=renderer.backend
 if(device)await device.queue.onSubmittedWorkDone()
 else if(gl){
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(fence){
   try{
    gl.flush()
    while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){
     await new Promise(resolve=>setTimeout(resolve,8))
    }
   }finally{gl.deleteSync(fence)}
  }
 }
 if(yieldFrame&&!document.hidden)await new Promise(resolve=>requestAnimationFrame(resolve))
}

// Use the actual race render targets, formats, lights and post-processing.
// Empty particle buffers need one primitive to request a pipeline. No fake
// accident, damage, audio event or physics tick is sent to the race.
export function drawStandby(scene,draw){
 const changed=[]
 try{
  scene.traverse(o=>{
   if(!o.userData.standby||o.visible)return
   const g=o.geometry
   changed.push([o,g.drawRange.count,o.count])
   o.visible=true
   if(o.isInstancedMesh)o.count=1
   else if(!g.drawRange.count)g.setDrawRange(0,6)
  })
  draw()
 }finally{
  for(const [o,range,count] of changed){
   o.visible=false
   if(o.isInstancedMesh)o.count=count
   else o.geometry.setDrawRange(0,range)
  }
 }
}
