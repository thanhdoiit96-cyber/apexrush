// -1 follows the local recommendation, 0 leaves pacing to the display.
export const fpsLimits=[-1,30,45,60,90,120,144,0]
export const fpsSetting=value=>fpsLimits.includes(value)?value:-1

// Existing saves use 0, 1 and 2. Only pass non-negative detail indices
// to the renderers, where 0 disables the expensive passes.
export const ultraLow=-1
export const qualitySetting=value=>[ultraLow,0,1,2].includes(value)?value:1
export const detailLevel=quality=>Math.max(0,quality)

// Seed the existing adaptive presets with the cost of two warmed chase
// frames. Ignore an isolated stall and leave headroom for moving traffic.
export function gridScale(quality,cap,samples){
 const budget=1000/Math.min(60,cap||60)
 const ms=Math.min(...samples)
 if(ms<=budget*1.12)return 1
 const floor=quality===2?.84:.76
 return Math.max(floor,Math.round(100*Math.sqrt(budget/ms))/100)
}

// Use the same render target dimensions as the race, not CSS resolution
// alone. Browsers may omit deviceMemory or round hardwareConcurrency.
export function pixelRatio(quality,width,dpr,height=0){
 // Limit bandwidth on high-DPI phones and integrated GPUs, including portrait.
 if(quality===ultraLow)return Math.min(dpr,.65,960/Math.max(width,height))
 if(quality===0)return Math.min(dpr,.77,1280/Math.max(width,height))
 return Math.min(dpr,quality===1?1:1.55,2200/width)
}

export function recommendFPS(quality,{width,height,dpr,cores,memory,software}){
 const pixels=width*height*pixelRatio(quality,width,dpr,height)**2
 if(software||cores<=4||memory<=4)return 30
 if(quality===2&&(cores<8||pixels>2_600_000))return 30
 return pixels>3_400_000?30:60
}

// Compare several sustained windows, never a single expensive frame.
// A manual 30/45 cap is not evidence of a slow device.
export function performanceHint(){
 let samples=0,slow=0,fast=0
 return (ms,cap)=>{
  if(cap&&cap<60){samples=slow=fast=0;return}
  samples++
  if(ms>22)slow++
  if(ms<18.5)fast++
  if(samples<3)return
  const result=slow===3?30:fast===3?60:undefined
  samples=slow=fast=0
  return result
 }
}

// In the rainy city, Ultra Low and capped Balanced, regulate pixel cost instead of letting the
// opening bridge lower the automatic cap for the rest of the session.
// Input is one sustained timing window. Recovery is slower than reduction
// because resizing also reallocates the mirror and post-processing buffers.
export function cityResolution(){
 let slow=0,fast=0
 return (ms,cap,quality,scale)=>{
  if(!quality)return scale
  const target=1000/Math.min(60,cap||60)
  slow=ms>target*1.32?slow+1:0
  fast=ms<target*1.08?fast+1:0
  if(slow>=2){
   slow=fast=0
   return Math.max(quality===2?.84:.76,scale-.08)
  }
  if(fast>=6){
   slow=fast=0
   return Math.min(1,scale+.08)
  }
  return scale
 }
}

// Skip draws only. Simulation, inputs and the online clock run on every
// browser tick. Keep fractional deadlines across uneven refresh intervals.
export function framePacer(){
 let next=null,previousLimit,elapsed=0
 return {
  reset(){next=null;elapsed=0},
  sample(now,dt,limit){
   elapsed+=dt
   if(limit>0){
    const interval=1000/limit
    if(next===null||limit!==previousLimit||now>=next+interval)next=now
    if(now+.5<next)return null
    next+=interval
   }else next=null
   previousLimit=limit
   const delta=Math.min(.1,elapsed)
   elapsed=0
   return delta
  }
 }
}
