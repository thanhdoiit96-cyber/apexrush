// Repeat the same solo launch and steering inputs for all three grids.
import {cars} from '../src/cars.js'
import {courseCount} from '../src/career.js'
import {createTrack} from '../src/tracks.js'
import {createTraffic} from '../src/traffic.js'
import {selectRivals} from '../src/opponents.js'
import {Race} from '../src/race.js'
import {steerTo} from './simulated-driver.js'

const car=Number(process.argv[2]??1),laps=1
const upgrades=process.argv.includes('--max')?{engine:3,boost:3,grip:3}:{}
const ids=selectRivals(cars,car,upgrades)
const totals=[0,1,2].map(()=>({leader:0,mean:0,wins:0,player:0}))
const round=n=>+n.toFixed(2)
for(let id=0;id<courseCount;id++){
 const t=createTrack(id),row=[]
 for(let level=0;level<3;level++){
  const r=new Race(t,{...cars[car],index:car},laps,level,upgrades,ids.map(i=>cars[i]))
  r.traffic=createTraffic(t,'pace-check')
  const p=r.cars[0]
  while(!r.finished&&r.time<400){
   const d=p.distance%t.length,steer=steerTo(t,p,0)
   r.step(1/120,{gas:true,steer,nitro:Math.abs(t.curvature(d))<.004})
  }
  if(!p.finished)throw Error('Timeout on course '+id+' level '+level)
  const speeds=r.cars.map(c=>3.6*(c.finished?r.goal/c.finishTime:c.distance/r.time))
  const rivals=speeds.slice(1),lead=Math.max(...rivals),mean=rivals.reduce((a,b)=>a+b)/5
  const result=totals[level]
  result.leader+=lead;result.mean+=mean;result.wins+=Number(p.rank===1);result.player+=speeds[0]
  row.push([p.rank,round(lead),round(mean)])
 }
 console.log(id,JSON.stringify(row))
}
console.table(totals.map(r=>({wins:r.wins,leader:round(r.leader/courseCount),field:round(r.mean/courseCount),player:round(r.player/courseCount)})))
