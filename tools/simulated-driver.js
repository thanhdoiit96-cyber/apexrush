// Test driver only. Steer before the corner and unwind as lateral speed builds.
export function steerTo(t,p,target){
  const curve=t.curvature(p.distance+p.speed*.12)
  const turn=curve*p.speed**2
  const correction=Math.sign(turn)*Math.min(.8,Math.max(0,Math.abs(turn)-5)*.024/t.grip)
  const steer=(target-p.offset)*.34-p.lateral*.052+correction*(p.branch?.42:1)
  return Math.max(-1,Math.min(1,steer))
}
