import {tr} from './i18n.js'
import {loadingTracks,intro,barsDuration} from './loadingTracks.js'

// Decode once per song. Crossfade the pre-roll into the end of the eighth
// bar so the next sample is continuous and successive loops stay on beat.
function prepare(buffer,song){
 const from=Math.round(intro*buffer.sampleRate)
 const end=from+Math.round(barsDuration(song)*buffer.sampleRate)
 const fade=Math.round(.025*buffer.sampleRate)
 if(end>buffer.length)throw Error('Music clip is incomplete')
 for(let ch=0;ch<buffer.numberOfChannels;ch++){
  const data=buffer.getChannelData(ch)
  for(let i=0;i<fade;i++){
   const weight=.5-.5*Math.cos(Math.PI*i/(fade-1))
   data[end-fade+i]=data[end-fade+i]*(1-weight)+data[from-fade+i]*weight
  }
 }
 return {buffer,loopStart:from/buffer.sampleRate,loopEnd:end/buffer.sampleRate}
}

export function loadingMusic(audio,defaults,button){
 let settings=defaults
 let current,quiet=false,next=0
 const clips=new Map()
 const enabled=mix=>!mix.muted&&mix.masterVolume>0&&mix.musicVolume>0
 const volume=()=>.28*settings.masterVolume*settings.musicVolume/10000
 const selected=()=>loadingTracks.find(song=>song.id===settings.loadingSong)
 function label(){
  if(!current)return
  const {source,preview,song}=current
  const playing=!!source&&audio.ctx.state==='running'&&(preview||!quiet)
  if(preview){
   preview.setAttribute('aria-pressed',String(!!playing))
   preview.textContent=playing?'■  '+tr('Dừng'):'…'
   return
  }
  button.setAttribute('aria-pressed',String(!!playing))
  button.textContent='♫  '+tr(playing?'Tắt nhạc':'Bật nhạc')
  button.dataset.track=song.title+' · '+song.artist
 }
 function stop(){
  const track=current
  current=null
  button.hidden=true
  button.onclick=null
  if(!track)return
  const ctx=audio.ctx
  ctx.removeEventListener('statechange',label)
  if(track.preview){
   track.preview.textContent='▶  '+tr('Nghe thử')
   track.preview.setAttribute('aria-pressed','false')
  }
  if(!track.source)return
  const now=ctx.currentTime
  if(ctx.state==='running'){
   track.level.gain.setTargetAtTime(0,now,.042)
   track.source.stop(now+.26)
  }else track.source.stop()
 }
 function play(preview,mix=defaults){
  stop()
  settings=mix
  if(!globalThis.AudioContext||settings.muted||!settings.masterVolume)return
  const ctx=audio.ctx??=new AudioContext({latencyHint:'interactive'})
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  if(!enabled(settings))return
  const pinned=selected(),song=pinned??loadingTracks[next]
  const track=current={preview,song}
  ctx.addEventListener('statechange',label)
  label()
  if(!preview){
   button.hidden=false
   button.onclick=()=>{
    quiet=ctx.state==='running'&&!quiet&&!!track.source
    if(!quiet)ctx.resume().catch(()=>{})
    track.level?.gain.setTargetAtTime(quiet?0:volume(),ctx.currentTime,.02)
    label()
   }
  }
  if(!clips.has(song.id)){
   const clip=fetch('/audio/'+song.id+'.mp3').then(r=>{
    if(!r.ok)throw Error('Loading music unavailable')
    return r.arrayBuffer()
   }).then(data=>ctx.decodeAudioData(data)).then(buffer=>prepare(buffer,song))
   clips.set(song.id,clip)
  }
  clips.get(song.id).then(({buffer,loopStart,loopEnd})=>{
   if(current!==track)return
   track.level=ctx.createGain()
   track.level.gain.value=0
   track.level.connect(ctx.destination)
   const source=track.source=ctx.createBufferSource()
   source.buffer=buffer
   source.loop=true
   source.loopStart=loopStart
   source.loopEnd=loopEnd
   source.connect(track.level)
   source.onended=()=>{source.disconnect();track.level.disconnect()}
   source.start(0,loopStart)
   if(!pinned&&!preview)next=(next+1)%loadingTracks.length
   if(preview||!quiet)track.level.gain.setTargetAtTime(volume(),ctx.currentTime,.012)
   label()
  }).catch(()=>{
   clips.delete(song.id)
   if(current!==track)return
   stop()
   if(preview)preview.textContent=tr('Thử lại')
  })
 }
 function refreshPreview(preview,mix=defaults){
  preview.disabled=!enabled(mix)||!globalThis.AudioContext
  if(current?.preview!==preview)return
  if(preview.disabled)stop()
  else current.level?.gain.setTargetAtTime(volume(),audio.ctx.currentTime,.02)
 }
 return {start:()=>play(null),stop,refreshPreview,
  preview:(button,mix)=>current?.preview===button?stop():play(button,mix)}
}
