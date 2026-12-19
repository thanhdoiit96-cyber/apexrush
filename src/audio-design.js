// Original source sounds built at playback sample rate. A fixed seed makes
// junctions, impacts and notes repeatable in both the game and audio QA.
const tau = Math.PI * 2
const clamp = v => Math.max(0, Math.min(1, v))
function noise(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
}

// Two decaying resonances per particle, with irregular bounce intervals.
// Reused for small aggregate hits, loose bodywork and burning fuel.
function scatter(data, rate, rand, start, count, span, base, decay, level) {
  for (let k = 0; k < count; k++) {
    const at = Math.round(rate * (start + (rand() + 1) * span * .5))
    const pitch = tau * base * (1 + .62 * rand()) / rate
    const duration = decay * rate * (1 + rand() * .42)
    const amp = level * (.64 + .33 * rand())
    const damping = Math.exp(-5.7 / duration)
    let env = amp
    for (let i = 0; i < duration && i + at < data.length; i++) {
      data[at + i] += env * (.54 * Math.sin(i * pitch) + .26 * Math.sin(i * pitch * 1.619) + .2 * rand())
      env *= damping
    }
  }
}

// Four-stroke cycle at 2400 rpm. Wrap each pressure tail over the loop
// boundary. Slight timing and amplitude differences vary between firings.
export const cylinders = [10, 4, 8, 8, 6, 12, 0]
export function exhaustBuffer(ctx, index) {
  const fs = ctx.sampleRate, cycles = 16, n = cylinders[index]
  const buffer = ctx.createBuffer(1, Math.round(fs * cycles / 20), fs)
  const data = buffer.getChannelData(0), rand = noise(0x88ba + index)
  const resonance = [217, 286, 148, 234, 254, 264][index]
  for (let j = 0; j < cycles * n; j++) {
    const offset = index === 2 ? [0, .22, 0, -.23][j % 4] : .05 * Math.sin(1.8 * (j % n))
    const at = Math.round(data.length * (j + offset + .018 * rand()) / (cycles * n))
    const level = (j % 2 ? .66 : 1) + .11 * rand()
    let flow = 0
    for (let i = 0; i < fs * .032; i++) {
      const t = i / fs, phase = tau * resonance * t
      flow += .31 * (rand() - flow)
      const body = Math.sin(phase) + .46 * Math.sin(phase * 2.42)
      const crack = .48 * Math.sin(phase * 5.15) + .83 * flow
      data[(at + i + data.length) % data.length] += level *
        (body * Math.exp(-164 * t) + crack * Math.exp(-485 * t))
    }
  }
  for (let i = 0; i < data.length; i++) data[i] = Math.tanh(data[i] * .81)
  return buffer
}

export function materials(ctx) {
  const fs = ctx.sampleRate
  const mono = length => ctx.createBuffer(1, Math.round(fs * length), fs)
  const blast = mono(1.67), flame = mono(2.86), stones = mono(1.45), rubber = mono(1.57)
  const b = blast.getChannelData(0), f = flame.getChannelData(0)
  const s = stones.getChannelData(0), r = rubber.getChannelData(0)
  const rand = noise(0x517801)
  let body = 0, rasp = 0, bass = 0
  for (let i = 0; i < b.length; i++) {
    const t = i / fs
    const n = rand()
    body += (n - body) * .061
    rasp += (n - rasp) * .41
    bass += (body - bass) * .018
    const pressure = Math.sin(tau * (36 * t + 3.9 * (1 - Math.exp(-38 * t))))
    const shock = .88 * pressure * Math.exp(-8.3 * t) + 1.5 * n * Math.exp(-45 * t)
    const crash = 3.5 * body * Math.exp(-4.8 * t) + 3 * bass * Math.exp(-2.7 * t)
    const crush = Math.sin(72 * t + Math.sin(t * 54)) * rasp * 1.2 * Math.exp(-3.9 * t)
    b[i] = (shock + crash + crush) * clamp(t * 800) * clamp((1.67 - t) * 12)
  }
  scatter(b, fs, rand, .044, 12, .24, 463, .21, .49)
  scatter(b, fs, rand, .163, 25, .58, 1630, .14, .24)
  scatter(b, fs, rand, .496, 17, 1, 2480, .086, .14)
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(1.27 * b[i])
  body = 0
  for (let i = 0; i < f.length; i++) {
    const t = i / fs
    const n = rand()
    body += (n - body) * .045
    rasp += (n - rasp) * .32
    const swell = .6 + .23 * Math.sin(11 * t + Math.cos(19 * t)) + .14 * Math.sin(28 * t)
    f[i] = swell * (1.75 * body + .17 * rasp)
  }
  scatter(f, fs, rand, 0, 142, 2.84, 2930, .024, .52)
  scatter(s, fs, rand, 0, 172, 1.43, 2630, .028, .62)
  scatter(s, fs, rand, .015, 59, 1.39, 558, .06, .51)
  // Tread stretching and releasing. The two resonators lose phase lock with
  // each stick-slip event instead of generating a sustained pure tone.
  let angle = 0, warp = 0, contact = 0
  for (let i = 0; i < r.length; i++) {
    const t = i / fs
    warp += .016 * (rand() - warp)
    contact += .002 * (rand() - contact)
    angle += tau * (861 + 211 * warp + 41 * Math.sin(t * 39) + 33 * Math.sin(t * 17)) / fs
    const chatter = Math.sin(angle + 2.7 * warp) * .41 + Math.sin(1.048 * angle + contact * 8) * .31
    r[i] = (.53 + .23 * Math.cos(61 * t) + contact * 3.1) * (chatter + .18 * Math.sin(angle * 2.31))
  }
  for (const arr of [r, s, f]) {
    const n = Math.round(.008 * fs)
    for (let i = 0; i < n; i++) {
      arr[i] *= i / n
      arr[arr.length - 1 - i] *= i / n
    }
  }
  // Initial chassis load, short buckling impulses, then loose glass.
  const crumple = mono(.96), metal = crumple.getChannelData(0)
  for (const start of [0, .026, .063, .119, .191]) {
    const pitch = 82 + 35 * rand()
    for (let i = 0; i < .32 * fs; i++) {
      const t = i / fs, phase = tau * pitch * t
      const thunk = Math.sin(phase + 1.7 * (1 - Math.exp(-85 * t)))
      const ring = Math.sin(phase * 4.8) + .5 * Math.sin(phase * 8.13)
      metal[Math.round(start * fs) + i] += Math.exp(-start * 9) *
        (thunk * Math.exp(-22 * t) + .39 * ring * Math.exp(-32 * t) + rand() * Math.exp(-105 * t))
    }
  }
  scatter(metal, fs, rand, .01, 27, .17, 615, .13, .48)
  scatter(metal, fs, rand, .07, 45, .32, 3440, .066, .31)
  scatter(metal, fs, rand, .29, 28, .55, 1840, .094, .13)
  for (let i = 0; i < metal.length; i++) metal[i] = Math.tanh(metal[i])
  // Excite a bank of damped panel modes with a short contact pulse.
  // Longer irregular bursts give sheet metal time to flex between folds.
  const panel=mono(.82),shell=panel.getChannelData(0)
  for(const [hz,decay,level] of [[54,9,.51],[91,13,.35],[176,17,.31],[316,21,.21],[549,16,.11],[948,28,.085]]){
    const r=Math.exp(-decay/fs),w=tau*hz/fs,a=2*r*Math.cos(w)
    let prev=0,older=0
    for(let i=0;i<shell.length;i++){
      const t=i/fs
      const impulse=i===0?1:rand()*(.128*Math.exp(-152*t)+.024*Math.exp(-31*t))
      const value=a*prev-r*r*older+impulse*Math.sin(w)
      older=prev;prev=value
      shell[i]+=level*value
    }
  }
  for(let i=0;i<shell.length;i++)shell[i]=Math.tanh(shell[i])
  const shards=mono(1.15),glass=shards.getChannelData(0)
  for(const [at,count,span,volume] of [[.025,66,.15,.37],[.15,38,.32,.2],[.46,31,.54,.09]]){
    scatter(glass,fs,rand,at,count,span,3970,.096,volume)
    scatter(glass,fs,rand,at,count>>2,span,1260,.142,volume*.68)
  }
  const scrape=mono(1.68),edge=scrape.getChannelData(0)
  let rough=0,resonance=0,phase=0
  for(let i=0;i<edge.length;i++){
    const t=i/fs,n=rand()
    rough+=.014*(n-rough)
    resonance+=.32*(n-resonance)
    phase+=tau*(1230+500*rough+150*Math.sin(16*t))/fs
    const drag=.62+.19*Math.sin(83*t+Math.sin(23*t))+rough*1.7
    edge[i]=drag*(.47*resonance+.12*n+.11*Math.sin(phase))*clamp(t*60)*clamp((1.68-t)*60)
  }
  scatter(edge,fs,rand,.02,33,1.53,560,.058,.24)
  return {blast, flame, stones, rubber, crumple, panel, shards, scrape}
}

// Sixteen bars at 128 BPM. Delayed notes wrap across the loop boundary.
export function raceTheme(fs) {
  const beat = 60 / 128, frames = Math.round(64 * beat * fs)
  const left = new Float32Array(frames), right = new Float32Array(frames)
  const rand = noise(5372)
  function pluck(at, midi, length, level, pan) {
    const start = Math.round(at * beat * fs)
    const hz = 440 * 2 ** ((midi - 69) / 12)
    const n = Math.round(length * beat * fs)
    for (let i = 0; i < n; i++) {
      const phase = tau * hz * i / fs
      const shape = Math.sin(phase) + .32 * Math.sin(2 * phase) + .13 * Math.sin(3 * phase)
      const sample = level * shape * clamp(i / (.006 * fs)) * (1 - i / n) ** 2
      const j = (start + i) % frames, echo = (j + Math.round(.75 * beat * fs)) % frames
      left[j] += sample * (1 - pan)
      right[j] += sample * (1 + pan)
      left[echo] += .17 * sample * (1 + pan)
      right[echo] += .17 * sample * (1 - pan)
    }
  }
  const changes = [38, 34, 41, 36, 38, 34, 36, 33]
  for (let bar = 0; bar < 16; bar++) {
    const root = changes[bar % 8], base = bar * 4
    const chord = [0, root === 38 || root === 33 ? 3 : 4, 7, 12, 14]
    for (let step = 0; step < 8; step++) {
      const at = base + step / 2
      pluck(at, root + (step === 5 ? 12 : 0), .62, step % 2 ? .088 : .055, 0)
      const index = [0, 2, 1, 3, 2, 4, 3, 2][(step + (bar % 2) * 3) % 8]
      if (step % 2 || bar >= 8) pluck(at, root + 12 + chord[index], .86, .034, step % 3 ? -.35 : .35)
      const kick = step % 2 === 0, snare = step % 4 === 2
      const start = Math.round(at * beat * fs)
      let previous = 0
      for (let i = 0; i < .22 * fs; i++) {
        const t = i / fs, noise = rand()
        const drum = kick ? .17 * Math.sin(tau * (49 * t + 2.6 * (1 - Math.exp(-52 * t)))) * Math.exp(-27 * t) : 0
        const hat = (noise - previous) * .024 * Math.exp(-58 * t)
        const sample = drum + (snare ? noise * .062 * Math.exp(-24 * t) : 0)
        left[start + i] += sample + hat
        right[start + i] += sample + .68 * hat
        previous = noise
      }
    }
    if (bar % 4 >= 2) {
      for (const [at, degree] of [[.25, 2], [1.5, 1], [2.75, 0]]) pluck(base + at, root + 24 + chord[degree], 1.6, .035, .2)
    }
  }
  return [left, right]
}

export function podium(fs, place) {
  const frames = Math.round(fs * 3.3)
  const rand = noise(0x9e877)
  const l = new Float32Array(frames), r = new Float32Array(frames)
  // A syncopated brass figure with a descending response off the podium.
  const gold = place === 1, medal = place <= 3
  const motif = gold ? [62,69,74,73,76,81] : medal ? [62,66,69,73,69,74] : [62,65,69,67,65,62]
  const starts = [0,.184,.365,.743,1.02,1.284]
  function note(at, midi, seconds, amp, pan, bright) {
    const f = 440 * Math.pow(2, (midi - 69) / 12), offset = Math.round(at * fs)
    const count = Math.min(l.length - offset, Math.round(seconds * fs))
    const left = Math.sqrt(.5 - pan * .5) * amp
    const right = Math.sqrt(.5 + pan * .5) * amp
    let phase = 0
    for (let i = 0; i < count; i++) {
      const t = i / fs
      const envelope = clamp(t * 68) * Math.exp(-1.7 * i / count) * clamp((1 - i / count) * 3)
      phase += tau * f / fs * (1 - .021 * Math.exp(-88 * t) + .0018 * Math.sin(34 * t))
      const v = Math.sin(phase)
      const harmonics = .33 * Math.sin(2 * phase) + .21 * Math.sin(3 * phase) + .1 * Math.sin(5 * phase)
      const y = (v + bright * harmonics * Math.exp(-1.45 * t)) * envelope
      l[offset + i] += y * left
      r[offset + i] += y * right
    }
  }
  motif.forEach((midi, i) => {
    const at = starts[i], last = i === motif.length - 1
    note(at, midi, last ? 1.77 : .36, .31, -.28, 1)
    note(at + .014, midi - 12.055, last ? 1.71 : .39, .23, .36, .87)
    if (i % 2 === 0 || last) {
      const root = last ? 38 : i === 0 ? 38 : i === 2 ? 43 : 45
      note(at, root, last ? 1.88 : .55, .31, 0, .55)
      note(at + .032, root + 19, last ? 1.73 : .51, .125, -.49, .69)
    }
  })
  note(1.32, medal ? 66 : 65, 1.83, .16, -.55, .81)
  note(1.34, 69, 1.79, .15, .59, .73)
  note(1.39, 74, 1.62, .12, .21, .53)
  for (const at of [0,.365,.743,1.284]) {
    const j = Math.round(fs * at)
    for (let i = 0; i < fs * .49; i++) {
      const t = i / fs
      const hit = Math.sin(tau * (55 * t + 2.3 * (1 - Math.exp(-47 * t)))) * .56 * Math.exp(-12 * t)
      const rim = .23 * rand() * Math.exp(-33 * t)
      l[j + i] += hit + rim
      r[j + i] += hit + rim * .74
    }
  }
  for (let i = 0; i < l.length; i++) {
    const dl = i - Math.round(.103 * fs), dr = i - Math.round(.137 * fs)
    const fade = clamp((l.length - 1 - i) / (.2 * fs))
    l[i] = Math.tanh(l[i] + (dl >= 0 ? .29 * r[dl] : 0)) * fade
    r[i] = Math.tanh(r[i] + (dr >= 0 ? .24 * l[dr] : 0)) * fade
  }
  return [l,r]
}
