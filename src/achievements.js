import {tr} from './i18n.js'

// Derive medals from durable career milestones. Old and cloud saves use
// the same progress, with no second list of unlocks to keep in sync.
export function achievements(bank){
 const count=mask=>bank.stamps.filter(bits=>(bits&mask)===mask).length
 const marks=[1,2,4,8].map(count)
 const cars=bank.owned.filter(Boolean).length
 const build=Math.max(...bank.upgrades.map((u,i)=>bank.owned[i]?u.engine+u.grip+u.boost:0))
 const entries=[
  ['flag','Chào đường đua','Hoàn thành cuộc đua đơn đầu tiên',bank.races,1],
  ['tool','Bước tiến đầu tiên','Nâng cấp một bộ phận',build,1],
  ['star','Trọn bộ','Đạt cả 4 nhiệm vụ trên cùng một đường đua',count(15),1],
  ['track','Vòng quanh thế giới','Đạt ít nhất một nhiệm vụ trên mỗi đường đua',bank.stamps.filter(Boolean).length,8],
  ['drift','Ôm cua','Đạt mục tiêu drift trên 4 đường đua',marks[1],4],
  ['air','Cất cánh','Đạt mục tiêu bay trên 4 đường đua',marks[2],4],
  ['impact','Áp đảo','Đạt mục tiêu phá xe trên 4 đường đua',marks[3],4],
  ['cup','Giữ phong độ','Đạt mục tiêu thứ hạng trên cả 8 đường đua',marks[0],8],
  ['garage','Nhà sưu tập','Sở hữu 5 xe',cars,5],
  ['motor','Hết công suất','Nâng tối đa cả 3 bộ phận của một xe',build,9],
  ['speed','Tay đua kỳ cựu','Hoàn thành 25 cuộc đua đơn',bank.races,25],
  ['crown','Huyền thoại Apex','Đạt đủ 32 nhiệm vụ trong World Series',marks.reduce((a,b)=>a+b),32]
 ]
 return entries.map(([id,title,description,value,target])=>({
  id,title:tr(title),description:tr(description),value:Math.min(value,target),target,earned:value>=target
 }))
}
export function newAwards(before,after){
 const prior=new Set(before.filter(a=>a.earned).map(a=>a.id))
 return after.filter(a=>a.earned&&!prior.has(a.id))
}
