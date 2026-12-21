import {fpsSetting,qualitySetting} from './framePacing.js'
import {hudStyle} from './instruments.js'
import {loadingTracks} from './loadingTracks.js'
import {tr} from './i18n.js'

export const actions={
 gas:'Ga',brake:'Phanh',left:'Lái trái',right:'Lái phải',drift:'Drift',
 nitro:'Nitro',recover:'Cứu xe',camera:'Camera',mute:'Tắt tiếng'
}
const defaults={
 gas:['KeyW','ArrowUp'],brake:['KeyS','ArrowDown'],left:['KeyA','ArrowLeft'],right:['KeyD','ArrowRight'],
 drift:['Space'],nitro:['ShiftLeft','ShiftRight','KeyN'],recover:['KeyR'],camera:['KeyC'],mute:['KeyM']
}
const allowed=/^(Key[A-Z]|Digit[0-9]|Numpad[0-9]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right))$/
export const bindable=code=>typeof code==='string'&&allowed.test(code)
export const keyLabel=code=>({ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
 ShiftLeft:'Shift L',ShiftRight:'Shift R'})[code]??code.replace(/^(Key|Digit)/,'').replace('Numpad','Num ')
export function bindingLabel(codes){
 return codes.map(keyLabel).join(' / ').replace('Shift L / Shift R','Shift')
}
export function drivingHelp(bindings){
 return ['gas','brake','left','right','drift','nitro','recover','camera']
  .map(action=>bindingLabel(bindings[action])+'  '+tr(actions[action])).join('　')
}
export function bindings(raw){
 const keys=new Set(),result={}
 for(const [action,codes] of Object.entries(defaults)){
  const saved=raw?.[action]
  if(!Array.isArray(saved)||saved.length!==codes.length)return structuredClone(defaults)
  for(const code of saved){
   if(!bindable(code)||keys.has(code))return structuredClone(defaults)
   keys.add(code)
  }
  result[action]=[...saved]
 }
 return result
}
export function rebind(map,action,index,code){
 if(!bindable(code))return false
 const old=map[action][index]
 for(const codes of Object.values(map)){
  const other=codes.indexOf(code)
  if(other!==-1)codes[other]=old
 }
 map[action][index]=code
 return true
}

// Only these fields can be reset or exchanged when switching drivers.
export const soundChannels={masterVolume:'Âm thanh tổng',musicVolume:'Nhạc nền',effectsVolume:'Hiệu ứng'}
export function preferences(raw={}){
 const s={
  language:raw.language==='en'?'en':'vi',hud:hudStyle(raw.hud),
  laps:[1,2,3].includes(raw.laps)?raw.laps:2,difficulty:[0,1,2].includes(raw.difficulty)?raw.difficulty:1,
  quality:qualitySetting(raw.quality),fpsLimit:fpsSetting(raw.fpsLimit),
  crackedGlass:Number(!!(raw.crackedGlass??raw.blood??true)),
  autoGas:raw.autoGas===0?0:1,autoFullscreen:raw.autoFullscreen===0?0:1,
  tiltSteering:raw.tiltSteering===1?1:0,tiltSensitivity:[0,1,2].includes(raw.tiltSensitivity)?raw.tiltSensitivity:1,
  muted:raw.muted===true,loadingSong:loadingTracks.some(song=>song.id===raw.loadingSong)?raw.loadingSong:'auto',
  bindings:bindings(raw.bindings)
 }
 for(const key of Object.keys(soundChannels)){
  const value=raw[key]
  s[key]=Number.isFinite(value)?Math.max(0,Math.min(100,Math.round(value))):key==='musicVolume'?60:100
 }
 return s
}
