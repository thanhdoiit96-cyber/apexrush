// Stations relative to the finish stripe. Stay on the approach, clear of
// Ba Son, the Dragon Bridge and the first ford. Quy Hoa's return is a
// hairpin, so it has a separate starting stripe on Science Avenue.
export const startLine=track=>track.id===10?80:0

export function gridSlot(track,slot){
 const front=[32,14,7,7,14,14,32,14,14,14,12][track.id]
 const lane=[-.32,.32,-.43,.43,-.22,.22][slot]
 return {distance:startLine(track)-front-slot*11,offset:lane*track.width/2}
}

// Order by first-gear acceleration after upgrades and rival balancing.
// Sort a copy so model, sound, network and player indices remain stable.
export function placeGrid(track,cars,specs){
 const order=[...cars].sort((a,b)=>specs[a.id].accel-specs[b.id].accel||a.slot-b.slot)
 order.forEach((car,i)=>{
  const grid=gridSlot(track,i)
  Object.assign(car,grid,{grid,rank:i+1,gate:grid.distance})
 })
}
