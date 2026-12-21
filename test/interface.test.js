import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hudStyle,hudStyles} from '../src/instruments.js'
import {setLanguage,tr,lapCount,carCount,decimal} from '../src/i18n.js'
import {credits,missions} from '../src/career.js'
import {profile} from '../src/profile.js'
import {shiftCue} from '../src/vehicleDynamics.js'
import {preferences,bindings,drivingHelp,rebind,bindingLabel} from '../src/preferences.js'

test('settings are isolated, validated and reset without touching the garage or race records',()=>{
 const career={balance:5000},tune={color:'#ac0034'}
 const saved={career,tune,best:{saigon7:100},track:7,car:3,quality:-1,masterVolume:38,
  language:'en',difficulty:2,muted:true,loadingSong:'carbon-fiber',bindings:bindings()}
 const draft=preferences(saved)
 rebind(draft.bindings,'camera',0,'KeyP')
 assert.equal(saved.bindings.camera[0],'KeyC')
 Object.assign(saved,preferences())
 assert.equal(saved.career,career)
 assert.equal(saved.tune,tune)
 assert.deepEqual([saved.best.saigon7,saved.track,saved.car],[100,7,3])
 assert.deepEqual(preferences(saved),preferences())
 assert.deepEqual([saved.muted,saved.masterVolume,saved.musicVolume,saved.quality,saved.fpsLimit,saved.language,saved.laps],
  [false,100,60,1,-1,'vi',2])
 assert.equal(preferences({blood:false}).crackedGlass,0)
 assert.equal(preferences({effectsVolume:300}).effectsVolume,100)
})

test('binding conflicts swap keys and invalid saved data cannot remove controls',()=>{
 const keys=bindings()
 assert.ok(rebind(keys,'gas',0,'KeyS'))
 assert.equal(keys.brake[0],'KeyW')
 assert.equal(bindingLabel(keys.gas),'S / ↑')
 assert.match(drivingHelp(keys),/S .*↑/)
 assert.match(shiftCue({rpm:900},{},true,false,bindingLabel(keys.gas)),/S \/ ↑/)
 assert.deepEqual(bindings(JSON.parse(JSON.stringify(keys))),keys)
 for(const key of ['Escape','Tab','AltLeft','Enter','<script>'])assert.equal(rebind(keys,'gas',0,key),false)
 keys.brake[0]='KeyS'
 assert.deepEqual(bindings(keys),bindings())
})

test('new HUD layouts are optional and unknown preferences fall back to Vietnamese and twin dials',()=>{
 assert.deepEqual(hudStyles,['classic','compact','digital'])
 for(const id of hudStyles)assert.equal(hudStyle(id),id)
 for(const value of [undefined,null,'unknown',123]){
  assert.equal(hudStyle(value),'classic')
  assert.equal(setLanguage(value),'vi')
 }
 assert.deepEqual(profile({language:'en',hud:'digital'}),profile())
})

test('switching languages changes formatting and cues without changing mission rewards',()=>{
 const p={kills:1,rank:2,totalAir:1.2,totalDrift:2.5,wheelspin:.3}
 const rewards=()=>missions(0,p).map(({pay,ok})=>[pay,ok])
 const before=rewards()
 try{
  setLanguage('en')
  assert.equal(tr('Đường đua'),'Tracks')
  assert.equal(tr('VinFast VF 3'),'VinFast VF 3')
  assert.equal(lapCount(1),'1 lap')
  assert.equal(lapCount(2),'2 laps')
  assert.equal(carCount(1),'1 car')
  assert.equal(credits(4200),'4,200 CR')
  assert.match(shiftCue(p,{},false),/WHEELSPIN/)
  assert.equal(missions(0,p)[1].value,'2.5 s')
  assert.deepEqual(rewards(),before)
 }finally{setLanguage('vi')}
 assert.equal(decimal('3.15'),'3,15')
 assert.equal(credits(4200),'4.200 CR')
 assert.equal(lapCount(2),'2 vòng')
 assert.match(shiftCue(p,{},false),/TRƯỢT BÁNH/)
})
