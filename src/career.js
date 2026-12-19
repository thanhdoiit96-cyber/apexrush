import {tr,locale,decimal,carCount} from './i18n.js'
export const LM=7
// Save files and room membership use stable zero-based garage slots.
export const starter=1
export const prices=[
 185000,0,0,36000,265000,195000,132000,148000,
 210000,300000,82000,69000,22000,18000,52000,32000,
 112000,225000,172000,156000,42000,92000,138000,48000
]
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
 return {
  pricing:2,legacy,
  balance:int(raw?.balance),races:int(raw?.races),owned:prices.map((cost,i)=>!cost||raw?.owned?.[i]===true||(i===LM&&raw?.lm===true)),
  stamps:Array.from({length:8},(_,i)=>int(raw?.stamps?.[i],15)),
  upgrades:Array.from({length:prices.length},(_,i)=>Object.fromEntries(
   Object.keys(parts).map(k=>[k,int(raw?.upgrades?.[i]?.[k],3)])))
 }
}
export function offer(profile,car,key){
 if(key==='unlock')return Number.isInteger(car)&&prices[car]&&carLocked(profile,car)?{cost:prices[car]}:null
 if(!profile.upgrades[car]||carLocked(profile,car)||!Object.hasOwn(parts,key))return null
 const lvl=profile.upgrades[car][key],cost=parts[key].prices[lvl]
 return cost?{cost,level:lvl+1}:null
}
export function purchase(profile,car,key){
 const item=offer(profile,car,key)
 if(!item||profile.balance<item.cost)return false
 profile.balance-=item.cost
 if(key==='unlock')profile.owned[car]=true
 else profile.upgrades[car][key]=item.level
 return true
}

const goals=[
 [3,2,1,1],[3,2.5,1.2,1],[3,3,.9,1],[2,2.5,1,1],
 [2,3,1.5,1],[2,3,1.8,2],[2,3.5,1.5,1],[1,4,1.8,2]
]
const seconds=n=>decimal((Math.floor(n*10+1e-6)/10).toFixed(1))+' s'
export function missions(track,p={}){
 const [rank,drift,air,kills]=goals[track]
 const timer=(title,tag,n,goal,pay)=>({
  title,tag,value:seconds(n),target:seconds(goal),pay,ok:n+1e-8>=goal
 })
 return [
  {title:tr('Về đích'),tag:tr('Đích'),value:p.rank?'#'+p.rank:'–',target:rank===1?tr('Hạng nhất'):'Top '+rank,pay:250+(3-rank)*75,ok:p.rank>0&&p.rank<=rank},
  timer(tr('Drift tích lũy'),'Drift',p.totalDrift||0,drift,200),
  timer(tr('Thời gian bay'),tr('Bay'),p.totalAir||0,air,200),
  {title:tr('Phá xe đối thủ'),tag:tr('Phá xe'),value:String(p.kills||0),target:carCount(kills),pay:300*kills,ok:p.kills>=kills}
 ]
}
// A result belongs to a single race instance. Re-rendering or resuming the
// post-finish camera must never pay it again.
const paid=new WeakMap()
export function settle(profile,race){
 if(paid.has(race))return paid.get(race)
 const p=race.cars[0]
 if(!race.finished||!p.finished||!Number.isFinite(p.finishTime)||p.rank<1||p.rank>6)return null
 const id=race.track.id,goals=missions(id,p)
 const base=[600,450,350,260,200,150][p.rank-1]*race.laps
 const mask=goals.reduce((n,g,i)=>n|(Number(g.ok)<<i),0)
 const bonus=goals.reduce((n,g)=>n+(g.ok?g.pay:0),0)
 const total=base+bonus
 profile.stamps[id]|=mask
 profile.balance+=total;profile.races++
 const receipt={goals,base,bonus,total,balance:profile.balance,rank:p.rank,finishTime:p.finishTime,
  table:race.cars.map(c=>({id:c.id,name:c.name,rank:c.rank,time:c.finished?c.finishTime:null,
   gap:Math.max(0,Math.round(race.goal-c.distance))})).sort((a,b)=>a.rank-b.rank)}
 paid.set(race,receipt)
 return receipt
}
