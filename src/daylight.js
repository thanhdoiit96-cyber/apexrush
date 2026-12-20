// The dome owns the texture. Share it with the atmospheric pass for the
// lifetime of a scene without retaining previous tracks or cloning it.
export const airFields=new WeakMap()

// Source tint and far haze come from events. These coefficients control
// the relative energy of directional, hemispheric and specular light.
// Elevation is relative to the local road datum, in metres.
const climates=[
 //     sky      ground   direct fill  env   haze  basin  scale  rim  dipped
 [0xaccaff,0x745e85,  .84, .68,.81, .98, .12,  18, .07, 125], // night rain
 [0xc4deff,0xebad78, 3.64,1.07,.85, .84, .10,  40,1.22,   0], // dry sandstone
 [0xadcfff,0x9db8d6, 1.18, .83,.79, .96, .18,  23, .13, 210], // snow albedo
 [0xbfcaff,0xe7a783, 3.14,1.14,.86, .88, .13,  15,1.35, 115], // lantern dusk
 [0xc9e6ff,0xcdc0a5, 3.08,1.21,.89, .87, .13,  20,1.12,   0], // Atlantic
 [0xf2e4ce,0xe7bb83, 2.98,1.24,.86,1.02, .11,  34,1.26,   0], // suspended sand
 [0xbcdfff,0xb4bca4, 3.36,1.13,.88, .79, .18,  41,1.13,   0], // coastal pass
 [0xd6e6f2,0x8a9287, 1.54,1.48,.84,1.02, .39,  49, .39, 260], // cloud forest
 [0xbacffa,0xcfba99, 3.07,1.16,.88, .86, .40,  54,1.24,   0], // terraces
 [0xb9d5f6,0xb9ae8e, 3.44,1.07,.88, .74, .43,  61,1.30,   0], // gorge
 [0xc2e1ff,0xe0c89f, 3.32,1.18,.90, .83, .15,  21,1.12,   0]  // bay
]

export function daylight(id){
 const [sky,ground,direct,fill,environment,haze,basin,scale,rim,dipped]=climates[id]
 // Narrow the bright band at the horizon in dry and clear marine air.
 // The sky and the rough reflection probe must agree on its width.
 const clear=id===1||id===4||id===6||id===10
 return {sky,ground,direct,fill,environment,rim,dipped,
  gradient:clear?.45:.54,
  // Humidity pools below the ridge line. Keep the transition continuous
  // across the datum and clamp underpasses that run below sea level.
  mist(y,cover){
   const valley=Math.exp(-Math.max(0,y)/scale)
   const condensate=id===7?.32:id===2||id===8||id===9?.11:.044
   return haze+basin*valley+cover*condensate
  }}
}
