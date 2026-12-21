import {tr,locale} from './i18n.js'

export const shelfSize=12
export const metals=['Đồng','Bạc','Vàng','Bạch kim','Kim cương']
const medalPay=[960,2000,4000,7200,12000]
const titles=[
 [5,'Tay lái triển vọng',2400],[15,'Tay đua chuyên nghiệp',4800],
 [30,'Ngôi sao đường đua',9600],[60,'Bậc thầy tốc độ',16000],
 [90,'Nhà vô địch thế giới',28000],[120,'Biểu tượng Apex',48000]
]
export const finishes=['#f0a276','#d0ddeb','#ffd063','#75f2cf','#82cbff']
export const medalCount=all=>all.reduce((sum,a)=>sum+a.level,0)
export const medalTotal=all=>all.length*metals.length
const text=(vi,en)=>locale()==='en-US'?en:vi
const count=(array,test)=>array.filter(test).length

// One trophy per discipline. Each rung can switch from quantity to a more
// demanding condition. A higher medal always requires the earlier ones.
export function achievements(bank){
 const r=bank.records,all=[]
 const circuits=mask=>count(bank.stamps,bits=>(bits&mask)===mask)
 const results=mask=>count(r.tracks,bits=>(bits&mask)===mask)
 const owned=bank.upgrades.filter((_,i)=>bank.owned[i])
 const levels=owned.map(u=>u.engine+u.grip+u.boost)
 const marks=[1,2,4,8].reduce((sum,key)=>sum+circuits(key),0)
 function series(id,title,value,targets,description,changes={}){
  const tiers=targets.map((goal,i)=>{
   const [actual,target,detail]=changes[i]??[value,goal,description(goal)]
   return {id,title:tr(title),rank:i+1,metal:tr(metals[i]),pay:medalPay[i],description:detail,
    value:Math.min(actual,target),target,earned:actual>=target}
  })
  const next=tiers.findIndex(t=>!t.earned)
  const level=next<0?tiers.length:next
  for(const t of tiers)t.earned=t.rank<=level
  all.push({...tiers[next<0?level-1:level],level,earned:level>0,tiers})
 }
 const grandfather=(bit,description)=>r.original&bit?{0:[1,1,tr(description)]}:{}
 series('flag','Chào đường đua',r.laps,[10,40,120,350,1000],
  n=>text('Hoàn thành tổng cộng '+n+' vòng đua đơn','Complete '+n+' laps in solo races'),
  grandfather(1,'Hoàn thành cuộc đua đơn đầu tiên'))
 series('tool','Bước tiến đầu tiên',levels.reduce((a,b)=>a+b,0),[5,15,40,90,180],
  n=>text('Mua tổng cộng '+n+' cấp nâng cấp trong garage','Buy '+n+' upgrade levels across your garage'),
  grandfather(2,'Nâng cấp một bộ phận'))
 series('star','Trọn bộ',circuits(15),[2,4,6,9,11],
  n=>text('Đạt đủ 4 nhiệm vụ trên mỗi đường đua · '+n+' đường','Collect all 4 mission stamps on each of '+n+' tracks'),
  grandfather(4,'Đạt cả 4 nhiệm vụ trên cùng một đường đua'))
 series('track','Vòng quanh thế giới',bank.stamps.filter(Boolean).length,[8,9,10,11,11],
  n=>text('Đạt ít nhất một nhiệm vụ trên '+n+' đường đua','Complete a mission on '+n+' tracks'),
  {4:[results(1),11,tr('Top 3 trên 11 đường đua, 3 vòng, từ Tiêu chuẩn')]})
 series('drift','Ôm cua',circuits(2),[4,6,8,10,11],
  n=>text('Đạt mục tiêu drift trên '+n+' đường đua','Meet the drift target on '+n+' tracks'))
 series('air','Cất cánh',circuits(4),[4,6,8,10,11],
  n=>text('Đạt mục tiêu bay trên '+n+' đường đua','Meet the airtime target on '+n+' tracks'))
 series('impact','Áp đảo',circuits(8),[4,6,8,10,11],
  n=>text('Đạt mục tiêu phá xe trên '+n+' đường đua','Meet the takedown target on '+n+' tracks'))
 series('cup','Giữ phong độ',circuits(1),[8,9,10,11,11],
  n=>text('Đạt mục tiêu thứ hạng trên '+n+' đường đua','Meet the finish target on '+n+' tracks'),
  {4:[results(2),11,tr('Thắng trên 11 đường đua, từ 2 vòng và Tiêu chuẩn')]})
 series('garage','Nhà sưu tập',owned.length,[5,9,14,20,24],
  n=>text('Sở hữu '+n+' xe','Own '+n+' cars'))
 series('motor','Hết công suất',count(levels,n=>n===9),[1,3,6,12,24],
  n=>text('Nâng tối đa cả 3 bộ phận trên '+n+' xe','Max out all 3 parts on '+n+' cars'),
  {0:[Math.max(...levels),9,tr('Nâng tối đa cả 3 bộ phận của một xe')]})
 series('speed','Tay đua kỳ cựu',bank.races,[25,75,150,300,600],
  n=>text('Hoàn thành '+n+' cuộc đua đơn','Finish '+n+' solo races'))
 const sweep=n=>[results(4),n,text('Thắng và đạt cả 4 nhiệm vụ trong cùng trận Khó từ 2 vòng trên '+n+' đường đua',
  'Win with all 4 missions in the same Hard race of 2+ laps on '+n+' tracks')]
 series('crown','Huyền thoại Apex',marks,[32,38,44,5,11],
  n=>text('Đạt '+n+' nhiệm vụ khác nhau trong World Series','Complete '+n+' different World Series missions'),
  {3:sweep(5),4:sweep(11)})

 // The second shelf counts only completed solo races of 2+ laps, Normal or Hard.
 series('victory','Đỉnh bục vinh quang',r.wins,[5,15,40,100,200],
  n=>text('Về nhất '+n+' lần','Win '+n+' races'))
 series('hard','Đối thủ thép',r.hard,[3,10,25,50,100],
  n=>text('Thắng '+n+' trận ở mức Khó','Win '+n+' races on Hard'))
 series('streak','Chuỗi bất bại',r.bestStreak,[3,5,8,12,20],
  n=>text('Thắng liên tiếp '+n+' trận đủ điều kiện','Win '+n+' consecutive qualifying races'))
 series('clean','Nguyên vẹn',r.clean,[2,5,15,30,60],
  n=>text('Top 3 không hư hại, không hồi sinh '+n+' lần','Finish top 3 without damage or respawns '+n+' times'))
 series('stock','Xe nguyên bản',r.stock,[3,8,15,30,60],
  n=>text('Thắng '+n+' trận bằng cấu hình gốc','Win '+n+' races in unmodified cars'))
 series('reserve','Để dành nitro',r.noBoost,[3,8,20,40,80],
  n=>text('Thắng '+n+' trận không dùng nitro','Win '+n+' races without using nitro'))
 series('slide','Cua dài',Math.floor(r.driftMs/100)/10,[2,3,4,6,8],
  n=>text('Giữ một cú drift liên tục '+n+' giây','Hold one continuous drift for '+n+' seconds'))
 series('roll','Nhào lộn',r.rolls,[5,20,50,120,250],
  n=>text('Tiếp đất sau '+n+' lần xoay xe trên không','Land '+n+' barrel rolls'))
 series('shortcut','Đường bí mật',r.cuts,[12,40,100,250,500],
  n=>text('Đi hết '+n+' lối tắt CUT','Complete '+n+' CUT shortcuts'))
 series('draft','Bám đuôi',Math.floor(r.draftMs/1000),[15,60,180,450,900],
  n=>text('Núp gió tổng cộng '+n+' giây','Spend '+n+' seconds drafting'))
 series('rival','Hạ gục',r.kills,[10,30,75,150,300],
  n=>text('Phá '+n+' xe đối thủ','Take down '+n+' rivals'))
 series('variety','Đa tài',r.cars.filter(Boolean).length,[3,6,10,16,24],
  n=>text('Thắng bằng '+n+' xe khác nhau','Win with '+n+' different cars'))
 return all
}
export function newAwards(before,after){
 const prior=new Map(before.map(a=>[a.id,a.level]))
 return after.flatMap(a=>a.tiers.slice(prior.get(a.id)??0,a.level))
}

export function driverTitles(all){
 const count=medalCount(all)
 return titles.map(([target,title,pay])=>({id:'title',title:tr(title),target,pay,earned:count>=target,
  description:text('Đạt '+target+' huy hiệu','Earn '+target+' medals')}))
}
const sumPay=list=>list.reduce((sum,a)=>sum+a.pay,0)
export function awardValue(all,legacyPaid=0){
 // Keep the extra 20% already paid at the former rate in lifetime earnings.
 return legacyPaid/5+sumPay(all.flatMap(a=>a.tiers.slice(0,a.level)))+sumPay(driverTitles(all).filter(t=>t.earned))
}

// Old saves already have medals. Pay their outstanding value once, without
// replaying all of their unlock animations on the next finish or purchase.
export function awardPayout(before,after,bank){
 const earned=newAwards(before,after)
 const previous=medalCount(before)
 earned.push(...driverTitles(after).filter(t=>t.earned&&t.target>previous))
 const total=Math.max(0,awardValue(after,bank.legacyRewards.awardCredits)-bank.awardCredits)
 return {earned,total,backpay:Math.max(0,total-sumPay(earned))}
}
