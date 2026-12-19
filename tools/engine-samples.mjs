// Save the two original Wikimedia files listed in public/engine-credits.txt
// as tools/audio-sources/i6.opus and flat6.opus, then run this script with Node.
import {chromium} from 'playwright-core'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

const rate=24000
const out=new URL('../public/audio/',import.meta.url)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'msedge',headless:true})
try{
 const page=await browser.newPage()
 for(const [name,start,duration,fade] of [['i6',17.42,.76,.134],['flat6',4.76,1.35,.224]]){
  const input=await readFile(new URL('./audio-sources/'+name+'.opus',import.meta.url))
  const samples=await page.evaluate(async ({data,rate,start,duration,fade})=>{
   const ctx=new OfflineAudioContext(1,1,rate)
   const clip=await ctx.decodeAudioData(Uint8Array.from(atob(data),v=>v.charCodeAt(0)).buffer)
   const size=Math.round(duration*rate),overlap=Math.round(fade*rate)
   const pcm=new Float32Array(size+overlap)
   for(let c=0;c<clip.numberOfChannels;c++){
    const p=clip.getChannelData(c)
    for(let i=0;i<pcm.length;i++)pcm[i]+=p[Math.round(rate*start)+i]/clip.numberOfChannels
   }
   let dc=0,env=.04
   for(let i=0;i<pcm.length;i++){
    dc+=.011*(pcm[i]-dc)
    const s=pcm[i]-dc
    env+=.00065*(s*s-env)
    pcm[i]=Math.tanh(.32*s/Math.sqrt(.001+env))
   }
   // Search near the chosen length for the best match over the entire
   // transition. This avoids both clicks and a regular dip in exhaust level.
   let best=-Infinity,n
   for(let j=size-680;j<=size;j++){
    let dot=0,sum=0
    for(let i=0;i<overlap;i+=3){
     const a=pcm[i],b=pcm[i+j]
     dot+=a*b
     sum+=a*a+b*b
    }
    const score=2*dot/sum
    if(score>best){best=score;n=j}
   }
   for(let i=0;i<overlap;i++){
    const x=.5-.5*Math.cos(Math.PI*i/overlap)
    pcm[i]=(pcm[i]*x+pcm[i+n]*(1-x))/Math.sqrt(1-2*x*(1-x)*(1-best))
   }
   return Array.from(pcm.subarray(0,n))
  },{data:input.toString('base64'),rate,start,duration,fade})
  assert.ok(samples.length>rate*.6&&samples.every(Number.isFinite))
  const bytes=samples.length*2,file=Buffer.alloc(44+bytes)
  file.write('RIFF',0);file.writeUInt32LE(36+bytes,4);file.write('WAVEfmt ',8)
  file.writeUInt32LE(16,16);file.writeUInt16LE(1,20);file.writeUInt16LE(1,22)
  file.writeUInt32LE(rate,24);file.writeUInt32LE(rate*2,28)
  file.writeUInt16LE(2,32);file.writeUInt16LE(16,34)
  file.write('data',36);file.writeUInt32LE(bytes,40)
  samples.forEach((s,i)=>file.writeInt16LE(Math.round(Math.max(-1,Math.min(1,s))*32767),44+2*i))
  await writeFile(new URL(name+'.wav',out),file)
  console.log(name,file.length)
 }
}finally{await browser.close()}
