import {pavingData} from './paving.js'
self.onmessage=({data:{id,quality}})=>{
 const data=pavingData(id,quality)
 self.postMessage(data,[data.grain.buffer,...data.maps.map(m=>m.buffer)])
}
