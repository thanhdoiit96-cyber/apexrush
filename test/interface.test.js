import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hudStyle,hudStyles} from '../src/instruments.js'
import {setLanguage,tr,lapCount,carCount,decimal} from '../src/i18n.js'
import {credits,missions} from '../src/career.js'
import {profile} from '../src/profile.js'
import {shiftCue} from '../src/vehicleDynamics.js'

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
