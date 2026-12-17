"""Vesper V10. Blender 5, origin at the middle of the rear power unit, Z up."""
import bpy, math, os, sys
from mathutils import Vector
from math import pi, sin, cos
from pathlib import Path
out=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
def finish(name,col,metal,rough):
 m=bpy.data.materials.new(name);m.use_nodes=True
 b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
 b.inputs['Base Color'].default_value=(*col,1)
 b.inputs['Metallic'].default_value=metal;b.inputs['Roughness'].default_value=rough
 return m
alloy=finish('Bead blasted magnesium',(.42,.46,.51),.84,.31)
titan=finish('Annealed titanium',(.15,.14,.18),.79,.33)
copper=finish('Heated inconel',(.52,.26,.102),.88,.24)
red=finish('Ceramic vermilion',(.52,.032,.008),.39,.25)
rubber=finish('Reinforced EPDM',(.012,.017,.021),.03,.65)
carbon=finish('Graphite plenum',(.035,.046,.055),.52,.27)
polish=finish('Polished steel',(.65,.68,.7),.94,.19)
def part(o,name,mat):
 o.name=name;o.data.materials.append(mat);return o
def block(name,xyz,size,m,r=.005):
 bpy.ops.mesh.primitive_cube_add(size=1,location=xyz)
 o=part(bpy.context.object,name,m)
 for v in o.data.vertices:
  for k in range(3):v.co[k]*=size[k]
 if r:
  b=o.modifiers.new('Milled radius','BEVEL');b.width=r;b.segments=3
  o.modifiers.new('Face weighted','WEIGHTED_NORMAL')
 return o
def cyl(name,p,r,h,m,n=20,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=p,rotation=rot)
 o=part(bpy.context.object,name,m)
 for f in o.data.polygons:f.use_smooth=len(f.vertices)==4
 return o
def hose(name,points,r,m,steps=4):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=steps;c.bevel_depth=r;c.bevel_resolution=2;c.use_fill_caps=True
 s=c.splines.new('BEZIER');s.bezier_points.add(len(points)-1)
 for p,x in zip(s.bezier_points,points):
  p.co=x;p.handle_left_type=p.handle_right_type='AUTO'
 obj=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(obj);return part(obj,name,m)
def label(name,xyz,size,mat):
 bpy.ops.object.text_add(location=xyz)
 o=part(bpy.context.object,'Laser mark '+name,mat);o.data.body=name;o.data.align_x='CENTER';o.data.align_y='CENTER';o.data.size=size;o.data.extrude=.0006;o.data.bevel_depth=.00016;o.data.bevel_resolution=1;o.data.resolution_u=3
 return o
block('Closed deck crankcase',(0,0,-.082),(.61,.54,.12),titan,.025)
block('Dry sump',(0,0,-.132),(.48,.44,.032),carbon,.009)
block('Intake runner cradle',(0,0,.006),(.25,.51,.104),alloy,.023)
for s in [-1,1]:
 block('Head gasket',(s*.235,0,-.017),(.206,.543,.042),rubber,.009)
 block('Cam carrier',(s*.235,0,.024),(.189,.535,.081),alloy,.015)
 block('Cam cover',(s*.245,0,.068),(.14,.521,.046),red,.016)
 block('Coil channel',(s*.265,0,.092),(.025,.46,.006),carbon,.002)
 for k in range(3):block('Cooling rib',(s*(.207+k*.013),0,.092),(.005,.446,.006),alloy,.001)
 for k in range(5):
  y=(k-2)*.097
  cyl('Coil boot',(s*.265,y,.095),.014,.014,rubber)
  cyl('Coil cap',(s*.265,y,.103),.009,.006,titan,8)
  hose('Ignition harness',[(s*.265,y,.103),(s*.29,y+.017,.106),(s*.307,y+.022,.091),(s*.326,y+.027,.039)],.004,rubber)
  hose('Cast intake runner',[(s*.04,y,.055),(s*.122,y,.097),(s*.163,y,.076),(s*.166,y,.033)],.027,alloy)
  hose('Exhaust primary',[(s*.305,y,-.007),(s*.375,y,.038),(s*(.394+.012*(k%2)),y-.03,.015),(s*.396,-.19+k*.018,-.089)],.018,copper)
  for side in [-1,1]:
   x=s*(.245+side*.055)
   cyl('Fastener washer',(x,y,.091),.007,.003,carbon,12)
   cyl('Hex head',(x,y,.094),.005,.004,polish,6)
 hose('Fuel manifold',[(s*.187,-.266,.071),(s*.185,-.239,.103),(s*.185,.222,.103),(s*.183,.262,.041)],.007,titan)
 for j in [-1,1]:
  cyl('Pressure union',(s*.185,j*.216,.103),.011,.021,copper,8,(pi/2,0,0))
 cyl('Compressor scroll',(s*.362,-.25,-.015),.067,.086,titan,36,(pi/2,0,0))
 cyl('Wastegate',(s*.362,-.294,-.015),.04,.018,alloy,28,(pi/2,0,0))
 hose('Boost duct',[(s*.36,-.262,.024),(s*.293,-.303,.065),(s*.138,-.309,.064),(s*.056,-.225,.08)],.033,rubber)
 for x in [.16,.178,.273]:
  cyl('T-bolt clamp',(s*x,-.307,.063),.034,.008,polish,28,(0,pi/2,0))
 block('Side cooler',(s*.425,.069,-.022),(.064,.343,.11),carbon,.009)
 for j in range(25):
  block('Cooling vane',(s*.426,-.088+j*.013,.036),(.053,.004,.016),alloy,.001)
 hose('Coolant return',[(s*.313,.223,.011),(s*.369,.255,.071),(s*.408,.215,.05),(s*.417,.19,-.015)],.012,titan)
block('Twin throttle plenum',(0,-.014,.09),(.197,.473,.096),carbon,.033)
for s in [-1,1]:
 for k in range(3):block('Brushed rail',(s*(.052+.009*k),-.014,.138),(.004,.376,.004),alloy,.001)
for labeltext,y,size in [('V 1 0',.054,.039),('V E S P E R',-.003,.018),('APEX   /   R9',-.056,.012)]:
 label(labeltext,(0,y,.139),size,alloy)
for k in range(3):
 cyl('Auxiliary pulley',((k-1)*.14,.289,-.037),.062,.025,titan,30,(pi/2,0,0))
 cyl('Pulley centre',((k-1)*.14,.306,-.037),.019,.016,polish,10,(pi/2,0,0))
bpy.ops.wm.save_as_mainfile(filepath=str(out/'tools'/'vesper-v10.blend'),compress=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
o=bpy.context.object
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
print('Powertrain bounds',list(o.dimensions),'faces',len(o.data.polygons))
bpy.ops.export_scene.gltf(filepath=str(out/'public'/'vesper.glb'),export_format='GLB',export_apply=True,export_animations=False)
