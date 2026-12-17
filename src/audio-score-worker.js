import { podium } from './audio-design.js'

// Transfer PCM once per rank group. No decoding, network or shared memory.
self.onmessage = ({data: sampleRate}) => {
  for (const key of [1, 2, 4]) {
    const channels = podium(sampleRate, key)
    self.postMessage({key, channels}, channels.map(c => c.buffer))
  }
  self.close()
}
