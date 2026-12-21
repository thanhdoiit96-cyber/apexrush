import {courseCount,career,prices,parts,starter,finishPay,maxMissionPay} from './career.js'
import {achievements,awardValue} from './achievements.js'

// Only persist fields used by gameplay. Keep graphics/audio preferences local.
const color=(s,fallback)=>typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s)?s:fallback
function tune(v={}){
 return {color:color(v?.color,'#ff5609'),finish:['matte','pearl'].includes(v?.finish)?v.finish:'metallic',
  caliper:color(v?.caliper,'#e82238'),flame:color(v?.flame,'#00ddff'),
  livery:v?.livery===true,spoiler:v?.spoiler===true,kit:v?.kit!==false,wheels:[1,2].includes(v?.wheels)?v.wheels:0}
}
// Saved finishes use model names, while purchases and upgrades use slot numbers.
export function currentFinishes(saved={}){
 const result={...saved}
 for(const [previous,key] of [['turbo992','gt3'],['car0','senna'],['car1','zproto'],['car2','challenger'],['car5','gemera'],['car6','roadster'],['car7','sto'],['aurex','sian'],['vortex','p1gtr'],['kairo','gtr20'],['zenith','luxa'],['vf7','vf3'],['vf8','modelx'],['car3','supra'],['car4','valkyrie'],['e30','revuelto'],['e30stock','revuelto'],['ferron','c8']]){
  if(result[previous]&&!result[key])result[key]=result[previous]
  delete result[previous]
 }
 return result
}
export const recordKey=id=>id===0?'saigon7':'sprint'+id
export function profile(v={}){
 const best={},finishes={}
 // Numeric keys belong to the original short tracks. Retain them on sync.
 for(const i of Array.from({length:courseCount},(_,i)=>[i,'tour'+i,recordKey(i)]).flat()){
  const lap=v?.best?.[i]
  if(Number.isFinite(lap)&&lap>0&&lap<86400)best[i]=lap
 }
 for(const [key,value] of Object.entries(currentFinishes(v?.finishes)).slice(0,prices.length)){
  if(/^[a-z0-9]{1,16}$/.test(key))finishes[key]=tune(value)
 }
 const nickname=typeof v?.nickname==='string'&&/^[-\p{L}\p{N}\p{M} ._]{1,18}$/u.test(v.nickname)?v.nickname.trim():''
 const car=Number.isInteger(v?.car)&&prices[v.car]!=null?v.car:starter
 return {nickname,car,tune:tune(v?.tune),finishes,best,career:career(v?.career)}
}

// Only the first guest import can contain purchases that predate the new
// prices. D1 revisions always pay current prices for every new item.
const previousPrices=[0,0,0,900,1400,1800,2100,3000,3600,4200,2800,1600,3900,1200,1700,2200,0,0,0,0,0,0,0,0]
const previousParts={engine:[500,950,1550],grip:[400,800,1200],boost:[450,850,1400]}

// Solo races run locally. Check CR accounting even when several offline
// races and purchases arrive together. The browser still simulates the race.
export function validProgress(previous,next,importing=false,migrating=importing){
 let spent=0
 for(const [i,price] of prices.entries()){
  if(previous.owned[i]&&!next.owned[i])return false
  const old=importing&&i<previousPrices.length&&next.legacy?.[i]
  if(!previous.owned[i]&&next.owned[i])spent+=old?previousPrices[i]:price
  for(const [key,part] of Object.entries(parts)){
   const a=previous.upgrades[i][key],b=next.upgrades[i][key]
   if(b<a||(!importing&&!next.owned[i]&&b>a))return false
   for(let j=a;j<b;j++)spent+=old&&j<old[key]?previousParts[key][j]:part.prices[j]
  }
 }
 const races=next.races-previous.races,laps=next.records.laps-previous.records.laps
 const awards=next.awardCredits-previous.awardCredits
 if(races<0||laps<races||laps>3*races||awards<0)return false
 // A guest import or pending offline save may span both reward schedules.
 // Once D1 has the snapshot, subsequent revisions cannot extend it.
 const prior=previous.legacyRewards,legacy=next.legacyRewards
 const oldRaces=legacy.races-prior.races,oldLaps=legacy.laps-prior.laps,oldAwards=legacy.awardCredits-prior.awardCredits
 if(!migrating&&(oldRaces||oldLaps||oldAwards))return false
 if(oldRaces<0||oldRaces>races||oldLaps<oldRaces||oldLaps>3*oldRaces||oldAwards<0||oldAwards>awards)return false
 const newRaces=races-oldRaces,newLaps=laps-oldLaps
 if(newLaps<newRaces||newLaps>3*newRaces)return false
 // A garage transaction can unlock medals, but cannot change race history.
 if(!importing&&!races&&(JSON.stringify(previous.records)!==JSON.stringify(next.records)||
    previous.stamps.some((bits,i)=>bits!==next.stamps[i])))return false
 if(!importing&&(next.records.original&~previous.records.original))return false
 if(next.awardCredits){
  const all=achievements(next)
  if(next.awardCredits!==awardValue(all,legacy.awardCredits))return false
  if(achievements(previous).some((a,i)=>a.level>all[i].level))return false
 }
 // Earlier guest saves paid as little as 150 CR per race.
 const earned=next.balance-previous.balance+spent-awards
 return earned>=150*oldRaces+finishPay(6,newLaps,0)&&
  earned<=2100*oldLaps+2800*oldRaces+finishPay(1,newLaps,2)+maxMissionPay*newRaces
}
