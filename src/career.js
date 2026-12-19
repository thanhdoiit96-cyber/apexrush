export const LM=7
// Stable garage order, including the original Vesper LM and the three electric SUVs.
export const prices=[0,0,0,900,1400,1800,2100,3000,3600,4200,2800,1600,3900,1200,1700,2200,0,0,0,0,0,0,0,0]
export function carLocked(profile,index){
 return !Number.isInteger(index)||!profile.owned[index]
}
export const parts={
 engine:{title:'Động cơ',detail:'Tăng tốc +3% · Tốc độ tối đa +1,5%',prices:[500,950,1550]},
 grip:{title:'Lốp & hệ treo',detail:'Độ bám +3,5%',prices:[400,800,1200]},
 boost:{title:'Bình nitro',detail:'Lực đẩy +5% · Tiêu hao −4%',prices:[450,850,1400]}
}
const int=(v,limit=1e9)=>Number.isSafeInteger(v)?Math.max(0,Math.min(limit,v)):0
export const credits=n=>n.toLocaleString('vi-VN')+' CR'
export function career(raw={}){
 return {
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
const seconds=n=>(Math.floor(n*10+1e-6)/10).toFixed(1).replace('.',',')+' s'
export function missions(track,p={}){
 const [rank,drift,air,kills]=goals[track]
 const timer=(title,tag,n,goal,pay)=>({
  title,tag,value:seconds(n),target:seconds(goal),pay,ok:n+1e-8>=goal
 })
 return [
  {title:'Về đích',tag:'Đích',value:p.rank?'#'+p.rank:'–',target:rank===1?'Hạng nhất':'Top '+rank,pay:250+(3-rank)*75,ok:p.rank>0&&p.rank<=rank},
  timer('Drift tích lũy','Drift',p.totalDrift||0,drift,200),
  timer('Thời gian bay','Bay',p.totalAir||0,air,200),
  {title:'Phá xe đối thủ',tag:'Phá xe',value:String(p.kills||0),target:kills+' xe',pay:300*kills,ok:p.kills>=kills}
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
