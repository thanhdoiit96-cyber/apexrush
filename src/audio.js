// Web Audio. RPM-locked synthesis plus local recording layers on the player bus.
import {engineSound,recording} from './engineSound.js'
import fleet from './fleet.json' with {type:'json'}
import {gt3} from './gt3.js'
import {revuelto} from './revuelto.js'
import {challenger,gemera,roadster,sto} from './performanceCars.js'
import {senna} from './senna.js'
import {supra} from './supra.js'
import {valkyrie} from './valkyrie.js'
import {zproto} from './zproto.js'
import {m4} from './m4.js'
import {collectCars} from './collectCars.js'
import {vinfast} from './vinfast.js'
import {gapTo} from './traffic.js'
import {materials, podium, raceTheme, exhaustBuffer, cylinders} from './audio-design.js'
// Match the original eight slots followed by the imported collections.
const voices=[senna,zproto,challenger,supra,valkyrie,gemera,roadster,sto,...fleet,...vinfast,gt3,revuelto,...collectCars,m4]
const voiceAt=index=>engineSound(voices[index]??voices[0])
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const gain = (ctx, value, output) => {
  const node = ctx.createGain()
  node.gain.value = value
  node.connect(output)
  return node
}
const set = (param, value, t, lag = .04) => param.setTargetAtTime(value, t, lag)
const soundSpeed = 343
const gears = [0, 16, 28, 42, 57, 73, 91, 115]
const surface = [
  // Contact level, spray band, tire pitch ratio and diffuse RT60.
  [.13, 4400, .74, .62], [.14, 1830, .95, .94], [.07, 3640, .69, .64], [.18, 1250, 1.12, .75],
  [.11, 2160, .98, .54], [.10, 2550, 1.03, .81], [.13, 1840, .9, .41], [.14, 1460, 1.1, .85],
  [.14, 1610, .99, .68], [.16, 1740, 1.06, 1.13], [.11, 2220, .96, .47]
]

// Decorrelated late arrivals, decaying 60 dB over the given time.
function diffuseField(ctx, rt60) {
  const ir = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * rt60), ctx.sampleRate)
  let state = 913
  for (let ch = 0; ch < 2; ch++) {
    const a = ir.getChannelData(ch)
    let energy = 0
    for (let i = 0; i < a.length; i++) {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0
      const sec = i / ctx.sampleRate
      const onset = clamp((sec - .021) * 64)
      a[i] = (state / 2147483648 - 1) * onset * Math.exp(-6.908 * sec / rt60)
      energy += a[i] ** 2
    }
    const scale = 1 / Math.sqrt(energy)
    for (let i = 0; i < a.length; i++) a[i] *= scale
  }
  return ir
}

// Keep the listener at the origin and transform the emitter positions into
// the driver's frame (+X right, +Y up, -Z forward).
function spatial(ctx, bus, radius) {
  const p = ctx.createPanner()
  p.panningModel = 'HRTF'
  p.distanceModel = 'inverse'
  p.refDistance = radius
  p.rolloffFactor = .86
  p.positionZ.value = -radius
  p.connect(bus)
  return p
}

function locate(node, origin, target, dy, t) {
  const dx = target.x - origin.pos.x, dz = target.z - origin.pos.z
  const x = dx * origin.right.x + dz * origin.right.z
  const z = dz * origin.right.x - dx * origin.right.z
  const y = target.y - origin.pos.y + dy
  set(node.positionX, x, t, .018)
  set(node.positionY, y, t, .018)
  set(node.positionZ, z, t, .018)
  return Math.hypot(x, y, z)
}

function gearAt(speed, current) {
  while (speed > gears[current + 1]) current++
  while (current > 0 && speed < gears[current] - 4) current--
  return current
}

function firingRate(car, gear, electric) {
  if (electric) return 30 + car.speed * 4.2
  return car.rpm > 0 ? car.rpm / 120 : 9 + car.speed / (gears[gear + 1] ?? 130) * 52 + (car.jump ? 4 : 0)
}

// Wind body, surface hiss, engine reflection delay, outdoor return.
const spaces = [
  [ 270, 5600, .085, .19], // Tokyo: rain and a distant double horn
  [ 510, 2900, .238, .15], // Nevada: sand washing across the road
  [ 190, 3600, .171, .11], // Iceland: wind, ice fractures
  [ 430, 1840, .062, .22], // Hoi An: river and temple bell
  [ 125, 5100, .119, .10], // Launch: turbines and steam
  [ 350, 2380, .092, .14], // Doha: traffic, aircraft
  [ 610, 3750, .188, .05], // Coast: surf and gulls
  [ 285, 1450, .280, .18], // Da Lat
  [ 415, 2150, .154, .12], // La Pan Tan
  [ 345, 3150, .267, .2],  // Nho Que gorge
  [ 555, 3520, .126, .07]  // Quy Hoa
]

function noiseBuffer(ctx) {
  const samples = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  const data = samples.getChannelData(0)
  let state = 4567
  for (let i = 0; i < data.length; i++) {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    data[i] = state / 2147483648 - 1
  }
  return samples
}

function engineWave(ctx, index) {
  // Pulse train for two crank revolutions. Irregular exhaust spacing keeps
  // the low-order throb and the sharper firing harmonics coupled to RPM.
  const count = cylinders[index]
  const real = new Float32Array(49), imag = new Float32Array(49)
  for (let h = 1; h < real.length; h++) {
    if (!count) {
      imag[h] = ({1: .44, 2: .72, 5: .11, 9: .08, 11: .045})[h] || 0
      continue
    }
    for (let i = 0; i < count; i++) {
      const offset = index === 2 ? [0, .22, 0, -.23][i % 4] : .05 * Math.sin(1.8 * i)
      const phase = 2 * Math.PI * h * (i + offset) / count
      const pulse = (i % 2 ? .49 : 1) / (1 + (h / 13) ** 1.6)
      real[h] += Math.cos(phase) * pulse
      imag[h] += Math.sin(phase) * pulse
    }
  }
  return ctx.createPeriodicWave(real, imag)
}

export class AudioEngine {
  muted = false
  active = false
  volumes = {master:1, music:.6, effects:1}

  setVolumes({masterVolume, musicVolume, effectsVolume}) {
    this.volumes = {master:clamp(masterVolume / 100), music:clamp(musicVolume / 100), effects:clamp(effectsVolume / 100)}
    if (!this.active) return
    const now = this.ctx.currentTime
    set(this.output.gain, .92 * this.volumes.master, now, .015)
    set(this.music.gain, this.volumes.music, now, .015)
    set(this.effects.gain, this.volumes.effects, now, .015)
  }

  start(trackId, carIndex = 0, rivals = []) {
    if (!globalThis.AudioContext) return
    this.stop()
    const ctx = this.ctx ??= new AudioContext({latencyHint: 'interactive'})
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    this.noise ??= noiseBuffer(ctx)
    this.materials ??= materials(ctx)
    if (!this.scores) this.prepareScores()
    this.fanfare = null
    this.themePlaying = false
    this.launched = false
    this.paused = false
    this.track = trackId
    const design=this.design=voiceAt(carIndex)
    const sound=design.wave
    this.electric=design.electric
    this.spool=0
    this.recorded=null
    this.sources = new Set()
    this.active = true
    this.offset = 0
    this.last = {gear: 0, nitro: false, landing: 0, hit: 0, speed: 0, distance: 0,
      throttle: 0, slip: 0, jump: false, suspension: [0, 0, 0, 0]}
    this.nextTransient = this.nextBump = this.nextCollision = 0
    this.impactCount=0
    this.ignitions = []
    this.dropSpeed = 0
    this.landmark = -1
    this.gearCut = 0
    this.space = spaces[trackId]
    this.surface = surface[trackId]
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -13
    limiter.knee.value = 9
    limiter.ratio.value = 6
    limiter.attack.value = .003
    limiter.release.value = .18
    this.output = gain(ctx, .92 * this.volumes.master, ctx.destination)
    limiter.connect(this.output)
    this.master = gain(ctx, 0, limiter)
    this.effects = gain(ctx, this.volumes.effects, this.master)
    this.music = gain(ctx, this.volumes.music, this.master)
    this.bus = gain(ctx, .82, this.effects)
    // Countdown, wind and distant ambience bypass the local reflection bus.
    this.dry = gain(ctx, .82, this.effects)
    const delay = ctx.createDelay(.5)
    delay.delayTime.value = this.space[2]
    const wall = ctx.createBiquadFilter()
    wall.type = 'lowpass'
    wall.frequency.value = 2400
    this.bus.connect(delay).connect(wall)
    // Two finite reflections, no feedback cycle to leak into the next race.
    this.room = gain(ctx, this.space[3], this.effects)
    wall.connect(this.room)
    const distant = ctx.createDelay(.5)
    distant.delayTime.value = this.space[2] * 1.41
    wall.connect(distant).connect(gain(ctx, .38, this.room))
    this.walls = [-1, 1].map(side => {
      const pos = ctx.createStereoPanner()
      pos.pan.value = side * .85
      pos.connect(this.effects)
      const tap = ctx.createDelay(.3), lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      tap.delayTime.value = .05
      lp.frequency.value = 2700
      const send = gain(ctx, 0, pos)
      this.bus.connect(tap).connect(lp).connect(send)
      return {side, time: tap.delayTime, level: send.gain, cutoff: lp.frequency}
    })
    this.impulses ??= []
    const reverb = ctx.createConvolver()
    reverb.normalize = false
    reverb.buffer = this.impulses[trackId] ??= diffuseField(ctx, this.surface[3])
    const absorption = ctx.createBiquadFilter()
    absorption.type = 'lowpass'
    absorption.frequency.value = 3800
    this.diffuse = gain(ctx, 0, this.effects)
    this.bus.connect(absorption).connect(reverb).connect(this.diffuse)

    this.powertrain = gain(ctx, 1, this.bus)
    const engineVoice = (type, hz, level, filter, cutoff, q) =>
      this.voice(type, hz, level, filter, cutoff, q, undefined, this.powertrain)
    this.motor = engineVoice(engineWave(ctx, sound??0), 9, .13, 'lowpass', 700)
    this.exhaust = this.electric ? null : this.loop(exhaustBuffer(ctx, sound), this.powertrain, -.18)
    // Keep recording downloads out of the race loading path. A completed
    // request from a previous race must never attach to the current mixer.
    const pool=this.sources
    this.sampleReady=design.sample?recording(ctx,design.sample).then(buffer=>{
      if(!buffer||!this.active||this.sources!==pool)return
      const filter=ctx.createBiquadFilter()
      filter.type='lowpass'
      filter.frequency.value=design.cutoff
      filter.Q.value=.6
      filter.connect(this.powertrain)
      const layer=this.loop(buffer,filter,.095)
      this.recorded={...layer,cutoff:filter.frequency}
    }):Promise.resolve()
    this.passing = this.voice(null, 0, 0, 'bandpass', 730, .76, 0)
    this.bass = engineVoice('sine', 38, .05)
    this.whine = engineVoice('sine', 180, 0)
    this.intake = engineVoice(null, 0, 0, 'bandpass', 400, 2)
    this.compressor = engineVoice('sine', 1200, 0)
    this.wake = [-1, 1].map(side => this.voice(null, 0, 0, 'bandpass', 800, .78, side * .92, this.dry))
    this.air = this.voice(null, 0, 0, 'lowpass', 450, .65, 0, this.dry)
    this.road = this.voice(null, 0, 0, 'bandpass', 750)
    this.spray = this.voice(null, 0, 0, 'bandpass', this.surface[1], .78, 0)
    this.springs = this.voice(null, 0, 0, 'bandpass', 112, 1.6, 0)
    this.skid = this.voice(null, 0, 0, 'bandpass', 1340, 4.5, 0)
    this.rail=this.loop(this.materials.scrape,this.bus,0)
    this.rubber = this.loop(this.materials.rubber, this.bus, 0)
    this.gravel = this.loop(this.materials.stones, this.bus, 0)
    this.frontScrub = this.voice(null, 0, 0, 'bandpass', 2000, 7, 0)
    this.clutch = engineVoice(null, 0, 0, 'bandpass', 194, 1.6)
    this.jet = engineVoice(null, 0, 0, 'bandpass', 1500, .7)
    this.ambience = [-1, 1].map(side => [
      this.voice(null, 0, .09, 'bandpass', this.space[0], .63, side * .69, this.dry),
      this.voice(null, 0, .043, 'bandpass', this.space[1], .75, side * .83, this.dry)
    ])
    this.rivals = Array.from({length: 5}, (_, i) => {
      const model = voiceAt(rivals[i]??((carIndex+i+1)%voices.length))
      const panner = spatial(ctx, this.bus, 4)
      const engine = this.voice(engineWave(ctx, model.wave), 9, 0, 'lowpass', 800, .6, undefined, panner)
      const tires = this.voice(null, 0, 0, 'bandpass', 1560, 1, undefined, panner)
      return {engine, tires, panner, gear: 0, electric:model.electric, pitch:model.electric?model.pitch:1, distance:null}
    })
    this.site = spatial(ctx, this.dry, [47, 44, 36, 33, 36, 50, 48, 20, 27, 55, 45][trackId])
    this.siteBed = this.voice(null, 0, 0, 'bandpass', 250, 1, undefined, this.site)
    this.siteTone = this.voice('triangle', 77, 0, null, 0, 1, undefined, this.site)
    this.wrecks = Array.from({length:6}, (_, i) => {
      const panner = i ? this.rivals[i - 1].panner : spatial(ctx, this.bus, 3)
      const fire = this.loop(this.materials.flame, panner)
      fire.rate.value = .92 + .042 * i
      return {panner, fire, count:0, active:false, explosion:null}
    })
    // Avoid exposing half-initialized voices while generating the buffers.
    this.mute(this.muted)
  }

  bufferSource(buffer, output, loop = false, rate = 1, delay = 0) {
    const source = this.ctx.createBufferSource()
    const pool = this.sources
    pool.add(source)
    source.onended = () => pool.delete(source)
    source.buffer = buffer
    source.loop = loop
    source.playbackRate.value = rate
    source.connect(output)
    source.start(this.ctx.currentTime + delay, loop && buffer !== this.theme ? (this.offset += .179) % buffer.duration : 0)
    return source
  }

  loop(buffer, destination, pan) {
    const ctx = this.ctx
    let out = destination
    if (pan !== undefined) {
      out = ctx.createStereoPanner()
      out.pan.value = pan
      out.connect(destination)
    }
    const level = gain(ctx, 0, out)
    const src = this.bufferSource(buffer, level, true)
    return {level:level.gain, rate:src.playbackRate, pan:out.pan}
  }

  addScore(key, channels) {
    if (this.scores.has(key)) return
    const clip = this.ctx.createBuffer(2, channels[0].length, key === 'race' ? 24000 : this.ctx.sampleRate)
    channels.forEach((channel, i) => clip.copyToChannel(channel, i))
    if (key === 'race') {
      this.theme = clip
      this.playTheme()
    } else this.scores.set(key, clip)
  }

  playTheme() {
    if (!this.active || !this.launched || this.fanfare || this.themePlaying || !this.theme) return
    this.themePlaying = true
    this.backing = gain(this.ctx, 0, this.music)
    this.bufferSource(this.theme, this.backing, true)
    set(this.backing.gain, .78, this.ctx.currentTime, .16)
  }

  prepareScores() {
    this.scores = new Map()
    // Never hold up the finish-line camera while synthesizing the music.
    // A local fallback covers restricted browsers, and immediate finishes
    // before this short-lived worker has returned all three arrangements.
    const fallback = () => this.addScore('race', raceTheme(24000))
    try {
      const worker = new Worker(new URL('./audio-score-worker.js', import.meta.url), {type:'module'})
      worker.onmessage = ({data}) => this.addScore(data.key, data.channels)
      worker.onerror = () => { worker.terminate(); fallback() }
      worker.postMessage(this.ctx.sampleRate)
    } catch {
      fallback()
    }
  }

  finish(rank = 1, online = false) {
    if (!this.active || this.fanfare) return
    const key = rank === 1 ? 1 : rank <= 3 ? 2 : 4
    if (!this.scores.has(key)) this.addScore(key, podium(this.ctx.sampleRate, key))
    const t = this.ctx.currentTime
    set(this.bus.gain, .33, t, .13)
    set(this.dry.gain, .4, t, .16)
    if (this.themePlaying) set(this.backing.gain, 0, t, .055)
    this.fanfare = this.bufferSource(this.scores.get(key), gain(this.ctx, .61, this.music))
    if(online){
      // The results panel opens immediately online. Fade the frozen engine
      // and keep the music alive until this race's last sample has played.
      set(this.effects.gain,0,t,.09)
      const clip=this.fanfare
      clip.addEventListener('ended',()=>{
        if(this.fanfare===clip)this.stop()
      },{once:true})
    }
  }

  // All persistent and transient sources belong to one race. Old onended
  // callbacks always refer to that race's collection, even on rapid restart.
  source(type, freq, start) {
    const ctx = this.ctx, pool = this.sources
    const src = type ? ctx.createOscillator() : ctx.createBufferSource()
    if (type) {
      if (typeof type === 'string') src.type = type
      else src.setPeriodicWave(type)
      src.frequency.value = freq
    } else {
      src.buffer = this.noise
      src.loop = true
    }
    src.onended = () => pool.delete(src)
    pool.add(src)
    if (type) src.start(start)
    else src.start(start, (this.offset += .373) % 4)
    return src
  }

  voice(type, freq, level, mode, hz, q = .65, pan, bus = this.bus) {
    const ctx = this.ctx
    const src = this.source(type, freq, ctx.currentTime)
    let out = bus, panner, filter
    if (pan !== undefined) {
      panner = ctx.createStereoPanner()
      panner.pan.value = pan
      panner.connect(out)
      out = panner
    }
    const volume = gain(ctx, level, out)
    if (mode) {
      filter = ctx.createBiquadFilter()
      filter.type = mode
      filter.frequency.value = hz
      filter.Q.value = q
      src.connect(filter).connect(volume)
    } else src.connect(volume)
    return {pitch: src.frequency, cutoff: filter?.frequency, level: volume.gain, pan: panner?.pan}
  }

  // A swept sine or filtered noise with a click-free attack and decay.
  shot(type, from, to, level, length, pan = 0, delay = 0, attack = .008, bus = this.bus) {
    if (!this.active || this.muted) return
    const ctx = this.ctx, t = ctx.currentTime + delay
    const src = this.source(type, from, t)
    const pos = ctx.createStereoPanner()
    pos.pan.value = pan
    pos.connect(bus)
    const amp = gain(ctx, 0, pos)
    let pitch = src.frequency
    if (type) src.connect(amp)
    else {
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = .82
      src.connect(filter).connect(amp)
      pitch = filter.frequency
    }
    pitch.setValueAtTime(from, t)
    pitch.exponentialRampToValueAtTime(to, t + length)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(level, t + attack)
    amp.gain.exponentialRampToValueAtTime(.00005, t + length)
    src.stop(t + length + .01)
  }

  beep(n) {
    if (n === 0) { this.launched = true; this.playTheme() }
    const hz = n ? 615 : 1230
    this.shot('sine', hz, hz, .22, n ? .21 : .62, 0, 0, .008, this.dry)
    this.shot('sine', hz * 2, hz * 2, .058, .18, 0, 0, .008, this.dry)
  }

  scenicCue(pan) {
    const shot = (type, from, to, level, length, side, delay, attack) =>
      this.shot(type, from, to, level, length, side, delay, attack, this.site)
    switch (this.track) {
      case 0:
        for (const hz of [361, 452]) shot('triangle', hz, hz * .95, .038, .65, pan, .04, .12)
        break
      case 1:
        shot(null, 4500, 380, .21, 2.6, pan, 0, .68)
        shot('sine', 397, 302, .022, 2.3, pan, .2, .65)
        break
      case 2:
        shot(null, 2780, 107, .24, .38, pan)
        shot('sine', 1020, 118, .058, 1.2, pan, .035)
        shot('sine', 806, 90, .042, 1.33, -pan, .17)
        break
      case 3:
        for (const [ratio, volume] of [[1, .077], [2.01, .038], [2.73, .028], [4.12, .016]])
          shot('sine', 294 * ratio, 293 * ratio, volume, 3.25 / Math.sqrt(ratio), pan)
        break
      case 4:
        shot(null, 4200, 680, .29, 3.6, pan, 0, .42)
        shot('sine', 64, 41, .18, 3.2, pan, .12, .8)
        break
      case 5:
        shot(null, 930, 165, .33, 3.8, pan, 0, 1.15)
        shot('sine', 212, 116, .06, 3.7, -pan, .15, 1.24)
        break
      case 8:
        for (const d of [0, .16, .44]) shot('sine', 2160, 3170, .015, .135, pan, d, .028)
        break
      case 9:
        shot(null, 750, 244, .14, 2.45, pan, 0, .58)
        break
      case 10:
      case 6:
        for (const d of [0, .41]) {
          shot('sine', 1310, 725, .035, .55, pan, d, .105)
          shot('sine', 2640, 1480, .011, .49, pan, d, .1)
        }
        break
      case 7:
        shot(null, 730, 1850, .28, 3.3, pan, 0, .9)
        shot(null, 190, 480, .32, 2.7, pan, 0, .89)
        break
    }
  }

  drivetrain(dt, p, t) {
    const last = this.last, v = p.speed, speed = clamp(v / 100)
    const design=this.design
    set(this.powertrain.gain, p.jump ? .012 : 1, t, p.jump ? .118 : .072)
    const push = clamp((v - last.speed) / dt / 12, -.5, 1)
    const load = p.brake ? .025 : p.throttle ?? (v < .1 ? .04 : clamp(.48 + push, .08, 1))
    const gear = p.gear ? clamp(p.gear - 1, 0, 7) : gearAt(v, last.gear)
    const coupled = this.electric ? 1 : clamp(p.clutch ?? (1 - (p.shift || 0)))
    if (gear !== last.gear && !this.electric && p.distance >= last.distance && !p.wreck) {
      this.gearCut = .095
      this.shot(null, 610, 115, .18, .13)
      this.shot('sine', 79, 40, .085, .13)
      if ((p.shiftDirection || gear - last.gear) > 0) {
        this.shot(null, 4900, 1230, .092, .19, .21, .012)
        this.shot('triangle', 172, 66, .066, .155, -.23, .073)
      } else this.shot('triangle', 92, 183, .078, .25, 0, 0, .075)
    }
    if (!p.jump && t > this.nextTransient && !this.electric && !p.wreck) {
      if (load > .5 && last.throttle <= .5) {
        this.shot(null, 265, 1300, .16, .27, -.24, 0, .048)
        this.nextTransient = t + .15
      } else if (v > 21 && load < .32 && last.throttle >= .32) {
        if(this.spool>.15)this.shot(null,4200,890,.21*this.spool,.38,.25,0,.014,this.powertrain)
        // Uneven overrun pops only after lifting a hot engine.
        if(p.rpm>4100){
          this.shot(null,780,110,.17*design.bark,.145,-.18,.048,.002,this.powertrain)
          if(p.rpm>5600)this.shot(null,450,120,.112,.14,-.22,.137,.003,this.powertrain)
        }
        this.nextTransient = t + .2
      }
    }
    this.gearCut = Math.max(0, this.gearCut - dt)
    const rev = firingRate(p, gear, this.electric)*(this.electric?design.pitch:1) + .15 * Math.sin(22 * t)
    const power = p.wreck ? 0 : this.electric ? 1 :
      (1 - .46 * Math.max(this.gearCut / .095, p.shift || 0)) * (.77 + .23 * coupled)
    const clutchSlip = this.electric || p.wreck ? 0 : (1 - coupled) * load
    set(this.clutch.level, clutchSlip * .28, t, .023)
    set(this.clutch.cutoff, 125 + 4 * rev, t, .023)
    if (!p.wreck && !this.electric && last.coupled < .72 && coupled >= .72 && v > 3) {
      this.shot(null, 395, 90, .115 * (.5 + load), .135)
      this.shot('sine', 105, 56, .098 * load, .15)
    }
    last.coupled = coupled
    const rpm=clamp(rev/69),firing=rev*cylinders[design.wave]
    const drive=load*(.52+.48*coupled)
    const limiter=rev>68&&load>.9&&Math.sin(93*t)<0?.36:1
    const pressure=power*limiter
    if(this.exhaust){
      set(this.exhaust.rate,rev/20,t,.019)
      set(this.exhaust.level,(.064+drive*(.12+.096*rpm))*pressure*design.bark,t,.012)
      if(this.recorded){
        // The two source excerpts have strong firing bands near 105 and
        // 120 Hz. Retain order tracking across acceleration and upshifts.
        const base=design.sample==='i6'?17.5:20
        set(this.recorded.rate,clamp(rev/base*design.pitch,.39,3.85),t,.024)
        set(this.recorded.cutoff,430+design.cutoff*(.22+.43*rpm+.58*drive),t,.043)
        set(this.recorded.level,(.14+.26*drive+.09*rpm)*pressure,t,.024)
      }
    }
    set(this.motor.pitch,rev,t,.021)
    set(this.motor.level,(.09+.062*drive+.045*speed)*pressure*
      (this.electric?.12+.45*speed:this.recorded?.46:.78),t,.018)
    set(this.motor.cutoff,420+design.cutoff*(.25+drive)+750*speed,t)
    set(this.bass.pitch,this.electric?38+speed*60:Math.max(29,rev*2),t)
    set(this.bass.level,(.023+.052*drive)*pressure*design.body,t)
    const electricLoad=this.electric?clamp(.25*speed+.75*load+.28*(p.brakePressure||0)):0
    set(this.whine.pitch,this.electric?rev*3.17:design.blower?rev*32:130+rev*23,t)
    set(this.whine.level,power*(this.electric?.034*speed*electricLoad:design.blower?.032*drive:.006*speed),t)
    set(this.intake.cutoff,this.electric?250+rev*2:design.intake*(252+firing*(1.15+.89*load)),t)
    set(this.intake.level,this.electric?.048*electricLoad*speed*power:(.047+.19*drive)*pressure,t)
    const boost=design.turbo*drive*clamp((rpm-.21)*1.65)
    this.spool+=(boost-this.spool)*(1-Math.exp(-dt/(boost>this.spool?.22:.13)))
    set(this.compressor.pitch,this.electric?rev*6.45:680+this.spool*1940,t,.085)
    set(this.compressor.level,power*(this.electric?.016*speed*electricLoad:.012*this.spool),t,.04)
    set(this.jet.level, p.nitro && !p.wreck ? (.12 + .2 * load) * (.55 + .45 * coupled) : 0, t, .085)
    set(this.jet.cutoff, 770 + speed * 1150, t)
    if(p.nitro&&!last.nitro&&!p.jump){
      this.shot('sine',126,46,.16,.29)
      this.shot(null,420,2960,.23,.48,0,0,.042)
    }
    if(p.popCount!==last.popCount&&p.flash>.035&&!this.electric&&!p.wreck&&!p.jump){
      const pan=p.popCount%2?.23:-.23
      const pressure=.54+.46*p.flash
      const rate=1+.1*Math.sin(p.popCount*5.73)
      // Brief pressure wave, sharp crack and the softer return off the road.
      this.shot('sine',218*rate,63,.23*pressure,.089,pan,0,.001,this.powertrain)
      this.shot(null,2880*rate,510,.31*pressure,.066,pan,0,.0008,this.powertrain)
      this.shot(null,840,175,.116*pressure,.124,-pan,.022,.003,this.powertrain)
    }
    last.popCount=p.popCount
    last.gear = gear
    last.throttle = load
  }

  collisionSound({kind,speed,side},t){
    const rail=kind==='rail',rear=kind==='rear',headOn=kind==='traffic'
    const sign=kind==='sign',barrier=kind==='barrier'
    const energy=clamp(speed/(sign?3:barrier?12:rail?13:rear?12:headOn?54:25))
    if(t<this.nextCollision&&energy<.8)return
    this.nextCollision=t+.11
    const hit=.09+.91*energy
    const pan=clamp(side*.68,-.8,.8)
    const variation=Math.sin(++this.impactCount*2.4)
    const rate=(rail?1.31:rear?.86:headOn?.79:1.02)+.08*variation+.1*(1-energy)
    const layer=(buffer,level,rate,position,delay)=>{
      const output=this.ctx.createStereoPanner()
      output.pan.value=position
      output.connect(this.bus)
      this.bufferSource(buffer,gain(this.ctx,level*hit,output),false,rate,delay)
    }
    if(sign||barrier){
      this.shot(null,sign?4030:830,sign?720:140,.24*hit,.092,pan,0,.001)
      layer(this.materials.panel,sign?.34:.46,rate*(sign?2.25:1.17),pan,.005)
      if(sign)this.shot('sine',1300+variation*95,870,.065*hit,.22,pan,.009,.002)
      else layer(this.materials.crumple,.19,rate*1.43,pan*.62,.038)
      return
    }
    // A short local strike precedes the low chassis resonance. The second
    // fold and fragments arrive later and spread away from the contact.
    this.shot(null,rail?2900:1260,210,.23*hit,.108,pan,0,.001)
    layer(this.materials.panel,rail?.38:.72,rate,pan*.48,.004)
    layer(this.materials.crumple,rail?.19:.54,rate,pan,.012)
    if(energy>.32){
      this.shot('sine',rear?87:104,34,.21*hit,.38,pan*.25,.013,.004)
      layer(this.materials.panel,.27,rate*1.28,-pan*.3,.061+.021*variation)
    }
    if(rail?speed>11:energy>.59){
      this.shot(null,6300,2200,.15*hit,.041,pan,.009,.001)
      layer(this.materials.shards,(rail?.34:.58)*energy,1+.14*variation,pan*.84,.039)
    }
  }

  chassis(dt, p, t, track, tunnel, wheelbase = 2.68) {
    const {last} = this, v = p.speed, speed = clamp(v / 100)
    const spinning = p.jump && (p.stunt || p.rotation)
    const rolling = p.jump || p.wreck ? 0 : clamp(v / 17)
    const front = clamp(Math.abs(p.frontSlip || 0) * 2.7 + (p.brakePressure || 0) * .36)
    const rear = clamp(Math.abs(p.rearSlip || 0) * 2.9 + (p.slide || 0) * .23)
    const slip = rolling * clamp(Math.max(p.slip || 0, front * .77, rear,
      p.drift ? .34 + .46 * Math.abs(p.steer) : 0))
    const water = p.water || 0
    const wet = water || (this.track === 0 ? 1 : this.track === 2 ? .4 : .04) * (1 - tunnel * .88)
    const shoulder = (p.fork?.width || track.width) / 2
    const off = p.offset - (p.fork?.offset(p.distance % track.length) || 0)
    const loose = [0, 1, .54, .15, .3, .78, .55, .88, .74, .86, .33][this.track] * (1 - tunnel)
    const gravel = rolling * loose * clamp((Math.abs(off) - shoulder + 2.75) * .67 + slip * .35)
    const stress = clamp(.42 * (p.loadX || 0) + .4 * p.steer, -.78, .78)
    const braking = clamp(-(p.loadZ || 0) * .5)
    const squeal = this.surface[2] * (760 + v * 3 + 57 * Math.sin(t * 18) + 32 * Math.cos(t * 43) - 108 * slip)
    const scrub = Math.pow(slip, 1.28) * (1 - wet * .52) * (1 - gravel * .44)
    const phase = p.jump && p.flight ? Math.min(1, p.airTime / p.flight) : 0
    const apex = Math.sin(phase * Math.PI) ** 2
    this.wake.forEach((wind, i) => {
      const gust = Math.sin(t * 7 + i * 3 + p.roll)
      set(wind.level, p.jump ? (.12 + speed * .37) * (.82 + .16 * gust) : 0, t, p.jump ? .09 : .045)
      set(wind.cutoff, (560 + speed * 1040 + 130 * gust) * (1 - .64 * apex), t)
    })
    const air = speed * (.34 + (p.jump ? .24 : 0)) * (p.draft ? .71 : 1)
    set(this.air.level, air, t)
    set(this.air.cutoff, 290 + speed * 640 + (spinning ? 570 * (1 - Math.cos(p.roll)) : 0), t)
    set(this.air.pan, spinning ? .89 * Math.sin(p.roll) : -.32 * p.steer, t, .027)
    set(this.road.level, p.jump ? 0 : speed * this.surface[0], t)
    set(this.road.cutoff, 360 + speed * 1060 + braking * 430, t)
    set(this.spray.level, rolling * (.024 + water * .32 + wet * (.135 + slip * .115)) * Math.sqrt(speed), t)
    set(this.spray.cutoff, this.surface[1] * (.7 + .47 * speed + .13 * slip + water * .74), t)
    set(this.spray.pan, -.55 * stress, t)
    set(this.gravel.rate, .68 + .59 * speed + .1 * slip, t)
    set(this.gravel.level, .55 * gravel, t)
    set(this.gravel.pan, clamp(off / shoulder, -.78, .78), t)
    set(this.skid.level, scrub * .53, t)
    set(this.skid.cutoff, squeal * 1.61, t, .016)
    set(this.skid.pan, -stress, t)
    set(this.rubber.rate, squeal / 861, t, .024)
    set(this.rubber.level, scrub * (.19 + .17 * rear), t)
    set(this.rubber.pan, -.46 * stress, t)
    set(this.frontScrub.level, rolling * (1 - wet * .6) * front * .4, t)
    set(this.frontScrub.cutoff, squeal * (2.13 + .23 * braking), t, .016)
    set(this.frontScrub.pan, -stress, t)
    if (slip > .58 && last.slip <= .58) this.shot(null, 3020, 920, .124, .19, -stress)
    if (slip < .26 && last.slip >= .26 && !p.wreck && !p.jump) this.shot(null, 1070, 340, .091, .17, stress)
    last.slip = slip
    const rub=p.railRub||0
    set(this.rail.level,rolling*Math.abs(rub)*(.27+.59*speed),t,.028)
    set(this.rail.rate,.62+.91*speed,t,.041)
    if(Math.abs(rub)>.02)set(this.rail.pan,Math.sign(rub)*.8,t,.031)
    if(!p.wreck){
      if(p.collision&&p.collision!==last.collision)this.collisionSound(p.collision,t)
      else if(!p.collision&&p.hit>last.hit+.14)this.collisionSound({
        kind:p.contact?'traffic':'body',speed:p.impactSpeed||p.hit*20,side:p.impactSide||0
      },t)
    }
    last.collision=p.collision
    let compression = 0, corner = 0
    for (let w = 0; w < 4; w++) {
      const now = p.suspension?.[w] ?? 0
      const rate = Math.abs(p.springSpeed?.[w] ?? ((now - last.suspension[w]) / Math.max(dt, .005)))
      if (rate > compression) { compression = rate; corner = w }
      last.suspension[w] = now
    }
    const side = corner % 2 ? .58 : -.58
    set(this.springs.pan, side, t)
    set(this.springs.level, p.jump ? 0 : .31 * clamp(compression * .88), t)
    if (compression > .64 && t >= this.nextBump && !p.jump && !p.landing && v > 6) {
      this.shot(null, 262, 71, .12 * clamp(compression), .19, side)
      this.nextBump = t + .135
    }
    if (p.jump) {
      this.dropSpeed = Math.max(this.dropSpeed, -p.vertical)
      if (!last.jump) this.shot(null, 1240, 210, .14, .38, stress)
    }
    if (p.landing > last.landing + .22 && !p.wreck) {
      const impact = clamp(.29 + (p.landingSpeed || this.dropSpeed) / 19)
      this.shot('sine', 108, 37, .34 * impact, .32)
      this.shot(null, 1450, 133, .46 * impact, .45, side, .027)
      this.shot(null, 342, 91, .23 * impact, .24, -side, wheelbase / Math.max(14, v))
      this.shot(null, 3800, 820, (.13 + wet * .21) * impact, .19, -side, .009)
      this.shot('sine', 74, 31, .19 * impact, .27, side, wheelbase / Math.max(14, v))
      this.dropSpeed = 0
    }
  }

  wreckAudio(car, index, t, audible) {
    const emitter = this.wrecks[index]
    const wreck = car?.wreck
    if (!wreck || !audible) {
      if (emitter.active) set(emitter.fire.level, 0, t, .043)
      emitter.active = false
      return
    }
    const force = clamp(wreck.severity ?? 1, .5, 1)
    const age = wreck.age || 0
    const count = car.wreckCount ?? 0
    if (!index) {
      const azimuth = (car.spin || 0) + wreck.side * .8
      set(emitter.panner.positionX, Math.sin(azimuth) * 1.3, t)
      set(emitter.panner.positionY, -.5 + Math.sin(car.wreckRoll || 0) * .67, t)
      set(emitter.panner.positionZ, Math.cos(azimuth) * 1.1, t)
    }
    if ((!emitter.active || count !== emitter.count) && age < .3) {
      // The blast, crumple and individual rattles share the car's spatial
      // emitter. Distance attenuation applies to the entire event.
      const out = gain(this.ctx, (index ? .42 : .65) * force, emitter.panner)
      this.bufferSource(this.materials.panel,out,false,.76+.033*index)
      this.bufferSource(this.materials.crumple,out,false,.82+.03*index,.014)
      this.bufferSource(this.materials.shards,gain(this.ctx,.58,out),false,1.15-.04*index,.122)
      emitter.explosion = this.bufferSource(this.materials.blast,out,false,.89+index*.039,.069)
    }
    emitter.count = count
    emitter.active = true
    const fade = clamp(age * 4.2) * clamp(((wreck.duration ?? 2.4) - age) * 3.5)
    set(emitter.fire.level, force * fade * (index ? .37 : .61), t, .035)
  }

  traffic(dt, race, listener, t) {
    const player = race.cars[0], track = race.track
    let distance = 48, nearest, gap
    for (const car of race.traffic ?? []) {
      if (car.contact) continue
      const delta = gapTo(player, car, track.length)
      if (Math.abs(delta) < distance) {
        distance = Math.abs(delta)
        gap = delta
        nearest = car
      }
    }
    if (nearest && !player.branch) {
      const dx = nearest.offset - player.offset, range = Math.hypot(gap, dx, 2)
      const closing = player.speed + nearest.speed
      const doppler = soundSpeed / (soundSpeed - closing * gap / range)
      set(this.passing.pan, clamp(dx / range, -1, 1), t, .025)
      set(this.passing.cutoff, 960 * doppler, t, .025)
      set(this.passing.level, clamp(closing / 75) * 1.7 / range, t, .025)
    } else set(this.passing.level, 0, t)
    for (let i = 0; i < this.rivals.length; i++) {
      const bot = race.cars[i + 1], voice = this.rivals[i]
      const {engine, tires, panner} = voice
      const gap = bot ? bot.distance - player.distance : Infinity
      const ahead = gap - Math.round(gap / track.length) * track.length
      if (!bot || Math.abs(ahead) > 122) {
        this.wreckAudio(bot, i + 1, t, false)
        if (voice.distance !== null) {
          set(engine.level, 0, t)
          set(tires.level, 0, t)
          voice.distance = null
        }
        continue
      }
      const pos = track.sample(bot.distance, bot.offset).pos
      const d = locate(panner, listener, pos, bot.height - player.height - .4, t)
      this.wreckAudio(bot, i + 1, t, true)
      const radial = voice.distance === null ? 0 : (d - voice.distance) / dt
      const doppler = clamp(soundSpeed / (soundSpeed + clamp(radial, -80, 85)), .8, 1.28)
      const fade = bot.wreck ? 0 : clamp((118 - d) / 42)
      voice.gear = bot.gear ? clamp(bot.gear - 1, 0, 7) : gearAt(bot.speed, voice.gear)
      set(engine.level, fade * (.122 + .034 * (bot.throttle ?? 1)), t)
      set(engine.pitch, firingRate(bot, voice.gear, voice.electric) * doppler * voice.pitch, t)
      set(engine.cutoff, (ahead < 0 ? 1850 : 3100) / (1 + d / 30), t)
      set(tires.level, bot.jump ? 0 : fade * clamp(bot.speed / 70) * (.13 + .12 * (bot.slip || 0)), t)
      set(tires.cutoff, (bot.nitro ? 1950 : 1110) * doppler, t)
      voice.distance = d
    }
  }

  acoustics(track, p, tunnel, t) {
    set(this.room.gain, this.space[3] * (1 - .64 * tunnel), t, .12)
    set(this.diffuse.gain, this.space[3] * .41 + .19 * tunnel, t, .105)
    for (const wall of this.walls) {
      const edge = (p.fork?.width || track.width) * .5
      const lateral = p.offset - (p.fork?.offset(p.distance % track.length) || 0)
      const metres = Math.max(.9, edge - wall.side * lateral) + 2 + (1 - tunnel) * this.space[2] * 79
      // Round-trip propagation to each side wall. The shorter path also
      // loses less high-frequency energy as the car moves towards it.
      set(wall.time, 2 * metres / soundSpeed, t, .09)
      set(wall.level, (.11 + .18 * tunnel) / (1 + metres / 11), t)
      set(wall.cutoff, 6200 / (1 + metres / 14), t)
    }
    for (let i = 0; i < 2; i++) {
      const [wind, hiss] = this.ambience[i]
      const gust = .76 + .23 * Math.sin(i + t * (.72 + .07 * this.track))
      const shelter = (1 - .79 * tunnel) * gust
      set(wind.cutoff, this.space[0] * (gust + .21), t, .23)
      set(wind.level, shelter * .205, t, .15)
      set(hiss.level, shelter * (this.track === 0 ? .078 : .043), t, .12)
    }
  }

  landmarks(race, listener, t) {
    const track = race.track, p = race.cars[0], length = track.length, rocket = this.track === 4
    if (this.marksTrack !== track || this.placements !== track.audioSites) {
      this.marksTrack = track
      this.placements = track.audioSites
      const layout = rocket ? [154, length * .5] : this.track === 0 ?
        [124, length * .63] : [83, length * .31, length * .55, length * .82]
      this.marks = track.audioSites ?? layout.map((distance, i) => {
        const side = (i % 2 ? 1 : -1) * (rocket ? -1 : 1)
        const offset = side * (rocket ? (i ? 36 : 32) : this.track === 3 ? 39 : this.track === 7 ? 24 : 54)
        return {distance, offset, position: track.sample(distance, offset).pos}
      })
    }
    if (!this.marks.length) return
    let closest = 0, gap = Infinity
    for (let i = 0; i < this.marks.length; i++) {
      const delta = this.marks[i].distance - p.distance
      const dist = delta - Math.round(delta / length) * length
      if (Math.abs(dist) < Math.abs(gap)) { gap = dist; closest = i }
    }
    const {distance: m, position: centre} = this.marks[closest]
    const firing = rocket && race.time > 0 && p.distance > m - 158
    if (firing && this.ignitions[closest] === undefined) {
      this.ignitions[closest] = race.time
      this.scenicCue(0)
    }
    const age = firing ? race.time - this.ignitions[closest] : 0
    const height = rocket ? 2.6 * Math.min(age, 14) ** 2 + 2 : [8, 36, 36, 5, 0, 24, 11, 9, 7, 24, 8][this.track]
    locate(this.site, listener, centre, height - p.height, t)
    const nearby = clamp((195 - Math.abs(gap)) / 105)
    const mark = gap < 62 && gap > -12 ? closest : -1
    if (!rocket && mark >= 0 && mark !== this.landmark) this.scenicCue(0)
    this.landmark = mark
    const bed = [560, 380, 760, 430, 185, 340, 1430, 920, 1120, 520, 1360][this.track]
    const hz = [97, 64, 162, 98, 51, 157, 84, 72, 86, 66, 91][this.track]
    // Three blades at .85 rad/s match the Nevada and Iceland turbine hubs.
    const bladeRate = this.track === 1 || this.track === 2 ? 3 * .85 : rocket ? 17 : 4.3
    const rotor = .81 + .19 * Math.sin(t * bladeRate)
    const power = rocket ? clamp(1 - age / 12) * (firing ? 1 : .15) : .23
    set(this.siteBed.level, nearby * rotor * power * .74, t)
    set(this.siteBed.cutoff, bed * (1 + .17 * Math.sin(t)), t)
    set(this.siteTone.pitch, hz * (1 + .009 * Math.sin(9 * t)), t)
    set(this.siteTone.level, nearby * power * rotor * (rocket ? .172 : .068), t)
  }

  update(dt, race, tunnel = 0) {
    if (!this.active || this.paused || dt <= 0) return
    const t = this.ctx.currentTime, p = race.cars[0]
    const listener = race.track.sample(p.distance, p.offset)
    this.drivetrain(dt, p, t)
    this.chassis(dt, p, t, race.track, tunnel, race.specs?.[0]?.base)
    this.wreckAudio(p, 0, t, true)
    this.traffic(dt, race, listener, t)
    this.acoustics(race.track, p, tunnel, t)
    this.landmarks(race, listener, t)
    Object.assign(this.last, {nitro: p.nitro, landing: p.landing, hit: p.hit, jump: p.jump,
      speed: p.speed, distance: p.distance})
  }

  pause(value) {
    if (!this.active || this.paused === !!value) return
    this.paused = !!value
    // AudioContext clock also freezes pending one-shots and the score cursor.
    if (this.paused) this.ctx.suspend().catch(() => {})
    else this.ctx.resume().catch(() => {})
  }

  mute(value) {
    this.muted = !!value
    if (!this.active) return
    const ctx = this.ctx
    if (!value && !this.paused && ctx.state === 'suspended') ctx.resume().catch(() => {})
    set(this.master.gain, value ? 0 : .76, ctx.currentTime, .012)
  }

  stop() {
    if (!this.active) return
    this.active = false
    const now = this.ctx.currentTime
    if (this.paused) this.master.gain.setValueAtTime(0, now)
    set(this.master.gain, 0, now, .008)
    for (const src of this.sources) src.stop(now + .07)
    if (this.paused) this.ctx.resume().catch(() => {})
  }
}
