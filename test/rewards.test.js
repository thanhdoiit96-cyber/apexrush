import {test} from 'node:test'
import assert from 'node:assert/strict'
import {career,finishPay,missions,offer,purchase,settle} from '../src/career.js'
import {achievements,awardValue,driverTitles} from '../src/achievements.js'
import {profile,validProgress} from '../src/profile.js'

function race(rank=1,laps=2,difficulty=1,id=0){
 return {finished:true,laps,difficulty,track:{id},
  cars:[{finished:true,rank,finishTime:90,totalDrift:5,totalAir:2,kills:2}]}
}

test('all ranks pay 80% of their former rate and repeatable missions pay independently from awards',()=>{
 for(let rank=1;rank<=6;rank++){
  assert.equal(finishPay(rank,1,0),[1500,1150,900,700,550,450][rank-1]*.8)
  if(rank>1)assert.ok(finishPay(rank,2,1)<finishPay(rank-1,2,1))
  for(const difficulty of [0,1,2])for(const laps of [1,2,3]){
   const bank=career(),r=race(rank,laps,difficulty,7)
   const receipt=settle(bank,r)
   assert.equal(receipt.base,finishPay(rank,1,0)*laps*(100+20*difficulty)/100)
   assert.equal(receipt.bonus,rank===1?2240:1600)
   assert.equal(receipt.total,bank.balance)
   assert.ok(validProgress(career(),bank))
  }
 }
 const bank=career()
 assert.equal(settle(bank,race()).total,4400)
 assert.equal(settle(bank,race()).total,4400)
 const hard=settle(bank,race(1,3,2,7))
 assert.equal(hard.base+hard.bonus,7280)
 assert.equal(hard.rewards.earned[0].id,'star')
 assert.equal(settle(bank,{...race(),online:true}),null)
 assert.equal(settle(bank,{...race(),finished:false}),null)
 assert.equal(bank.balance,17040)
})

test('each mission and title pays the reduced amount shown in the menu',()=>{
 assert.deepEqual(missions(0).map(g=>g.pay),[400,320,320,480])
 assert.deepEqual(missions(5).map(g=>g.pay),[520,320,320,960])
 assert.deepEqual(missions(7).map(g=>g.pay),[640,320,320,960])
 assert.deepEqual(driverTitles(achievements(career())).map(t=>t.pay),[2400,4800,9600,16000,28000,48000])
})

test('a paid legacy medal keeps its full value and the next medal pays the new rate once',()=>{
 const old=career({races:1,records:{laps:3,driftMs:2000},stamps:Array(8).fill(0).map((_,i)=>i===7?15:0),
  balance:9100+1200,awardCredits:1200})
 assert.equal(old.balance,10300)
 assert.equal(offer(old,1,'engine').rewards.total,0)
 assert.ok(validProgress(career(),old,true))
 const bank=career(old)
 const result=settle(bank,race(1,3,2,0))
 assert.equal(result.rewards.total,960)
 assert.equal(result.rewards.backpay,0)
 assert.equal(bank.awardCredits,2160)
 assert.equal(bank.balance,10300+5040+1520+960)
 assert.ok(validProgress(old,bank))
 assert.ok(validProgress(career(),bank,true))
 const saved=profile({career:bank}).career
 assert.deepEqual(saved,bank)
 assert.equal(settle(saved,race()).rewards.total,0)
 assert.ok(validProgress(bank,saved))
})

test('only pre-cut races may use the higher ceiling when syncing offline progress',()=>{
 const old=career({races:1,records:{laps:3},balance:9100})
 const pending=career({races:2,records:{laps:6},balance:18200})
 assert.ok(validProgress(old,pending,false,true))
 assert.ok(!validProgress(old,pending))
 const bank=career(old)
 settle(bank,race(1,3,2,7))
 assert.ok(validProgress(old,bank))
 assert.ok(!validProgress(old,{...bank,balance:bank.balance+1}))
 assert.ok(!validProgress(career(),{...bank,balance:bank.balance+1},true))
})

test('one finish can earn five medal tiers and a title, exactly once across a save and reload',()=>{
 const bank=career(),r=race()
 r.attempt={car:1,drift:8.2}
 const receipt=settle(bank,r)
 const pay=960+2000+4000+7200+12000+2400
 assert.deepEqual(receipt.rewards.earned.map(a=>a.id),['slide','slide','slide','slide','slide','title'])
 assert.equal(receipt.rewards.total,pay)
 assert.equal(receipt.total,pay+4400)
 assert.equal(settle(bank,r),receipt)
 assert.equal(bank.balance,pay+4400)
 const saved=profile({career:bank}).career
 assert.ok(validProgress(career(),saved))
 const replay=settle(saved,{...r})
 assert.equal(replay.rewards.total,0)
 assert.equal(saved.balance,pay+8800)
 assert.ok(validProgress(bank,saved))
})

test('earlier medals are paid once without announcing them again or funding an unaffordable purchase',()=>{
 const old=career({races:1,stamps:[15],balance:1199})
 assert.equal(offer(old,1,'engine').rewards.backpay,1920)
 assert.equal(purchase(old,1,'engine'),false)
 assert.equal(old.balance,1199)
 const bank=career(old)
 const first=settle(bank,race())
 assert.deepEqual(first.rewards,{backpay:1920,total:1920,earned:[]})
 assert.equal(bank.balance,1199+1920+4400)
 assert.ok(validProgress(old,bank))
 const copy=career(bank)
 assert.ok(purchase(copy,1,'engine'))
 assert.equal(copy.balance,bank.balance-1200)
 assert.ok(validProgress(bank,copy))
 assert.ok(!validProgress(bank,{...copy,balance:copy.balance+1920}))
 assert.ok(!validProgress(bank,{...copy,awardCredits:0}))
 assert.ok(!validProgress(bank,{...copy,awardCredits:2880,balance:copy.balance+960}))
})

test('the garage pays new medals and titles together and the server accepts batched progress',()=>{
 const bank=career()
 for(let i=0;i<25;i++)settle(bank,race(1,2,1,i%2))
 const before=career(bank)
 for(const i of [13,12,15])assert.ok(purchase(bank,i,'unlock'))
 assert.equal(bank.balance,before.balance-18000-22000-32000+960+2400)
 assert.ok(validProgress(before,bank))
 assert.ok(validProgress(career(),bank,true))
 assert.equal(awardValue(achievements(bank)),bank.awardCredits)
 assert.deepEqual(driverTitles(achievements(bank)).map(t=>t.target),[5,15,30,60,90,120])
})
