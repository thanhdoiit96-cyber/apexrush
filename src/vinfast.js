import models from './vinfast.json' with {type:'json'}

// Dimensions measured from the imported GLBs. Wheel centres are measured
// from the nose. The simulation uses half-length units about the body centre.
export const vinfast=models.map(spec=>({
 ...spec,axles:[0,spec.base].map(d=>(spec.nose+d)*2/spec.length-1)
}))
