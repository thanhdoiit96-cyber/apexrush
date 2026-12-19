// Download the two credited MP3s in public/music-credits.txt to
// tools/audio-sources/{racing,carbon}.mp3. Copy the original MPEG frames
// without a lossy second encode. Web Audio handles the loop boundaries.
import {readFile,writeFile} from 'node:fs/promises'
import {loadingTracks,intro,barsDuration} from '../src/loadingTracks.js'

const cuts={
 racing:{input:'racing',start:19.825,bitrate:320},
 'carbon-fiber':{input:'carbon',start:126.04,bitrate:192}
}
for(const track of loadingTracks){
 const {input,start,bitrate}=cuts[track.id]
 const file=await readFile(new URL('./audio-sources/'+input+'.mp3',import.meta.url))
 // These two CBR originals use MPEG-1 Layer III, 44.1 kHz with CRC.
 const header=Buffer.from([255,250,bitrate===320?224:176,108])
 let pos=file.indexOf(header)
 if(pos<0)throw Error('Unexpected MP3 format for '+input)
 const frames=[]
 while(pos+4<=file.length){
  if(file.readUInt16BE(pos)!==0xfffa||(file[pos+2]&0xfd)!==header[2])throw Error('Unexpected frame at '+pos)
  frames.push(pos)
  pos+=Math.floor(144000*bitrate/44100)+((file[pos+2]>>1)&1)
 }
 const step=1152/44100
 const first=Math.round((start-intro)/step)
 const end=first+Math.ceil((intro+barsDuration(track)+.05)/step)
 if(!frames[end])throw Error('Incomplete audio for '+input)
 const clip=file.subarray(frames[first],frames[end])
 await writeFile(new URL('../public/audio/'+track.id+'.mp3',import.meta.url),clip)
 console.log(track.title,clip.length,'bytes')
}
