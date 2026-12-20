// Run against a locally served ApexRush build with source modules (npm run dev).
// The probe observes every rendered stereo frame after the dynamics compressor.
import {courseCount} from '../src/career.js'
import { chromium } from 'playwright-core'
import { mkdir,writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const url = process.env.APEX_URL || 'http://127.0.0.1:5188'
const browser = await chromium.launch({channel:'msedge', headless:true})
const errors = []
try {
  const page = await browser.newPage()
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/__audio_test', route => route.fulfill({
    contentType:'text/html', body:'<button id="race">Race</button>'
  }))
  await page.goto(url + '/__audio_test')
  await page.evaluate(async () => {
    const [{AudioEngine}, {Race}, {createTrack}, {cars}, {createWorld}] =
      await Promise.all(['audio', 'race', 'tracks', 'cars', 'world'].map(f => import('/src/' + f + '.js')))
    document.getElementById('race').onclick = () => {
      const audio = new AudioEngine()
      audio.start(0, 0)
      window.test = {audio, Race, createTrack, cars, createWorld}
    }
  })
  await page.click('#race')
  const report = await page.evaluate(async courseCount => {
    const {audio: a, Race, createTrack, cars, createWorld} = window.test
    const ctx = a.ctx
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
    const js = `
      class Meter extends AudioWorkletProcessor {
        constructor() {
          super()
          this.reset()
          this.port.onmessage = () => {
            const {n,l,r,lr,peak,clips,invalid} = this
            this.port.postMessage({n,l,r,lr,peak,clips,invalid})
            this.reset()
          }
        }
        reset() { this.n=this.l=this.r=this.lr=this.peak=this.clips=this.invalid=0 }
        process([channels]) {
          const [left,right] = channels
          if (!left || !right) return true
          for(let i=0;i<left.length;i++) {
            const l=left[i],r=right[i],p=Math.max(Math.abs(l),Math.abs(r))
            if(!Number.isFinite(p)) { this.invalid++;continue }
            this.n++
            this.l+=l*l; this.r+=r*r; this.lr+=l*r
            this.peak=Math.max(this.peak,p)
            if(p>=1)this.clips++
          }
          return true
        }
      }
      registerProcessor('measure',Meter)
    `
    const src = URL.createObjectURL(new Blob([js], {type:'application/javascript'}))
    await ctx.audioWorklet.addModule(src)
    URL.revokeObjectURL(src)
    function meter(source) {
      const node = new AudioWorkletNode(ctx,'measure',{numberOfOutputs:0,channelCount:2,channelCountMode:'explicit'})
      source.connect(node)
      return {
        read() {
          return new Promise(resolve => {
            node.port.onmessage = ({data:d}) => {
              const round = x => +x.toFixed(6)
              resolve({frames:d.n, rmsL:round(Math.sqrt(d.l / d.n)), rmsR:round(Math.sqrt(d.r / d.n)),
                peak:round(d.peak), clips:d.clips, invalid:d.invalid,
                correlation:d.l && d.r ? round(d.lr / Math.sqrt(d.l * d.r)) : null})
            }
            node.port.postMessage(1)
          })
        },
        close() { source.disconnect(node); node.port.close() }
      }
    }
    const results = [], pools = []
    const report = {sampleRate:ctx.sampleRate, context:ctx.state, results}
    const mixer = [meter(a.output), meter(a.music), meter(a.effects)]
    a.beep(0)
    // The theme is prepared asynchronously. Wait for actual playback even
    // when a browser shader compilation competes for the CPU.
    for(let i=0;i<160&&!a.themePlaying;i++)await wait(50)
    if(!a.themePlaying)throw Error('Race theme was not scheduled')
    await wait(1200)
    report.channels = []
    for(const [masterVolume,musicVolume,effectsVolume] of [[100,100,0],[100,0,100],[0,100,100]]){
      a.setVolumes({masterVolume,musicVolume,effectsVolume})
      await wait(350)
      await Promise.all(mixer.map(m=>m.read()))
      await wait(340)
      const channels=await Promise.all(mixer.map(m=>m.read()))
      report.channels.push(channels.map(c=>c.peak))
    }
    mixer.forEach(m=>m.close())
    a.setVolumes({masterVolume:100,musicVolume:60,effectsVolume:100})
    a.start(0,0)
    for(let id=0;id<courseCount;id++) {
      const car = id % cars.length
      if (id) a.start(id,car)
      pools.push(a.sources)
      await a.sampleReady
      const race = new Race(createTrack(id), cars[car])
      const {track} = race
      // Build the same geometry-placement tables the race uses, no GPU draw.
      const world = createWorld({add() {}}, track, 0)
      const sites = track.audioSites.map(s => ({distance: Math.round(s.distance), offset: s.offset}))
      const player = race.cars[0]
      const m = meter(a.output)
      for(let i=0;i<60;i++)race.rev(1/120,true)
      a.update(.016,race,0)
      const gridRPM = Math.round(player.rpm)
      a.beep(0)
      let maxRPM = 0, topGear = 0, shifts = 0
      // Advance the real physics quickly, then exercise worst-case simultaneous
      // landing, nitro, contact and skid impulses through explicit test inputs.
      for(let i=0;i<60;i++) {
        for(let j=0;j<10;j++) race.step(1/120, {gas:i<53,steer:Math.sin(i*.28)*.33,
          nitro:i>17&&i<38,drift:i>38&&i<50,brake:i>=53})
        if(player.gear!==a.last.gear+1)shifts++
        a.update(1/12,race,world.inTunnel(player.distance))
        maxRPM=Math.max(maxRPM,player.rpm)
        topGear=Math.max(topGear,player.gear)
        if(i%2===0)await wait(9)
      }
      const driving = await m.read()
      const first = track.audioSites[0]?.distance ?? 88
      Object.assign(player,{distance:first-32,jump:true,stunt:true,height:2,vertical:-12,roll:1.8,hit:0,landing:0,nitro:false})
      a.update(.016,race,.5)
      await wait(335)
      const flight={motor:a.powertrain.gain.value,wind:a.wake.map(w=>w.level.value)}
      Object.assign(player,{distance:first,jump:false,height:0,stunt:false,hit:1,landing:1,nitro:true,
        offset:track.width*.5-1,frontSlip:.34,rearSlip:.52,speed:69,clutch:.42,throttle:1,brake:false,brakePressure:0,
        steer:.97,impactSpeed:24,impactSide:-1,drift:true,slip:1,springSpeed:[1.9,1.7,1,1.1]})
      a.update(.016,race,1)
      await wait(310)
      flight.resumed=a.powertrain.gain.value
      const stress = await m.read()
      a.update(.016,race,0)
      await wait(205)
      const tires = {gravel:a.gravel.level.value, spray:a.spray.level.value, rubber:a.rubber.level.value,
        pitch:a.rubber.rate.value, front:a.frontScrub.level.value, clutch:a.clutch.level.value}
      a.mute(true)
      await wait(235)
      await m.read()
      await wait(100)
      const muted = await m.read()
      a.mute(false)
      a.update(.016,race,0)
      await wait(170)
      const resumed = await m.read()
      m.close()
      results.push({id,car:cars[car].name, family:a.design.family,recording:a.recorded?.rate.value??0, impacts:a.impactCount,sites, maxRPM:Math.round(maxRPM), gridRPM, shifts, topGear, flight, tires, driving, stress, muted, resumed})
    }
    a.start(0,0)
    pools.push(a.sources)
    const race = new Race(createTrack(0),cars[0])
    const [p,bot] = race.cars
    const first = a.rivals[0]
    const probe = meter(first.panner)
    const direction = {}
    for (const [label,side] of [['left',-1],['right',1]]) {
      Object.assign(bot,{offset:side*5,speed:62,rpm:6850,distance:0,slip:.72,throttle:.9})
      a.update(1/60,race,0)
      await wait(320)
      await probe.read()
      await wait(320)
      direction[label] = await probe.read()
    }
    probe.close()
    report.direction = direction
    report.panners = [...a.rivals.map(v=>v.panner),a.site].map(p=>p.panningModel)
    p.offset = 4
    a.update(.016,race,1)
    await wait(420)
    report.tunnel = {leftDelayMs:a.walls[0].time.value*1000,rightDelayMs:a.walls[1].time.value*1000,returnGain:a.diffuse.gain.value}
    a.update(.016,race,0)
    await wait(420)
    report.open = {leftDelayMs:a.walls[0].time.value*1000,rightDelayMs:a.walls[1].time.value*1000,returnGain:a.diffuse.gain.value}
    const mix = meter(a.output)
    const wreckProbe = meter(first.panner)
    for (const c of race.cars) {
      Object.assign(c,{speed:0,distance:0,offset:c.id===0 ? 0 : c.id%2 ? -4.1 : 4.1})
      race.wreckCar(c,c.id%2?-1:1,1)
    }
    a.update(.016,race,1)
    const oneShots = a.wrecks.map(w=>w.explosion)
    for(let n=0;n<7;n++) {
      race.step(.02,{})
      a.update(.02,race,1)
      await wait(25)
    }
    const once = a.wrecks.every((w,i)=>w.explosion && w.explosion===oneShots[i])
    const blast = await mix.read()
    for (const c of race.cars)c.wreck.age=1.8
    a.update(.016,race,1)
    await wait(2070)
    await wreckProbe.read()
    const fireLevels = a.wrecks.map(w=>w.fire.level.value)
    await wait(190)
    const fire = await wreckProbe.read()
    for (const c of race.cars)race.recover(c)
    a.update(.016,race,0)
    await wait(315)
    const cool = a.wrecks.map(w=>w.fire.level.value)
    report.wrecks = {once,blast,fireLevels,fire,cool,tail:await mix.read()}
    wreckProbe.close()
    race.finished=true
    Object.assign(p,{speed:62,gear:4,rpm:6800})
    const precomputed=a.scores.size
    const before=performance.now()
    a.finish(1)
    const startCostMs=performance.now()-before
    const music=meter(a.music)
    const fanfare=a.fanfare
    a.finish(1)
    const unique=fanfare===a.fanfare
    const duration=fanfare.buffer.duration
    await wait(210)
    a.pause(true)
    await wait(80)
    const locked=ctx.currentTime
    await wait(150)
    const paused=ctx.state==='suspended'&&ctx.currentTime===locked
    a.pause(false)
    for(let n=0;n<36;n++) {
      race.coast(.1)
      a.update(.1,race,0)
      await wait(102)
    }
    report.finish={unique,paused,duration,precomputed,startCostMs,music:await music.read(),coast:race.coastTime,
      ended:!a.sources.has(fanfare),master:await mix.read()}
    music.close()
    mix.close()
    a.mute(true)
    a.start(1,7)
    pools.push(a.sources)
    a.finish(2)
    const silent=meter(a.output)
    await wait(165)
    report.finish.muted=await silent.read()
    silent.close()
    a.pause(true)
    await wait(80)
    a.stop()
    a.start(4,7)
    pools.push(a.sources)
    a.mute(false)
    a.finish(6,true)
    await wait(130)
    report.finish.variantCount=a.scores.size
    report.finish.restartPlaying=ctx.state==='running' && !a.paused && a.sources.has(a.fanfare)
    await wait(3450)
    report.finish.onlineCleanup=!a.active && !a.sources.has(a.fanfare)
    a.stop()
    a.stop()
    await wait(470)
    report.remaining = pools.map(p=>p.size)
    await ctx.close()
    return report
  },courseCount)
  report.errors = errors
  report.edge = browser.version()
  report.notes = 'Real Race inputs advance at accelerated time. Stress uses injected telemetry. Direction is measured directly at one HRTF emitter. Output is digital, with no loudspeaker or headphone assessment.'
  if(!process.argv.includes('--no-write')){
    await mkdir('evidence',{recursive:true})
    await writeFile('evidence/audio-v21.json',JSON.stringify(report,null,2)+'\n')
  }
  console.log(JSON.stringify({sampleRate:report.sampleRate, peaks:report.results.map(r=>[r.driving.peak,r.stress.peak]),
    meters:report.direction, wrecks:report.wrecks,finish:report.finish,remaining:report.remaining,errors}))
  assert.deepEqual(errors,[])
  assert.equal(report.context,'running')
  console.log('Peaks [master, music, effects]',report.channels)
  const [onlyMusic,onlyEffects,masterOff]=report.channels
  assert.ok(onlyMusic[0]>.001 && onlyMusic[1]>.001 && onlyMusic[2]<.0002)
  assert.ok(onlyEffects[0]>.001 && onlyEffects[1]<.0002 && onlyEffects[2]>.001)
  assert.ok(masterOff[0]<.0002 && masterOff[1]>.001 && masterOff[2]>.001)
  assert.equal(report.results.length,courseCount)
  for(const r of report.results) {
    assert.ok(r.flight.motor<.18&&r.flight.wind.every(v=>v>.04)&&r.flight.resumed>.9)
    assert.ok(r.id===6?r.recording===0:r.recording>0,'Engine layer for '+r.car)
    assert.ok(r.impacts>0,'Collision sound for '+r.car)
    assert.ok(r.sites.length>0, 'Missing sound sources on course '+r.id)
    assert.ok(r.maxRPM>2000 && r.topGear>=(r.id===6?1:2))
    for(const s of [r.driving,r.stress,r.resumed,r.muted]) {
      assert.ok(s.frames>1000 && !s.invalid && !s.clips)
      if (s===r.muted) assert.ok(s.peak<.0002)
      else assert.ok(s.rmsL>.002 && s.rmsR>.002 && s.correlation<.99999)
    }
  }
  const {left,right}=report.direction
  assert.ok(left.rmsL>left.rmsR*1.08 && right.rmsR>right.rmsL*1.08)
  assert.ok(report.panners.every(v=>v==='HRTF'))
  assert.ok(report.tunnel.leftDelayMs>report.tunnel.rightDelayMs)
  assert.ok(report.tunnel.leftDelayMs<report.open.leftDelayMs)
  assert.ok(report.tunnel.returnGain>report.open.returnGain)
  const [tokyo,nevada]=report.results
  assert.ok(tokyo.tires.spray>nevada.tires.spray*2 && nevada.tires.gravel>.1)
  assert.ok(tokyo.tires.rubber>0 && nevada.tires.rubber>0 && tokyo.tires.pitch<nevada.tires.pitch)
  assert.ok(tokyo.gridRPM>2000 && tokyo.shifts>0 && tokyo.tires.clutch>.01)
  const {wrecks:w,finish:f}=report
  assert.ok(w.once && w.fireLevels.every(v=>v>.1) && w.cool.every(v=>v<.002))
  assert.ok(w.blast.peak>.2 && w.fire.rmsL>w.fire.rmsR*1.08)
  for(const s of [w.blast,w.tail,f.master])assert.ok(!s.clips && !s.invalid && s.peak<1)
  assert.ok(f.unique && f.ended && f.paused && f.onlineCleanup && f.restartPlaying && f.variantCount===3 && f.precomputed===3)
  assert.ok(Math.abs(f.duration-3.3)<.001 && f.music.rmsL>.01 && f.muted.peak<.0002)
  assert.ok(report.remaining.every(n=>n===0))
  console.log('All audio checks passed')
} finally {
  await browser.close()
}
