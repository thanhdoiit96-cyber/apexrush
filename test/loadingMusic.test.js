import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {loadingMusic} from '../src/loadingMusic.js'

test('loading loop respects audio settings, button, cancellation and race handoff',async t=>{
 const audioFiles=new Map()
 for(const id of ['racing','carbon-fiber']){
  const data=await readFile(new URL('../public/audio/'+id+'.mp3',import.meta.url))
  assert.equal(data.readUInt16BE(),0xfffa)
  assert.ok(data.length>500000&&data.length<800000)
  audioFiles.set('/audio/'+id+'.mp3',data)
 }
 const sources=[],levels=[]
 let requests=0
 class Context extends EventTarget{
  currentTime=1
  state='suspended'
  async resume(){this.state='running'}
  async decodeAudioData(bytes){
   assert.ok(bytes)
   return {numberOfChannels:2,length:23000,sampleRate:1000,getChannelData:()=>new Float32Array(23000)}
  }
  createGain(){
   return {connect(){},disconnect(){},gain:{setTargetAtTime(v){levels.push(v)}}}
  }
  createBufferSource(){
   return {connect(){},disconnect(){},start(when,offset){this.offset=offset;sources.push(this)},stop(time){this.stopped=time}}
  }
 }
 const original=globalThis.AudioContext
 t.after(()=>{if(original)globalThis.AudioContext=original
              else delete globalThis.AudioContext})
 globalThis.AudioContext=Context
 t.mock.method(globalThis,'fetch',async url=>{
  requests++
  return {ok:audioFiles.has(url),arrayBuffer:async()=>audioFiles.get(url)}
 })
 const button={dataset:{},setAttribute(k,v){this[k]=v}}
 const settings={masterVolume:75,musicVolume:50,muted:true}
 const score=loadingMusic({},settings,button)
 score.start()
 assert.ok(button.hidden)
 settings.muted=false
 settings.musicVolume=0
 score.start()
 assert.equal(requests,0)
 settings.musicVolume=50
 score.start()
 score.stop()
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(sources.length,0)
 score.start()
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(requests,1)
 assert.equal(sources.length,1)
 assert.ok(sources[0].loop)
 assert.equal(button['aria-pressed'],'true')
 button.onclick()
 assert.equal(levels.at(-1),0)
 button.onclick()
 assert.ok(Math.abs(levels.at(-1)-.105)<1e-6)
 score.stop()
 assert.ok(button.hidden)
 assert.equal(levels.at(-1),0)
 assert.ok(sources[0].stopped>1&&sources[0].stopped<1.5)
 const tick=()=>new Promise(resolve=>setImmediate(resolve))
 const preview={setAttribute:button.setAttribute}
 settings.loadingSong='racing'
 score.preview(preview)
 await tick()
 assert.equal(preview['aria-pressed'],'true')
 settings.masterVolume=0
 score.refreshPreview(preview)
 assert.ok(preview.disabled)
 assert.ok(sources[1].stopped)
 settings.masterVolume=75
 settings.loadingSong='auto'
 for(let i=0;i<2;i++){
  score.start()
  await tick()
  score.stop()
 }
 settings.loadingSong='carbon-fiber'
 for(let i=0;i<2;i++){
  score.start()
  await tick()
  score.stop()
 }
 assert.deepEqual(sources.map(s=>Math.round((s.loopEnd-s.loopStart)*1000)),[19200,19200,21818,19200,21818,21818])
 assert.ok(sources.every(s=>s.offset===s.loopStart))
 assert.equal(requests,2)
})
