import test from 'node:test'
import assert from 'node:assert/strict'
import {fpsLimits,fpsSetting,cityResolution,framePacer,recommendFPS,performanceHint,pixelRatio,qualitySetting,detailLevel,ultraLow} from '../src/framePacing.js'

test('Ultra Low uses the no-post detail path and preserves existing save slots',()=>{
 for(const q of [0,1,2])assert.equal(detailLevel(qualitySetting(q)),q)
 assert.equal(qualitySetting(-1),ultraLow)
 assert.equal(detailLevel(ultraLow),0)
 for(const bad of [undefined,NaN,'-1',3,-2,null])assert.equal(qualitySetting(bad),1)
})

test('Ultra Low stays below Performance in both orientations and respects slower frame caps',()=>{
 for(const [w,h] of [[1280,720],[1920,1080],[1080,1920],[3840,2160],[390,844]]){
  const ratio=pixelRatio(ultraLow,w,2,h)
  assert.ok(ratio<pixelRatio(0,w,2,h))
  assert.ok(ratio*Math.max(w,h)<=960)
 }
 const adjust=cityResolution()
 for(let n=0;n<8;n++)assert.equal(adjust(1000/30,30,ultraLow,1),1)
})

test('performance limits the long edge without reducing the other presets',()=>{
 for(const [width,height] of [[1920,1080],[1080,1920],[3840,2160]]){
  assert.equal(Math.max(width,height)*pixelRatio(0,width,2,height),1280)
 }
 assert.equal(pixelRatio(0,1280,1,720),.77)
 assert.equal(pixelRatio(1,1920,2,1080),1)
 assert.equal(pixelRatio(2,1280,2,720),1.55)
})

test('frame caps handle display refresh, uneven ratios and timestamp rounding',()=>{
 for(const hz of [60,90,120,144,165,240])for(const cap of fpsLimits.slice(1)){
  const timer=framePacer()
  let count=0,elapsed=0
  for(let n=0;n<5*hz;n++){
   const dt=timer.sample(Math.round(n*10000/hz)*.1,1/hz,cap)
   if(dt!==null){count++;elapsed+=dt}
  }
  const rate=Math.min(hz,cap||hz)
  assert.ok(Math.abs(count-5*rate)<=1,[hz,cap,count])
  assert.ok(Math.abs(elapsed-5)<1/rate+.001,[hz,cap,elapsed])
 }
})

test('cap changes, stalls and pauses do not leave a backlog of draws',()=>{
 const timer=framePacer()
 assert.equal(timer.sample(0,.01,30),.01)
 assert.equal(timer.sample(10,.01,30),null)
 assert.equal(timer.sample(20,.01,60),.02)
 assert.equal(timer.sample(900,1,60),.1)
 assert.equal(timer.sample(901,.001,60),null)
 timer.reset()
 assert.equal(timer.sample(902,.001,60),.001)
 assert.equal(timer.sample(903,.001,0),.001)
})

test('only sustained unrestricted samples adjust the automatic limit',()=>{
 const observe=performanceHint()
 for(const cap of [30,45])for(let i=0;i<6;i++)assert.equal(observe(33,cap),undefined)
 for(const ms of [17,66,17])assert.equal(observe(ms,60),undefined)
 for(const ms of [25,27])assert.equal(observe(ms,60),undefined)
 assert.equal(observe(29,60),30)
 for(const ms of [16,17])assert.equal(observe(ms,0),undefined)
 assert.equal(observe(16,0),60)
})

test('city load reduces resolution only after sustained pressure and recovers slowly',()=>{
 for(const [quality,min] of [[ultraLow,.76],[0,1],[1,.76],[2,.84]]){
  const regulate=cityResolution()
  let scale=1
  for(const ms of [40,17,28,16])assert.equal(regulate(ms,60,quality,scale),1)
  for(let n=0;n<12;n++)scale=regulate(28,60,quality,scale)
  assert.equal(scale,min)
  for(let n=0;n<5;n++)assert.equal(regulate(17,60,quality,scale),min)
  for(let n=0;n<20;n++)scale=regulate(17,60,quality,scale)
  assert.equal(scale,1)
 }
 const regulate=cityResolution()
 for(const cap of [30,45])for(let n=0;n<4;n++)assert.equal(regulate(1000/cap,cap,2,1),1)
})

test('recommendation respects device limits, render size, quality and invalid saves',()=>{
 const pc={cores:12,memory:8,width:1920,height:1080,dpr:1.5}
 assert.equal(recommendFPS(1,pc),60)
 assert.equal(recommendFPS(2,pc),30)
 for(const cfg of [{cores:4},{memory:2},{software:true}])assert.equal(recommendFPS(1,{...pc,...cfg}),30)
 assert.equal(recommendFPS(1,{...pc,memory:undefined}),60)
 for(const value of [undefined,null,'30',-2,1,NaN,1000])assert.equal(fpsSetting(value),-1)
 for(const value of fpsLimits)assert.equal(fpsSetting(value),value)
})
