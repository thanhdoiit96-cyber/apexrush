import {tr,locale,decimal,carCount} from './i18n.js'
import {achievements,awardPayout} from './achievements.js'
export const LM=7
// Save files and room membership use stable zero-based garage slots.
export const starter=1
// Append new slots here. A replacement keeps its slot and needs a paint
// migration in profile.js. Do not let an importer's array order move saves.
const slots=[
 ['senna',185000],['zproto',0],['challenger',0],['supra',36000],
 ['valkyrie',265000],['gemera',195000],['roadster',132000],['sto',148000],
 ['sian',210000],['p1gtr',300000],['c8',82000],['gtr20',69000],
 ['luxa',22000],['vf3',18000],['modelx',52000],['vf9',32000],
 ['gt3',112000],['revuelto',225000],['endurance',172000],['hypercar',156000],
 ['rally',42000],['wedge',92000],['streamliner',138000],['m4g82',48000]
]
export const garageKeys=slots.map(([key])=>key)
export const prices=slots.map(([,price])=>price)
export function carLocked(profile,index){
 return !Number.isInteger(index)||!profile.owned[index]
}
export const parts={
 engine:{title:'Động cơ',detail:'Tăng tốc +6% · Tốc độ tối đa +4%',prices:[1200,3600,9600]},
 grip:{title:'Lốp & hệ treo',detail:'Độ bám +5%',prices:[900,2700,7200]},
 boost:{title:'Bình nitro',detail:'Lực đẩy +8% · Tiêu hao −6%',prices:[1000,3000,8000]}
}
// Each level adds a percentage of the stock value, never the preceding level.
export function upgradeFactors(upgrades){
 const level=key=>Math.min(3,Math.max(0,Math.trunc(Number(upgrades?.[key])||0)))
 const engine=level('engine'),grip=level('grip'),boost=level('boost')
 return {speed:1+.04*engine,accel:1+.06*engine,handling:1+.05*grip,force:1+.08*boost,drain:1-.06*boost}
}
const int=(v,limit=1e9)=>Number.isSafeInteger(v)?Math.max(0,Math.min(limit,v)):0
export const credits=n=>n.toLocaleString(locale())+' CR'
export function career(raw={}){
 // Preserve the pre-rebalance purchase history of an offline guest. A new
 // purchase never updates this snapshot or inherits an old price.
 const old=raw?.pricing===2?raw.legacy:raw?.owned?.[0]===true&&Array.isArray(raw.owned)
  ?raw.owned.map((owned,i)=>owned?raw.upgrades?.[i]??{}:null):null
 const legacy=old?.[0]&&old[1]&&old[2]?prices.map((_,i)=>old[i]?Object.fromEntries(
  Object.keys(parts).map(k=>[k,int(old[i][k],3)])):null):null
 const bank={
  pricing:2,legacy,awardCredits:int(raw?.awardCredits),
  balance:int(raw?.balance),races:int(raw?.races),owned:prices.map((cost,i)=>!cost||raw?.owned?.[i]===true||(i===LM&&raw?.lm===true)),
  stamps:Array.from({length:courseCount},(_,i)=>int(raw?.stamps?.[i],15)),
  upgrades:Array.from({length:prices.length},(_,i)=>Object.fromEntries(
   Object.keys(parts).map(k=>[k,int(raw?.upgrades?.[i]?.[k],3)])))
 }
 bank.records=records(raw?.records,bank)
 // Freeze pre-cut progress on first load. Old CR stay in the wallet and
 // only these races can use the former payout ceiling when syncing.
 const prior=raw?.legacyRewards??{races:bank.races,laps:bank.records.laps,awardCredits:bank.awardCredits}
 bank.legacyRewards={races:int(prior.races,bank.races),laps:int(prior.laps,bank.records.laps),
  awardCredits:int(prior.awardCredits,bank.awardCredits)}
 return bank
}

// Only the first three bronze requirements changed. Preserve those old
// medals once on import, without guessing old wins or driving statistics.
function records(raw,bank){
 const owned=bank.upgrades.filter((_,i)=>bank.owned[i])
 const original=Number(bank.races>0)|
  (Number(owned.some(u=>u.engine+u.grip+u.boost>0))<<1)|
  (Number(bank.stamps.includes(15))<<2)
 const wins=int(raw?.wins,bank.races)
 const streak=int(raw?.streak,wins)
 return {
  original:raw==null?original:int(raw.original,7)&original,
  laps:Math.max(bank.races,int(raw?.laps,bank.races*3)),
  wins,streak,bestStreak:Math.max(streak,int(raw?.bestStreak,wins)),
  hard:int(raw?.hard,wins),stock:int(raw?.stock,wins),noBoost:int(raw?.noBoost,wins),
  clean:int(raw?.clean,bank.races),rolls:int(raw?.rolls),cuts:int(raw?.cuts),
  driftMs:int(raw?.driftMs),draftMs:int(raw?.draftMs),kills:int(raw?.kills),
  cars:bank.owned.map((owned,i)=>owned&&raw?.cars?.[i]===true),
  // Bit 0 = podium over three laps, 1 = win, 2 = Hard win with all four missions.
  tracks:bank.stamps.map((_,i)=>int(raw?.tracks?.[i],7))
 }
}
function recordFinish(bank,race,p,mask){
 const stats=bank.records,attempt=race.attempt
 stats.laps+=race.laps
 // Streaks are consecutive eligible finishes. A shorter or Easy race
 // pauses the run. A loss in a qualifying race breaks it.
 if(!(race.difficulty>=1&&race.laps>=2)||!attempt)return
 const won=p.rank===1,id=race.track.id
 stats.streak=won?stats.streak+1:0
 stats.bestStreak=Math.max(stats.streak,stats.bestStreak)
 stats.rolls+=int(attempt.rolls)
 stats.cuts+=int(attempt.cuts)
 stats.kills+=int(p.kills)
 stats.draftMs+=int(Math.round(attempt.draft*1000))
 stats.driftMs=Math.max(stats.driftMs,int(Math.round(attempt.drift*1000)))
 if(p.rank<=3){
  if(race.laps===3)stats.tracks[id]|=1
  if(p.damage===0&&!p.wreckCount&&!attempt.resets)stats.clean++
 }
 if(!won)return
 stats.wins++
 stats.tracks[id]|=2
 if(bank.owned[attempt.car])stats.cars[attempt.car]=true
 if(attempt.stock)stats.stock++
 if(!attempt.boosted)stats.noBoost++
 if(race.difficulty===2){
  stats.hard++
  if(mask===15)stats.tracks[id]|=4
 }
}
export function offer(profile,car,key){
 const next={...profile}
 let cost,level
 if(key==='unlock'){
  if(!Number.isInteger(car)||!prices[car]||!carLocked(profile,car))return null
  cost=prices[car]
  next.owned=profile.owned.slice()
  next.owned[car]=true
 }else{
  if(!profile.upgrades[car]||carLocked(profile,car)||!Object.hasOwn(parts,key))return null
  const lvl=profile.upgrades[car][key]
  cost=parts[key].prices[lvl]
  if(!cost)return null
  level=lvl+1
  next.upgrades=profile.upgrades.slice()
  next.upgrades[car]={...profile.upgrades[car],[key]:level}
 }
 const rewards=awardPayout(achievements(profile),achievements(next),profile)
 return {cost,level,rewards}
}
export function purchase(profile,car,key){
 const item=offer(profile,car,key)
 if(!item||profile.balance<item.cost)return false
 profile.balance+=item.rewards.total-item.cost
 profile.awardCredits+=item.rewards.total
 if(key==='unlock')profile.owned[car]=true
 else profile.upgrades[car][key]=item.level
 return true
}

const goals=[
 [3,2,1,1],[3,2.5,1.2,1],[3,3,.9,1],[2,2.5,1,1],
 [2,3,1.5,1],[2,3,1.8,2],[2,3.5,1.5,1],[1,4,1.8,2],
 [2,3.5,1.3,1],[2,4.5,1.4,1],[1,3,1.6,1]
]
export const courseCount=goals.length
const perLap=[1200,920,720,560,440,360]
export const difficultyBonus=[0,20,40]
export function finishPay(rank,laps,difficulty=1){
 return perLap[rank-1]*laps*(100+difficultyBonus[difficulty])/100
}
const seconds=n=>decimal((Math.floor(n*10+1e-6)/10).toFixed(1))+' s'
export function missions(track,p={}){
 const [rank,drift,air,kills]=goals[track]
 const timer=(title,tag,n,goal,pay)=>({
  title,tag,value:seconds(n),target:seconds(goal),pay,ok:n+1e-8>=goal
 })
 return [
  {title:tr('Về đích'),tag:tr('Đích'),value:p.rank?'#'+p.rank:'–',target:rank===1?tr('Hạng nhất'):'Top '+rank,pay:400+(3-rank)*120,ok:p.rank>0&&p.rank<=rank},
  timer(tr('Drift tích lũy'),'Drift',p.totalDrift||0,drift,320),
  timer(tr('Thời gian bay'),tr('Bay'),p.totalAir||0,air,320),
  {title:tr('Phá xe đối thủ'),tag:tr('Phá xe'),value:String(p.kills||0),target:carCount(kills),pay:480*kills,ok:p.kills>=kills}
 ]
}
export const maxMissionPay=Math.max(...goals.map((_,id)=>missions(id).reduce((sum,g)=>sum+g.pay,0)))
// A result belongs to a single race instance. Re-rendering or resuming the
// post-finish camera must never pay it again.
const paid=new WeakMap()
export function settle(profile,race){
 if(paid.has(race))return paid.get(race)
 const p=race.cars[0]
 if(race.online||!race.finished||!p.finished||!Number.isFinite(p.finishTime)||!Number.isInteger(p.rank)||p.rank<1||p.rank>6||
  ![1,2,3].includes(race.laps)||![0,1,2].includes(race.difficulty??1))return null
 const id=race.track.id,goals=missions(id,p)
 const base=finishPay(p.rank,race.laps,race.difficulty??1)
 const mask=goals.reduce((n,g,i)=>n|(Number(g.ok)<<i),0)
 const bonus=goals.reduce((n,g)=>n+(g.ok?g.pay:0),0)
 const before=achievements(profile)
 profile.stamps[id]|=mask
 profile.races++
 recordFinish(profile,race,p,mask)
 const rewards=awardPayout(before,achievements(profile),profile)
 const total=base+bonus+rewards.total
 profile.awardCredits+=rewards.total
 profile.balance+=total
 const receipt={goals,base,bonus,rewards,total,balance:profile.balance,rank:p.rank,finishTime:p.finishTime,
  table:race.cars.map(c=>({id:c.id,name:c.name,rank:c.rank,time:c.finished?c.finishTime:null,
   gap:Math.max(0,Math.round(race.goal-c.distance))})).sort((a,b)=>a.rank-b.rank)}
 paid.set(race,receipt)
 return receipt
}
